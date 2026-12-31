"""Sound mix, frames and MP4. Usage: python howto/render.py [app-link] ; --stills t1,t2 only saves those frames."""
import base64, functools, http.server, json, subprocess, sys, threading, wave
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright
H = Path(__file__).resolve().parent; ROOT = H.parent; OUT = H / 'out'; FPS = 30
S = json.loads((H / 'script.json').read_text(encoding='utf-8'))['lines']
T = json.loads((OUT / 'lines.json').read_text(encoding='utf-8'))
with wave.open(str(OUT / 'narration.wav')) as w:
    sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
dur = len(v) / sr; hop = sr / FPS
env = np.array([np.sqrt(np.mean(v[int(i * hop):int((i + 1) * hop) + 1] ** 2)) for i in range(int(dur * FPS))])
mouth = np.clip(env / (np.percentile(env, 95) + 1e-9) - 0.08, 0, 1).round(2).tolist()
# sound: voice + quiet pad + a soft pop at each new step
v *= 0.11 / (np.sqrt(np.mean(v ** 2)) + 1e-9)
t = np.arange(len(v)) / sr; music = np.zeros_like(v)
chords = [(220, 277.2, 329.6), (185, 220, 277.2), (146.8, 185, 220), (164.8, 207.7, 246.9)]
for n in range(int(dur / 2.4) + 1):
    a, b = int(n * 2.4 * sr), min(len(v), int((n + 1) * 2.4 * sr))
    if a >= b: break
    s = t[a:b] - t[a]
    music[a:b] = sum(np.sin(2 * np.pi * f * s) for f in chords[n % 4]) * np.minimum(1, s / 0.3) * np.minimum(1, (2.4 - s) / 0.3)
mix = v + music * 0.006
s = np.arange(int(sr * 0.09)) / sr; pop = np.sin(2 * np.pi * (500 + 3000 * s) * s) * np.exp(-s * 45) * 0.12
for l in T['lines'][1:]:
    a = max(0, int((l['start'] - 0.12) * sr)); mix[a:a + len(pop)] += pop[:len(mix) - a]
with wave.open(str(OUT / 'mix.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
jpg = lambda u: base64.b64decode(u.split(',', 1)[1])
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/howto/film.html')
    pg.evaluate('a=>boot(...a)', [S, T['lines'], json.loads((OUT / 'screens.json').read_text()), mouth, dur])
    if '--stills' in sys.argv:
        for x in sys.argv[sys.argv.index('--stills') + 1].split(','):
            (OUT / f'still-{x}.jpg').write_bytes(jpg(pg.evaluate('t=>draw(t)', float(x))))
        sys.exit(print(errors or 'ok'))
    ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-i', '-', '-i', str(OUT / 'mix.wav'),
                           '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
                           '-shortest', '-movflags', '+faststart', str(OUT / 'how-to.mp4')], stdin=subprocess.PIPE)
    for k in range(int(dur * FPS)):
        ff.stdin.write(jpg(pg.evaluate('t=>draw(t)', k / FPS)))
    ff.stdin.close()
    if ff.wait() or errors: raise SystemExit(f'render failed {errors}')
    (OUT / 'thumbnail.jpg').write_bytes(jpg(pg.evaluate('t=>draw(t,true)', T['lines'][2]['start'] + 1)))
    b.close()
link = next((a for a in sys.argv[1:] if a.startswith('http')), '(add your app link here)')
(OUT / 'meta.md').write_text(f"""## Title
map එකේ time-line off ද? Travel timeline video එකක් හදමු | How to

## Description
මේන්න පොඩි solution එකක්! ඔයා ගිය තැන් වලින් travel map video එකක් හදන්න.
Try it: {link}
Made by Ru1
Place search by Photon, data © OpenStreetMap contributors. Map shapes from Natural Earth.

#travel #timeline #srilanka #sinhala #shorts
""".replace('මේන්න', 'මෙන්න'), encoding='utf-8')
print(f'done: {dur:.1f} s')
