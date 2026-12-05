"""Focused checks of the isolated pilot; no production files/providers involved."""
import importlib.util
import json
from pathlib import Path
import unittest

import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('harmonic_pilot', HERE / 'harmonic-pilot.py')
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)


class HarmonicPilotChecks(unittest.TestCase):
    def test_refined_extrema_against_analytic_curve(self):
        period, phase = 12.42 * 3600, 1234
        curve = lambda times: np.cos(2 * np.pi * (times - phase) / period)
        coarse = pilot.find_events(curve, 0, 3 * period, 600)
        fine = pilot.find_events(curve, 0, 3 * period, 120)
        self.assertEqual(len(coarse), 6)
        self.assertEqual(len(fine), 6)
        for i, (a, b) in enumerate(zip(coarse, fine)):
            expected = phase + i * period / 2
            self.assertLess(abs(a['instant'] - expected), .05)
            self.assertLess(abs(a['instant'] - b['instant']), .05)
            self.assertEqual(a['kind'], 'high' if i % 2 == 0 else 'low')

    def test_window_edge_extrema_and_constant_datum(self):
        period, phase = 12.42 * 3600, 1234
        curve = lambda times: np.cos(2 * np.pi * (times - phase) / period)
        base = pilot.find_events(curve, phase, phase + period)
        raised = pilot.find_events(lambda times: 7 * curve(times) + 123, phase, phase + period)
        self.assertEqual(len(base), 2)
        self.assertEqual(len(raised), 2)
        for a, b in zip(base, raised):
            self.assertLess(abs(a['instant'] - b['instant']), .05)

    def test_event_kind_unique_pairing_and_missing_data(self):
        model = [{'instant': 60, 'kind': 'high'}, {'instant': 300, 'kind': 'low'}]
        reference = [{'instant': 0, 'kind': 'high'}, {'instant': 100, 'kind': 'high'},
                     {'instant': 300, 'kind': 'low'}, {'instant': 86400, 'kind': 'low'}]
        result = pilot.compare(model, reference)
        self.assertEqual(result['metrics']['high']['count'], 1)
        self.assertEqual(result['metrics']['high']['meanSignedErrorMinutes'], 1)
        self.assertEqual(len(result['unmatchedReference']), 2)
        self.assertEqual(result['unmatchedModel'], [])

    def test_port_mapping_and_same_name_definition_trap(self):
        records = json.loads((HERE / 'ticon4-pilot-constants.json').read_text())['records']
        definitions = json.loads((HERE / 'ticon4-constituent-definitions.json').read_text())['definitions']
        self.assertEqual(len(pilot.RECORD_PORT), 3)
        self.assertEqual(pilot.RECORD_PORT['penichetg-pen-prt-cmems'], 'peniche')
        for record in records:
            accepted, audit = pilot.qualify(record, definitions)
            mks = next(x for x in audit if x['publishedName'] == 'MKS2')
            self.assertEqual(mks['status'], 'omitted')
            self.assertIn('Definition mismatch', mks['reason'])
            self.assertNotIn('MKS2', accepted)
            self.assertEqual(next(x for x in audit if x['publishedName'] == 'EP2')['engineName'], 'Eps2')
            self.assertEqual(next(x for x in audit if x['publishedName'] == 'SA')['engineName'], 'Sa1')

    def test_utc_interpretation(self):
        self.assertEqual(pilot.epoch('2026-07-01 12:00:00'), pilot.epoch('2026-07-01T12:00:00Z'))
        self.assertEqual(pilot.epoch('2026-07-01T13:00:00+01:00'), pilot.epoch('2026-07-01T12:00:00Z'))


if __name__ == '__main__':
    unittest.main()
