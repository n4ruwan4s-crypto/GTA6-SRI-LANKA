"""Gemini TTS: ONE request for the whole story (free-tier friendly), then split at the pauses.
Writes video/data/narration.wav, lines.json, words.json.   --test makes a beep track without any API."""
import base64, json, os, sys, wave
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'pipeline'))
from common import call
D = Path(__file__).resolve().parent / 'out'
D.mkdir(exist_ok=True)
lines = json.loads((D.parent / 'script.json').read_text())['lines']
RAW = D / 'raw.wav'
if '--test' in sys.argv:
    sr = 24000; parts = []
    for l in lines:
        t = np.arange(int(sr * len(l['text']) * 0.075)) / sr
        parts += [np.sin(2 * np.pi * 220 * t) * 0.2, np.zeros(int(sr * 0.6))]
    with wave.open(str(RAW), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.concatenate(parts) * 32767).astype(np.int16).tobytes())
else:
    text = ' <long pause> '.join(l.get('say', l['text']) for l in lines)
    models = [os.environ.get('TTS_MODEL') or 'gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']
    for i, model in enumerate(models):
        try:
            r = call('interactions', {'model': model, 'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': text, 'annotations': [{'type': 'speech_metadata', 'style': 'friendly, clear Sinhala tutorial presenter, natural pace; say the name රුවන් carefully as Ru-wan'}]}]}],
                                      'response_format': {'type': 'audio'}, 'generation_config': {'speech_config': [{'voice': os.environ.get('VOICE') or 'Puck'}]}})
            data = [c['data'] for s in r['steps'] if s.get('type') == 'model_output' for c in s['content'] if c.get('type') == 'audio'][-1]
            RAW.write_bytes(base64.b64decode(data)); print('voice:', model); break
        except Exception as e:
            if i == len(models) - 1: raise
            print(e, '-> trying', models[i + 1])
with wave.open(str(RAW)) as w:
    sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float)
hop = sr // 50
rms = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
loud = rms > max(rms.max() * 0.03, 80)
idx = np.flatnonzero(loud); a, b = idx[0], idx[-1] + 1
gaps = []  # (start, end) in frames of silences >= 0.16 s
i = a
while i < b:
    if not loud[i]:
        j = i
        while not loud[j]: j += 1
        if j - i >= 8: gaps.append((i, j))
        i = j
    else: i += 1
weight = np.array([len(l['text']) for l in lines], float)
expect = a + (b - a) * np.cumsum(weight)[:-1] / weight.sum()
n, m = len(expect), len(gaps)
if m >= n:   # pick n gaps in order: close to the expected place, long pauses preferred
    cost = np.array([[abs((g0 + g1) / 2 - e) / 50 - 2.0 * min((g1 - g0) / 50, 1.5) for g0, g1 in gaps] for e in expect])
    dp = np.full((n, m), np.inf); back = np.zeros((n, m), int); dp[0] = cost[0]
    for k in range(1, n):
        for j in range(k, m):
            p = int(np.argmin(dp[k - 1, :j])); dp[k, j] = dp[k - 1, p] + cost[k, j]; back[k, j] = p
    j = int(np.argmin(dp[n - 1])); pick = []
    for k in range(n - 1, -1, -1): pick.append(gaps[j]); j = back[k, j]
    pick = pick[::-1]
else:
    print(f'warning: only {m} pauses for {n} breaks, estimating timing'); pick = [(e, e) for e in expect]
starts = [a] + [g[1] for g in pick]; ends = [g[0] for g in pick] + [b]
# rebuild the narration with short, even pauses
LEAD, GAP = 0.3, 0.22
out = [np.zeros(int(LEAD * sr))]; t = LEAD; L = []; W = []
for i, l in enumerate(lines):
    seg = x[int(max(0, starts[i] - 3) * hop):int((ends[i] + 4) * hop)]; dur = len(seg) / sr
    out += [seg, np.zeros(int(GAP * sr))]
    L.append({'i': i, 'text': l['text'], 'start': round(t, 3), 'end': round(t + dur, 3)})
    words = l['text'].split(); size = np.array([len(w) + 2 + (3 if w[-1] in '.,!?' else 0) for w in words], float)
    edge = t + np.concatenate([[0], np.cumsum(size)]) / size.sum() * dur
    W += [{'w': w, 'line': i, 's': round(float(edge[k]), 3), 'e': round(float(edge[k + 1]), 3)} for k, w in enumerate(words)]
    t += dur + GAP
out.append(np.zeros(int(1.0 * sr)))
y = np.concatenate(out)
with wave.open(str(D / 'narration.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(np.clip(y, -32768, 32767).astype(np.int16).tobytes())
json.dump({'duration': round(len(y) / sr, 3), 'lines': L}, open(D / 'lines.json', 'w'), ensure_ascii=False)
json.dump(W, open(D / 'words.json', 'w'), ensure_ascii=False)
print(f'{len(y) / sr:.1f} s, {len(lines)} lines')
