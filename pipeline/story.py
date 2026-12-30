"""python pipeline/story.py MODE [TOPIC]  -> writes video/script.json. MODE: new | ep-001 (any file in stories/)"""
import json, os, re, sys
from pathlib import Path
from common import call
ROOT = Path(__file__).resolve().parent.parent
SCENES = {'fail': 'hero shocked beside a tilted three-wheeler', 'hero': 'close-up of smug hero', 'mission': 'friend gives hero a mission', 'dream': 'hero dreams of a red sports car',
          'push': 'hero pushes the three-wheeler', 'traffic': 'stuck in Borella traffic', 'bus': 'a 138 bus rushes past', 'police': 'police officer stops hero', 'amma': "hero's mother scolds him at home",
          'office': 'tired hero arrives at an office, security guard', 'closed': 'office gate is closed, guard explains', 'eat': 'hero happily eats a rice packet at the gate', 'talk': 'hero chats with a friend on the street', 'boss': 'office boss scolds hero', 'victory': 'hero jumps and celebrates'}
def check(s):
    assert isinstance(s.get('title'), str) and isinstance(s.get('thumb'), str) and isinstance(s.get('description'), str)
    assert 9 <= len(s['lines']) <= 13, 'need 9-13 lines'
    for l in s['lines']:
        assert l['scene'] in SCENES, 'unknown scene ' + str(l.get('scene'))
        assert 5 < len(l['text']) <= 110, 'line too long'
        if 'stars' in l: l['stars'] = max(0, min(5, int(l['stars'])))
    assert len({l['scene'] for l in s['lines']}) >= 6, 'use at least 6 different scenes'
def new_story(topic):
    old = [json.loads(p.read_text()) for p in sorted((ROOT / 'stories').glob('*.json'))]
    example = (ROOT / 'stories/ep-001.json').read_text()
    prompt = f"""Write a NEW funny short story in natural spoken Sinhala (casual, the way friends talk; common English words like mission, traffic stay in English letters) for a 9:16 video series "GTA 6 COLOMBO": a fan parody where Siripala plays life in Colombo like a video game.
Siripala Perera: invented character, 45, full-time gamer. Bold, funny, sarcastic, loves chaos and fun missions, talks in friendly Sri Lankan slang, never takes the game seriously, acts like a don but has a heart of gold. Loves kottu and tea, plays at night.
You may use at most one of his catchphrases: "සිරිපාල ආවම, game එක රත්!", "Chaos තමයි අපේ game!", "Mission එක දුන්නොත්, finish වෙනකම් විතරයි!"
Optional top-level "outfit": "hawaiian" (usual), "white", "street" or "beach".
Original characters only. No real people, no game characters, no politics, religion jokes, violence, alcohol or insults to any group.
Shape: line 1 opens on the most surprising outcome, then rewind, escalate with one joke per line, end on a twist that flips the start. 9 to 13 lines, each under 100 characters, 110 to 140 words in total. Write numbers as Sinhala words in "text".
Each line picks one scene from this list (the animation can ONLY show these, so the words must match the picture): {json.dumps(SCENES)}
Optional per line: "card" (short mission text, under 25 characters), "stars" (1-5 wanted stars), "stamp" ("MISSION FAILED" or "MISSION PASSED").
Do not repeat these earlier episodes: {[o['title'] for o in old]}
Topic wish: {topic or 'your choice'}
Return only JSON in exactly the shape of this example episode:
{example}"""
    error = ''
    models = [os.environ.get('TEXT_MODEL') or 'gemini-3.8-flash', 'gemini-3.5-flash-lite']
    for attempt in range(4):
        model = models[min(attempt // 2, 1)]
        try:
            r = call(f'models/{model}:generateContent', {'contents': [{'parts': [{'text': prompt + error}]}], 'generationConfig': {'responseMimeType': 'application/json', 'temperature': 1.1}})
            s = json.loads(r['candidates'][0]['content']['parts'][0]['text']); check(s); return s
        except Exception as e:
            print(f'attempt {attempt + 1} ({model}) failed: {e}'); error = f'\nYour last answer was rejected: {e}. Fix it.'
    raise SystemExit('could not write a story')
mode = sys.argv[1] if len(sys.argv) > 1 else 'new'
topic = sys.argv[2] if len(sys.argv) > 2 else ''
if mode == 'new':
    s = new_story(topic)
    n = 1 + max([int(m.group(1)) for p in (ROOT / 'stories').glob('ep-*.json') if (m := re.match(r'ep-(\d+)', p.stem))] or [0])
    (ROOT / f'stories/ep-{n:03}.json').write_text(json.dumps(s, ensure_ascii=False, indent=1))
else:
    s = json.loads((ROOT / f'stories/{mode}.json').read_text()); check(s)
s.update(music='bounce')
(ROOT / 'video/script.json').write_text(json.dumps(s, ensure_ascii=False, indent=1))
(ROOT / 'video/data').mkdir(exist_ok=True)
(ROOT / 'video/data/meta.md').write_text(f"**Title:** {s['title']}\n\n**Description:**\n{s['description']}\n\n**Story:**\n" + '\n'.join(l['text'] for l in s['lines']) + '\n')
print(s['title'])
