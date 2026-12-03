"""Build small same-origin thumbnails from public MSR team-logo URLs."""
import concurrent.futures
import hashlib
import io
import json
import pathlib
import re
import subprocess

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/logos'
SOURCE = 'https://gqepygqtgosvpfirahgd.supabase.co/storage/v1/object/public/team-logos/'
rows = json.loads((ROOT / 'assets/teams_snapshot.json').read_text())
try:
    config = (ROOT / 'msr-config.js').read_text()
    key = re.search(r"SUPABASE_ANON_KEY:\s*'([^']+)'", config).group(1)
    remote = json.loads(subprocess.check_output(['curl', '-fsS', '--max-time', '15', '-H', 'apikey: '+key, 'https://gqepygqtgosvpfirahgd.supabase.co/rest/v1/msr_discord_teams?select=id,logo_url&limit=1000'], stderr=subprocess.DEVNULL))
    if isinstance(remote, list) and remote:
        rows = remote
except Exception:
    print('Using bundled public logo list')

def thumbnail(row):
    slug, url = str(row.get('id', '')).lower(), str(row.get('logo_url', ''))
    if not re.fullmatch(r'ds_[a-z0-9_]+', slug) or not url.startswith(SOURCE) or not re.fullmatch(r'(?:ros/)?[a-zA-Z0-9_.-]+', url[len(SOURCE):]):
        return None
    try:
        data = subprocess.check_output(['curl', '-fsS', '--max-time', '15', '--max-filesize', '8000000', url], stderr=subprocess.DEVNULL)
        if len(data) > 8_000_000:
            return None
        with Image.open(io.BytesIO(data)) as src:
            image = ImageOps.exif_transpose(src).convert('RGBA')
            image.thumbnail((192, 192), Image.Resampling.LANCZOS)
            image.save(OUT / (slug + '.webp'), 'WEBP', quality=82, method=4)
        version = hashlib.sha256((OUT / (slug + '.webp')).read_bytes()).hexdigest()[:12]
        return slug, {'v': version, 'src': url}
    except Exception:
        return None

OUT.mkdir(exist_ok=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
    manifest = dict(x for x in pool.map(thumbnail, rows) if x)
if not manifest:
    raise SystemExit('No thumbnails generated; existing cache preserved')
data = json.dumps(manifest, sort_keys=True, separators=(',', ':'))
(OUT / 'index.json').write_text(data + '\n')
(OUT / 'index.js').write_text('window.MSR_LOGO_THUMBS = ' + data + ';\n')
print(f'Generated {len(manifest)} thumbnails from {len(rows)} team rows')
