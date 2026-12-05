#!/usr/bin/env python3
"""Isolated TICON-4/PyFES event-time experiment. Never imported by the app.

Run with the scientific environment described in environment.yml.
Only --fetch-reference performs network requests; all other runs replay files.
No fitted timing offset, tide-height datum or beach assignment is applied.
"""
import argparse
import datetime as dt
import hashlib
import json
import math
from pathlib import Path
import platform
import sys
import urllib.parse
import urllib.request

import numpy as np
import pyfes

HERE = Path(__file__).resolve().parent
PINNED_ENGINE = '2026.10.0'
# Only synonyms whose six-digit Doodson number and speed are checked below.
# No phase rotations are introduced to force agreement with IH.
ALIASES = {'EP2': 'Eps2', 'SGM': 'Sigma1', 'SA': 'Sa1',
           '3N2': 'Delta2', '3L2': 'L2P'}
MANUAL_NAMES = {'EP2': 'EPS2', 'SGM': 'SIGMA1'}
PORTS = {'cascais': 15, 'peniche': 29}
RECORD_PORT = {'cascais-209a-prt-uhslc_rq': 'cascais',
               'cascais-209-prt-uhslc_fd': 'cascais',
               'penichetg-pen-prt-cmems': 'peniche'}


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def epoch(value):
    parsed = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return parsed.timestamp()


def utc(seconds):
    return dt.datetime.fromtimestamp(float(seconds), dt.timezone.utc).isoformat()


def settings():
    # Supplied constituents only: no minor-constituent inference and no extra
    # equilibrium long-period signal added on top of fitted long-period terms.
    return (pyfes.FESSettings().with_inference_type(pyfes.ZERO)
            .with_compute_long_period_equilibrium(False)
            .with_time_tolerance(0).with_num_threads(1))


def qualify(record, definitions):
    table = pyfes.wave_table_factory(pyfes.DARWIN)
    accepted, audit = {}, []
    seen = set()
    for row in record['rows']:
        name = row['con']
        if name in seen:
            raise ValueError(f'Duplicate constituent {name}')
        seen.add(name)
        amplitude, phase = float(row['amp']), float(row['pha'])
        if not math.isfinite(amplitude) or amplitude < 0 or not math.isfinite(phase):
            raise ValueError(f'Invalid constituent {name}')
        definition = definitions[MANUAL_NAMES.get(name, name)]
        item = {'publishedName': name, 'engineName': ALIASES.get(name, name),
                'amplitudePublished': amplitude, 'phaseDegrees': phase,
                'manualDefinition': definition}
        try:
            wave = table[item['engineName']]
        except pyfes.ConstituentValidationError:
            item.update(status='omitted', reason='Not supported by pinned Darwin engine')
        else:
            speed = wave.frequency(pyfes.DEGREE_PER_HOUR)
            doodson = wave.xdo_numerical()[:6]
            item.update(engineSpeedDegreesPerHour=speed, engineDoodson=doodson)
            if abs(speed - definition['speedDegreesPerHour']) > .000005 or doodson != definition['doodson']:
                item.update(status='omitted', reason='Definition mismatch: same name is not the same wave')
            else:
                canonical = wave.name
                if canonical in accepted:
                    raise ValueError(f'Duplicate engine wave {canonical}')
                accepted[canonical] = (amplitude, phase)
                item.update(status='included', engineName=canonical)
        audit.append(item)
    if not all(name in accepted for name in ['M2', 'S2', 'N2', 'K1', 'O1']):
        raise ValueError('Essential local constituents missing')
    return accepted, audit


def prediction(constituents, latitude, seconds):
    dates = np.rint(np.asarray(seconds) * 1e6).astype('int64').astype('datetime64[us]')
    short, long = pyfes.evaluate_tide_from_constituents(
        constituents, dates, latitude, settings=settings())
    result = np.asarray(short) + np.asarray(long)
    if not np.all(np.isfinite(result)):
        raise ValueError('Non-finite harmonic prediction')
    return result


def find_events(evaluate, start, end, step=600):
    # Padding lets boundary events be bracketed rather than silently discarded.
    times = np.arange(start - 3600, end + 3600 + step, step, dtype=float)
    heights = evaluate(times)
    high = np.flatnonzero((heights[1:-1] > heights[:-2]) & (heights[1:-1] > heights[2:])) + 1
    low = np.flatnonzero((heights[1:-1] < heights[:-2]) & (heights[1:-1] < heights[2:])) + 1
    indices = np.concatenate([high, low])
    kinds = np.concatenate([np.ones(len(high)), -np.ones(len(low))])
    left, right = times[indices - 1].copy(), times[indices + 1].copy()
    # Vectorized ternary refinement of the actual harmonic curve, not a
    # parabola fitted to hourly samples. Numerical precision is not model error.
    for _ in range(24):
        a = left + (right - left) / 3
        b = right - (right - left) / 3
        keep_right = kinds * evaluate(a) < kinds * evaluate(b)
        left = np.where(keep_right, a, left)
        right = np.where(keep_right, right, b)
    refined = (left + right) / 2
    values = evaluate(refined)
    return sorted([{'instant': float(t), 'kind': 'high' if k > 0 else 'low',
                    'relativeHeightPublishedUnits': float(h)}
                   for t, k, h in zip(refined, kinds, values) if start <= t < end],
                  key=lambda event: event['instant'])


def reference_events(directory, port, start_date, days, fetch):
    directory.mkdir(parents=True, exist_ok=True)
    rows, provenance = {}, []
    # The website endpoint returned seven days even for period=31. Request
    # verified seven-day batches and enforce requested coverage ourselves.
    for offset in range(0, days, 7):
        day = start_date + dt.timedelta(days=offset)
        path = directory / f'ih-{port}-{day.isoformat()}-7.json'
        meta = path.with_suffix('.provenance.json')
        if not path.exists():
            if not fetch:
                raise FileNotFoundError(f'{path}; use --fetch-reference for explicit downloads')
            url = 'https://www.hidrografico.pt/hmapi/tidestation/?' + urllib.parse.urlencode({
                'portID': port, 'startDate': day.isoformat(), 'period': 7})
            with urllib.request.urlopen(url, timeout=30) as response:
                raw = response.read()
                payload = json.loads(raw)
                if not isinstance(payload, list):
                    raise ValueError('IH did not return event rows')
            path.write_bytes(raw)
            meta.write_text(json.dumps({'url': url, 'sha256': sha(path),
                                        'retrievedAtUtc': dt.datetime.now(dt.timezone.utc).isoformat()}))
        info = json.loads(meta.read_text()) if meta.exists() else {'sha256': sha(path), 'path': str(path)}
        if info['sha256'] != sha(path):
            raise ValueError('Reference response fingerprint changed')
        provenance.append(info)
        for row in json.loads(path.read_text()):
            if row.get('tide') not in ['PM', 'BM']:
                continue  # Exclude Moon-phase entries, including out-of-window entries.
            if row.get('portCode') != port:
                raise ValueError('Wrong port in IH response')
            time = epoch(row['date'])
            key = (time, row['tide'])
            event = {'instant': time, 'kind': 'high' if row['tide'] == 'PM' else 'low'}
            if key in rows and rows[key] != event:
                raise ValueError('Conflicting reference events')
            rows[key] = event
    start = epoch(start_date.isoformat())
    end = start + days * 86400
    return sorted([r for r in rows.values() if start <= r['instant'] < end],
                  key=lambda r: r['instant']), provenance


def compare(model, reference):
    used, pairs, missing = set(), [], []
    for ref in reference:
        candidates = [(i, e) for i, e in enumerate(model) if i not in used
                      and e['kind'] == ref['kind'] and abs(e['instant'] - ref['instant']) <= 3 * 3600]
        if not candidates:
            missing.append({'kind': ref['kind'], 'timeUtc': utc(ref['instant'])})
            continue
        index, event = min(candidates, key=lambda x: abs(x[1]['instant'] - ref['instant']))
        used.add(index)
        pairs.append({'kind': ref['kind'], 'referenceTimeUtc': utc(ref['instant']),
                      'modelTimeUtc': utc(event['instant']),
                      'signedErrorMinutes': (event['instant'] - ref['instant']) / 60})
    metrics = {}
    for kind in ['high', 'low']:
        errors = np.array([p['signedErrorMinutes'] for p in pairs if p['kind'] == kind])
        if len(errors):
            metrics[kind] = {'count': len(errors), 'meanAbsoluteErrorMinutes': float(np.abs(errors).mean()),
                             'meanSignedErrorMinutes': float(errors.mean()),
                             'p95AbsoluteErrorMinutes': float(np.percentile(np.abs(errors), 95)),
                             'maxAbsoluteErrorMinutes': float(np.abs(errors).max())}
    return {'metrics': metrics, 'unmatchedReference': missing,
            'unmatchedModel': [{'kind': e['kind'], 'timeUtc': utc(e['instant'])}
                               for i, e in enumerate(model) if i not in used], 'pairs': pairs}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--start', required=True, type=dt.date.fromisoformat)
    parser.add_argument('--days', type=int, default=31)
    parser.add_argument('--reference-dir', required=True, type=Path)
    parser.add_argument('--fetch-reference', action='store_true')
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--step-seconds', type=int, default=600, choices=[120, 600])
    args = parser.parse_args()
    if not 1 <= args.days <= 366:
        parser.error('--days must be between 1 and 366')
    if pyfes.__version__ != PINNED_ENGINE:
        raise RuntimeError(f'Expected PyFES {PINNED_ENGINE}; found {pyfes.__version__}')
    source = HERE / 'ticon4-pilot-constants.json'
    definition_file = HERE / 'ticon4-constituent-definitions.json'
    inputs = json.loads(source.read_text())
    definitions = json.loads(definition_file.read_text())['definitions']
    start, end = epoch(args.start.isoformat()), epoch(args.start.isoformat()) + args.days * 86400
    report = {'researchOnly': True, 'createdAtUtc': dt.datetime.now(dt.timezone.utc).isoformat(),
              'engine': {'name': 'PyFES', 'version': pyfes.__version__, 'numpy': np.__version__,
                         'python': platform.python_version(), 'platform': platform.platform(),
                         'configuration': 'Darwin/Schureman; ZERO inference; additional equilibrium disabled; time tolerance 0; one thread'},
              'startUtc': utc(start), 'endUtcExclusive': utc(end), 'bracketingStepSeconds': args.step_seconds,
              'numericalRefinementIterations': 24,
              'sourceSha256': sha(source), 'definitionsSha256': sha(definition_file),
              'scriptSha256': sha(__file__), 'records': []}
    references = {}
    for record in inputs['records']:
        port_name = RECORD_PORT.get(record['recordId'])
        if port_name is None:
            continue  # Nazaré retained as input, but no benchmark was chosen for it.
        port = PORTS[port_name]
        if port not in references:
            references[port] = reference_events(args.reference_dir, port, args.start, args.days, args.fetch_reference)
        refs, provenance = references[port]
        if not refs:
            raise ValueError('No official reference events in comparison period')
        constituents, audit = qualify(record, definitions)
        latitude = float(record['rows'][0]['lat'])
        evaluate = lambda times: prediction(constituents, latitude, times)
        events = find_events(evaluate, start, end, args.step_seconds)
        result = compare(events, refs)
        result.update(recordId=record['recordId'], portId=port, constituentAudit=audit,
                      includedCount=len(constituents), referenceProvenance=provenance,
                      heightStatus='Relative curve only; no hydrographic datum or absolute-height qualification',
                      eventCount=len(events), referenceCount=len(refs))
        report['records'].append(result)
        print(record['recordId'], 'included', len(constituents),
              json.dumps(result['metrics']), 'unmatched', len(result['unmatchedReference']), len(result['unmatchedModel']), flush=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + '\n')
    print('Saved', args.output)


if __name__ == '__main__':
    main()
