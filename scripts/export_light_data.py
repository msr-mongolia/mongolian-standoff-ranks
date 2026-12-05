#!/usr/bin/env python3
"""Rebuild data/site.json (ranking, ELO history, teams) and data/results.json (all recorded series)
for the light pages (/m/...). Serves this repo on localhost, loads it in headless Chrome and reads
window.msrExport() / window.msrExportResults(). Teams and logos come from the live Supabase tables when
reachable; otherwise from the live/teams.json + live/rel.json snapshot that the ss-fetch workflow keeps on the
ss-fetch branch (git fetch origin ss-fetch first). Usage: python3 scripts/export_light_data.py"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8919
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.5)
    with sync_playwright() as pw:
        chrome = '/usr/bin/google-chrome'
        b = pw.chromium.launch(executable_path=chrome) if os.path.exists(chrome) else pw.chromium.launch()
        p = b.new_page()
        snap = {}
        for key, path in (('msr_discord_teams', 'live/teams.json'), ('msr_discord_rel_matches', 'live/rel.json')):
            try:
                snap[key] = subprocess.check_output(['git', 'show', 'origin/ss-fetch:' + path], cwd=ROOT)
            except Exception:
                pass
        def supa(route):
            url = route.request.url
            for key, body in snap.items():
                if '/rest/v1/' + key + '?' in url:
                    return route.fulfill(status=200, content_type='application/json', body=body)
            return route.continue_()
        if snap:
            p.route('**/rest/v1/**', supa)
        p.goto(f'http://localhost:{PORT}/', wait_until='domcontentloaded')
        site = None
        for _ in range(40):  # wait until the ranking is built
            p.wait_for_timeout(750)
            site = p.evaluate("() => window.msrExport ? JSON.stringify(window.msrExport()) : null")
            if site and len(json.loads(site)['rank']) > 20:
                break
        res = p.evaluate("() => window.msrExportResults ? JSON.stringify(window.msrExportResults()) : null")
        b.close()
    site = json.loads(site); site.pop('generated', None)
    res = json.loads(res or '[]')
    if len(site['rank']) < 20 or len(res) < 50:
        sys.exit('export looks incomplete, not writing')
    os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
    for name, data in (('site.json', site), ('results.json', res)):
        with open(os.path.join(ROOT, 'data', name), 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('rank', len(site['rank']), 'results', len(res))
finally:
    srv.terminate()
