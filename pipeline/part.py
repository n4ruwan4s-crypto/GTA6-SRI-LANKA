"""python pipeline/part.py K N : render part K of N (run from repo root); parts join back frame-exact."""
import json, math, subprocess, sys, os
from pathlib import Path
D = Path(__file__).resolve().parent.parent / 'video'
k, n = int(sys.argv[1]), int(sys.argv[2]); fps = int(os.environ.get('FPS', 24))
frames = math.floor(json.loads((D / 'data/lines.json').read_text())['duration'] * fps)
a, b = frames * k // n, frames * (k + 1) // n
(D / 'data/mix.wav').unlink(missing_ok=True)
subprocess.run(['node', 'tools/capture.mjs', 'video', f'renders/part{k}.mp4', str(a / fps), str(b / fps)], cwd=D, check=True)
