"""Package the unpacked Chromium extension using only the Python standard library."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
if manifest['version'] != json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']:
    raise ValueError('Package and manifest versions must match')

files = {'manifest.json', manifest['action']['default_popup'], 'settings.js', 'styles.css'}
files.update(manifest['icons'].values())
for script in manifest['content_scripts']:
    files.update(script['js'])
    files.update(script.get('css', []))

output = root / 'dist' / f"youtube-hider-{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w') as archive:
    archive.comment = (root / 'LICENSE').read_bytes()
    for name in sorted(files):
        # Use fixed metadata so local file timestamps never affect the archive.
        entry = ZipInfo(name)
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, (root / name).read_bytes(), compress_type=ZIP_DEFLATED)
print(output.relative_to(root))
