"""python pipeline/story.py MODE [TOPIC]  -> writes video/script.json. MODE: new, or a saved story such as ep-007."""
import json, os, random, re, sys
from pathlib import Path
from common import call
ROOT = Path(__file__).resolve().parent.parent
THEMES = [  # id, kind, mission?, idea
 ('cricket', 'comedy', True, 'gully cricket final, Siripala is the last batter'),
 ('wedding', 'comedy', False, 'Siripala goes to the wrong wedding and gets treated as a very important guest'),
 ('power-cut', 'comedy', False, 'power cut at home just when his game is about to be won'),
 ('treasure', 'action', True, 'an old treasure map that leads somewhere very ordinary'),
 ('haunted', 'spooky', False, 'strange noises on a night road with a harmless silly explanation'),
 ('galle-face', 'comedy', False, 'kite flying at Galle Face goes wrong'),
 ('superpower', 'action', False, 'Siripala thinks a cheat code gave him a superpower'),
 ('bank', 'comedy', False, 'the endless token queue at the bank'),
 ('flood', 'action', True, 'rescuing something important on a flooded road by boat'),
 ('diet', 'comedy', False, 'wife puts him on a diet while kottu keeps calling him'),
 ('lottery', 'comedy', False, 'he believes he won a lottery and starts acting like a millionaire'),
 ('train', 'action', True, 'catching a train at Fort station with the wrong bag'),
 ('market', 'comedy', True, 'bargaining mission at the market for his wife'),
 ('dance', 'comedy', False, 'dance challenge against rival Tony'),
 ('phone', 'comedy', False, 'a wrong-number phone call becomes a huge misunderstanding'),
 ('ghost-game', 'spooky', True, 'a midnight game mission that seems to come true at home'),
 ('fish', 'comedy', True, 'a fish that must reach home before the guests arrive'),
 ('bodyguard', 'action', True, 'Siripala and Bindu act as bodyguards and protect the wrong thing'),
 ('birthday', 'comedy', False, 'he forgot Kumari\'s birthday and improvises'),
 ('tony-car', 'comedy', False, 'rival Tony shows off and it backfires'),
 ('interview', 'comedy', False, 'Bindu makes Siripala pretend to be a famous content creator'),
 ('rain', 'comedy', True, 'one umbrella, a heavy rain and too many people'),
 ('amma', 'comedy', False, 'Amma learns to play his game and becomes better than him'),
 ('haunted-house', 'spooky', True, 'a dare to stay at home alone during a dark night'),
]
PLACES = ['street', 'market', 'flood', 'night', 'galleface', 'cricket', 'station', 'office', 'home', 'kottu', 'bank', 'wedding']
CAST = {'siripala': 'hero, 45, gamer, bold, sarcastic, acts like a don, heart of gold, loves kottu and tea', 'bindu': 'his best friend, full of bad ideas', 'kumari': 'his wife, strict and clever, usually one step ahead',
        'tony': 'his show-off rival in a white suit', 'amma': 'his mother', 'police': 'friendly police officer', 'boss': 'office boss', 'security': 'security guard', 'auntie': 'nosy neighbour'}
ACTIONS = ['talk', 'walk', 'run', 'dance', 'celebrate', 'shock', 'angry', 'sneak', 'eat', 'point', 'think', 'sad', 'pose', 'phone']
PROPS = ['phone', 'tea', 'money', 'key', 'paper', 'parcel', 'kottu', 'packet', 'umbrella', 'bat', 'fish', 'trophy']
VEHICLES = ['tuktuk', 'bus', 'car', 'scooter', 'boat']
FX = ['rain', 'night', 'money', 'confetti', 'hearts', 'ghost']
MOODS = ['neutral', 'happy', 'laugh', 'shock', 'worried', 'angry', 'sad', 'smug']
HOOKS = ['a shocking line of dialogue', 'the funniest moment of the ending shown first, without explaining it', 'a question to the viewer', 'a confident boast that will go wrong', 'something strange happening with no explanation']
ENDINGS = ['Siripala wins in a way nobody expected', 'Kumari or Amma turns out to have known everything', 'the whole problem was never real', 'Tony or Bindu ends up in the trouble instead', 'a warm kind moment followed by one last joke']

def past():
    return [json.loads(p.read_text()) for p in sorted((ROOT / 'stories').glob('ep-*.json'), key=lambda p: int(re.findall(r'\d+', p.stem)[0]))]
def words(s): return set(re.findall(r'[^\s.,!?…"\']+', ' '.join(l['text'] for l in s['lines'])))
def pick_theme(old):
    used = [o.get('theme') for o in old]
    pool = [t for t in THEMES if t[0] not in used] or [t for t in THEMES if t[0] not in used[-12:]]
    last = next((t for t in THEMES if used and t[0] == used[-1]), None)
    if last:   # alternate mission / everyday
        pool = [t for t in pool if t[2] != last[2]] or pool
    return random.choice(pool)
def check(s, old=()):
    assert all(isinstance(s.get(k), str) for k in ('title', 'thumb', 'description')), 'title, thumb and description are required'
    assert 9 <= len(s['lines']) <= 13, 'need 9-13 lines'
    for l in s['lines']:
        assert 5 < len(l['text']) <= 110, 'each text needs 6-110 characters'
        assert l['place'] in PLACES, 'unknown place ' + str(l.get('place'))
        assert l['who'] and all(n in CAST for n in l['who']), 'unknown person in who'
        assert l['action'] in ACTIONS, 'unknown action ' + str(l.get('action'))
        l['stars'] = max(0, min(5, int(l.get('stars') or 0)))
    assert len({l['place'] for l in s['lines']}) >= 3, 'use at least 3 places'
    assert len({l['action'] for l in s['lines']}) >= 6, 'use at least 6 different actions'
    assert len({n for l in s['lines'] for n in l['who']}) >= 3, 'use at least 3 characters'
    for o in old:
        a, b = words(s), words(o)
        assert len(a & b) / max(1, len(a | b)) < 0.3, 'too similar to the episode ' + o['title']
def new_story(topic):
    old = past(); theme = pick_theme(old); tid, kind, mission, idea = theme
    seen = [f"{o['title']}: {o['lines'][0]['text']} ... {o['lines'][-1]['text']}" for o in old[-15:]]
    shape = {'title': 'Sinhala title with one emoji', 'thumb': '2-4 words', 'description': 'one Sinhala sentence, say it is a fan parody, then hashtags', 'outfit': 'hawaiian | white | street | beach',
             'lines': [{'text': 'Sinhala narration', 'place': PLACES[0], 'who': ['siripala', 'bindu'], 'action': 'talk', 'react': 'optional mood of the others', 'prop': 'optional', 'vehicle': 'optional', 'vehicle_moves': False, 'fx': 'optional', 'card': 'optional, under 25 characters', 'stars': 0, 'stamp': 'optional, short'}]}
    prompt = f"""Write a funny short story in natural spoken Sinhala for the 9:16 cartoon series "සිරිපාල MANIA" (a GTA 6 Colombo fan parody). Common English words may stay in English letters. Numbers as Sinhala words.
Theme: {topic or idea}
Kind: {kind}. {'It is a game mission with a clear goal.' if mission else 'It is an everyday funny situation, NOT a mission: no MISSION stamps or mission cards.'}
Open with: {random.choice(HOOKS)}. End with: {random.choice(ENDINGS)}.
Characters (use siripala plus at least two others that fit): {json.dumps(CAST)}
Family friendly. No real people, politics, religion jokes, violence, weapons, alcohol or insults to any group. Every line moves the plot and lands a small joke; cause must lead to effect. 9 to 13 lines, 110-140 words in total, under 100 characters each.
The cartoon can ONLY show these, so the words must match the picture. place: {PLACES}. who: 1 to 3 names, the first one does the action. action: {ACTIONS}. prop: {PROPS}. vehicle (outdoor places only): {VEHICLES}. fx: {FX}. react: {MOODS}. stars are police wanted stars, use only if police matter.
Do not use a three-wheeler, traffic, a 138 bus, a dream car or a rice packet unless the theme needs it.
Earlier episodes, do NOT reuse their plots, openings, jokes or endings: {json.dumps(seen, ensure_ascii=False)}
Return only JSON in this shape (values are descriptions, not content): {json.dumps(shape)}"""
    error = ''
    models = [os.environ.get('TEXT_MODEL') or 'gemini-3.8-flash', 'gemini-3.5-flash-lite']
    for attempt in range(5):
        model = models[0 if attempt < 3 else 1]
        try:
            r = call(f'models/{model}:generateContent', {'contents': [{'parts': [{'text': prompt + error}]}], 'generationConfig': {'responseMimeType': 'application/json', 'temperature': 1.2}})
            s = json.loads(r['candidates'][0]['content']['parts'][0]['text']); check(s, old); s['theme'] = tid
            print('theme:', tid); return s
        except Exception as e:
            print(f'attempt {attempt + 1} ({model}) failed: {e}'); error = f'\nYour last answer was rejected: {e}. Fix it.'
    raise SystemExit('could not write a story')

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'new'
    topic = sys.argv[2] if len(sys.argv) > 2 else ''
    if mode == 'new':
        s = new_story(topic)
        n = 1 + max([int(re.findall(r'\d+', p.stem)[0]) for p in (ROOT / 'stories').glob('ep-*.json')] or [0])
        (ROOT / 'stories').mkdir(exist_ok=True)
        (ROOT / f'stories/ep-{n:03}.json').write_text(json.dumps(s, ensure_ascii=False, indent=1))
    else:
        s = json.loads((ROOT / f'stories/{mode}.json').read_text())
        if 'place' not in s['lines'][0]: raise SystemExit(f'{mode} is in the old format. Run the workflow with story = new.')
        check(s)
    s['music'] = 'tension' if any(t[0] == s.get('theme') and t[1] == 'spooky' for t in THEMES) else 'bounce'
    (ROOT / 'video/script.json').write_text(json.dumps(s, ensure_ascii=False, indent=1))
    (ROOT / 'video/data').mkdir(exist_ok=True)
    (ROOT / 'video/data/meta.md').write_text(f"**Title:** {s['title']}\n\n**Description:**\n{s['description']}\n\n**Story:**\n" + '\n'.join(l['text'] for l in s['lines']) + '\n')
    print(s['title'])
