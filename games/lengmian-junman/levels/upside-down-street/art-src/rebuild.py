"""Rebuild all six monsters from approved sources (Python + Pillow, no generation).

Run from any directory. Optional source reconstruction scripts live beside the
relevant pose; this entry point packs the final approved transparent sources.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
for script in ['pack-approved.py', 'monsters/melancholy-boxer/build-atlas.py',
               'monsters/love-chick/build-atlas.py', 'monsters/love-chick/rush/prepare.py']:
    subprocess.run([sys.executable, str(ROOT / script)], check=True)

for path in sorted((ROOT / 'monsters').glob('*/manifest.json')):
    manifest = json.loads(path.read_text())
    # Hash only reconstruction inputs; avoid stale hashes of editable prose.
    manifest['files'] = {str(p.relative_to(path.parent)): hashlib.sha256(p.read_bytes()).hexdigest()
                         for p in sorted(path.parent.rglob('*')) if p.suffix in ['.png', '.py', '.txt']}
    atlas = path.parent / manifest['atlas']['path']
    manifest['atlas']['sha256'] = hashlib.sha256(atlas.read_bytes()).hexdigest()
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print('Updated six monster manifests and reconstruction input hashes.')
