#!/usr/bin/env python3
"""Compare the actual app tide calculation with IH reference-port predictions.

Research only: never changes production data or installs a replacement provider.
Use --fetch explicitly for live requests; --input-dir replays saved responses.
"""
import argparse
import datetime as dt
import hashlib
import html
import json
import os
from pathlib import Path
import re
import statistics
import subprocess
import tempfile
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
STATIONS = [('cascais', 15, 38.6917, -9.4167),
            ('peniche', 29, 39.3536, -9.3674),
            ('lisboa', 152, 38.7001, -9.1632)]


def instant(value):
    # IH's website strings are unzoned. The audited reference is TU/zone zero,
    # not the computer's timezone or Lisbon summer civil time.
    parsed = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return parsed.timestamp() * 1000


def fetch_json(url):
    request = urllib.request.Request(url, headers={'Origin': 'https://bcharash.github.io'})
    with urllib.request.urlopen(request, timeout=25) as response:
        return json.load(response), response.headers.get('Access-Control-Allow-Origin')


def app_events(marine, chrome):
    """Run unmodified production JavaScript in a temporary browser profile."""
    source = '\n'.join((ROOT / 'src/js' / name).read_text()
                       for name in ['weatherTime.js', 'tideService.js'])
    source += '\nconst raw=' + json.dumps(marine) + ''';
const marine={utcOffsetSeconds:raw.utc_offset_seconds,timezone:raw.timezone,
    hourly:{time:raw.hourly.time,tide:{seaLevel:raw.hourly.sea_level_height_msl}}};
const events=new Map();
for(const time of raw.hourly.time){
    const now=weatherTime.parseConditionTime(time,raw.utc_offset_seconds);
    const tide=getTideInformation(marine,now);
    for(const event of [tide?.previous,tide?.next])
        if(event) events.set(event.kind+':'+event.instantMs,event);
}
document.getElementById('result').textContent=JSON.stringify(
    [...events.values()].sort((a,b)=>a.instantMs-b.instantMs));
'''
    with tempfile.TemporaryDirectory(prefix='praias-tide-audit-') as directory:
        page = Path(directory) / 'audit.html'
        page.write_text('<!doctype html><meta charset="utf-8"><pre id="result"></pre><script>'
                        + source.replace('</script', '<\\/script') + '</script>')
        run = subprocess.run([chrome, '--headless=new', '--no-sandbox', '--disable-gpu',
                              '--no-first-run', '--disable-background-networking',
                              '--user-data-dir=' + str(Path(directory) / 'profile'),
                              '--dump-dom', page.as_uri()], capture_output=True, text=True, timeout=45)
        match = re.search(r'<pre id="result">(.*?)</pre>', run.stdout, re.S)
        if run.returncode or not match or not match[1]:
            raise RuntimeError('Browser audit failed: ' + run.stderr[-1200:])
        return json.loads(html.unescape(match[1]))


def refinement(event, raw):
    """Experimental three-point parabola; never used by the app."""
    times = [instant(t) for t in raw['hourly']['time']]
    try:
        index = times.index(event['instantMs'])
    except ValueError:
        return event['instantMs']  # Preserve production plateau midpoint.
    if index == 0 or index == len(times) - 1:
        return event['instantMs']
    left, middle, right = raw['hourly']['sea_level_height_msl'][index - 1:index + 2]
    if any(v is None for v in [left, middle, right]):
        return event['instantMs']
    step = times[index] - times[index - 1]
    if step <= 0 or times[index + 1] - times[index] != step:
        return event['instantMs']
    denominator = left - 2 * middle + right
    if denominator == 0:
        return event['instantMs']
    fraction = .5 * (left - right) / denominator
    return event['instantMs'] + fraction * step if abs(fraction) <= .5 else event['instantMs']


def compare(raw, reference, events, start, end):
    pairs, used = [], set()
    refs = sorted((r for r in reference if r.get('tide') in ['PM', 'BM']
                   and start <= instant(r['date']) < end), key=lambda r: instant(r['date']))
    unmatched = []
    for ref in refs:
        kind = 'high' if ref['tide'] == 'PM' else 'low'
        expected = instant(ref['date'])
        candidates = [(i, event) for i, event in enumerate(events) if i not in used
                      and event['kind'] == kind and abs(event['instantMs'] - expected) <= 3 * 3600000]
        if not candidates:
            unmatched.append({'kind': kind, 'referenceTime': ref['date']})
            continue
        index, event = min(candidates, key=lambda pair: abs(pair[1]['instantMs'] - expected))
        used.add(index)
        pairs.append({'kind': kind, 'referenceTime': ref['date'],
                      'appTimeUtc': dt.datetime.fromtimestamp(event['instantMs'] / 1000, dt.timezone.utc).isoformat(),
                      'errorMinutes': round((event['instantMs'] - expected) / 60000, 3),
                      'experimentalErrorMinutes': round((refinement(event, raw) - expected) / 60000, 3)})
    metrics = {}
    for kind in ['high', 'low']:
        rows = [r for r in pairs if r['kind'] == kind]
        if rows:
            metrics[kind] = {'count': len(rows),
                'meanAbsoluteErrorMinutes': round(statistics.mean(abs(r['errorMinutes']) for r in rows), 2),
                'meanSignedErrorMinutes': round(statistics.mean(r['errorMinutes'] for r in rows), 2),
                'experimentalMeanAbsoluteErrorMinutes': round(statistics.mean(abs(r['experimentalErrorMinutes']) for r in rows), 2)}
    return {'metrics': metrics, 'unmatchedReferenceEvents': unmatched, 'pairs': pairs}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--date', required=True, type=dt.date.fromisoformat)
    parser.add_argument('--days', type=int, default=7, choices=range(1, 8))
    parser.add_argument('--input-dir', type=Path, required=True)
    parser.add_argument('--fetch', action='store_true', help='Fetch and save live responses to input-dir')
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--chrome', default=os.environ.get('CHROME_BIN', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
    args = parser.parse_args()
    args.input_dir.mkdir(parents=True, exist_ok=True)
    start = instant(args.date.isoformat())
    end = start + args.days * 86400000
    report = {'auditedAtUtc': dt.datetime.now(dt.timezone.utc).isoformat(),
              'comparison': 'IH astronomical predictions versus Open-Meteo-derived model events; not observations',
              'sourceCodeSha256': hashlib.sha256((ROOT / 'src/js/tideService.js').read_bytes()).hexdigest(),
              'startDateUtc': args.date.isoformat(), 'days': args.days, 'stations': {}}
    for name, code, lat, lon in STATIONS:
        ih_path = args.input_dir / f'ih-tides-{code}.json'
        om_path = args.input_dir / f'tide-open-meteo-{name}.json'
        urls = {'reference': 'https://www.hidrografico.pt/hmapi/tidestation/?' + urllib.parse.urlencode({
            'portID': code, 'startDate': args.date.isoformat(), 'period': args.days}),
            'model': 'https://marine-api.open-meteo.com/v1/marine?' + urllib.parse.urlencode({
                'latitude': lat, 'longitude': lon, 'hourly': 'sea_level_height_msl',
                'timezone': 'UTC', 'start_date': (args.date - dt.timedelta(days=1)).isoformat(),
                'end_date': (args.date + dt.timedelta(days=args.days)).isoformat()})}
        cors = 'not recorded in replay'
        if args.fetch:
            ih, cors = fetch_json(urls['reference'])
            om, _ = fetch_json(urls['model'])
            ih_path.write_text(json.dumps(ih))
            om_path.write_text(json.dumps(om))
            (args.input_dir / f'provenance-{name}.json').write_text(json.dumps({
                'fetchedAtUtc': dt.datetime.now(dt.timezone.utc).isoformat(), 'urls': urls,
                'referenceAccessControlAllowOrigin': cors}))
        ih, om = json.loads(ih_path.read_text()), json.loads(om_path.read_text())
        if om.get('utc_offset_seconds') != 0:
            raise ValueError('Audit requires UTC model data')
        events = app_events(om, args.chrome)
        result = compare(om, ih, events, start, end)
        result.update({'requestedCoordinates': [lat, lon],
                       'returnedGridCoordinates': [om.get('latitude'), om.get('longitude')],
                       'referenceAccessControlAllowOrigin': cors,
                       'modelCoverageUtc': [om['hourly']['time'][0], om['hourly']['time'][-1]],
                       'referenceResponseSha256': hashlib.sha256(ih_path.read_bytes()).hexdigest(),
                       'modelResponseSha256': hashlib.sha256(om_path.read_bytes()).hexdigest()})
        provenance = args.input_dir / f'provenance-{name}.json'
        if provenance.exists():
            result['retrieval'] = json.loads(provenance.read_text())
        report['stations'][name] = result
        print(name, json.dumps(result['metrics']), 'unmatched:', len(result['unmatchedReferenceEvents']), flush=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + '\n')
    print('Report:', args.output)


if __name__ == '__main__':
    main()
