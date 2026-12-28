"""Offline release checks for the pilot's request shape and charge ledger."""
import argparse
import contextlib
import io
import json
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch
import urllib.error
import urllib.parse

sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
import livesky_pilot as pilot


class PilotBudget(unittest.TestCase):
    run_id = "2026-12-27T00:00"

    def test_batch_elevation_cardinality(self):
        for size in (1,12,24):
            points = [{"latitude":39+i*.01,"longitude":-10} for i in range(size)]
            fields = pilot.directional_params(self.run_id,points)
            self.assertEqual([len(fields[name].split(",")) for name in ("latitude","longitude","elevation")],
                             [size]*3)
            self.assertEqual(fields["elevation"].split(","),["nan"]*size)

    def test_failed_duplicate_and_mixed_run_reservations(self):
        with tempfile.TemporaryDirectory() as scratch, contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
            output = pathlib.Path(scratch)
            args = argparse.Namespace(output=output)
            parser = argparse.ArgumentParser()
            ledger = output/"pilot-ledger-2026-12-28.json"
            sites = [{"latitude":39,"longitude":-10}]*24
            run_ms = pilot.millis(self.run_id)
            failure = urllib.error.HTTPError(pilot.ENDPOINT,400,"Bad request",{},io.BytesIO(b'{"reason":"test"}'))
            def try_tier(tier, run=self.run_id, target=ledger, day="2026-12-28", points=sites):
                pilot.run_tranche(parser,args,target,day,tier,run,points,run_ms,run_ms)
            with patch.object(pilot.urllib.request,"urlopen",side_effect=failure) as requested:
                with self.assertRaises(SystemExit):
                    try_tier("disk")
                row = json.loads(ledger.read_bytes())[0]
                self.assertEqual((row["charged"],row["status"],row["providerReason"]),(24,"failed","test"))
                self.assertEqual(len(urllib.parse.parse_qs(urllib.parse.urlsplit(requested.call_args.args[0]).query)
                                     ["elevation"][0].split(",")),24)
                with self.assertRaises(SystemExit):
                    try_tier("disk")
                with self.assertRaises(SystemExit):
                    try_tier("scenery",points=sites[:12])
                with self.assertRaises(SystemExit):
                    try_tier("scenery",run="2026-12-27T12:00",points=sites[:12])
                with self.assertRaises(SystemExit):
                    try_tier("disk",target=output/"pilot-ledger-2026-12-29.json",day="2026-12-29")
                self.assertEqual(requested.call_count,1)

    def test_local_capture_cannot_repeat(self):
        with tempfile.TemporaryDirectory() as scratch, contextlib.redirect_stdout(io.StringIO()):
            output=pathlib.Path(scratch)
            # Both transport failures remain reserved against the local allowance.
            with patch.object(pilot.urllib.request,"urlopen",side_effect=TimeoutError()) as request:
                pilot.local_capture(output,"2026-12-28")
                rows=json.loads((output/"pilot-local-ledger-2026-12-28.json").read_bytes())
                self.assertEqual(sum(row["charged"] for row in rows),3)
                with self.assertRaises(FileExistsError):
                    pilot.local_capture(output,"2026-12-28")
                self.assertEqual(request.call_count,2)


if __name__=="__main__":
    unittest.main()
