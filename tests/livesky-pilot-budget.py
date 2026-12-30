"""Offline release checks for the pilot's request shape and charge ledger."""
import argparse
import contextlib
import datetime as dt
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
import livesky_pilot_schedule as schedule
import livesky_archive as archive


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
                self.assertEqual(len(urllib.parse.parse_qs(urllib.parse.urlsplit(requested.call_args[0][0]).query)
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
                self.assertEqual(sum(row["charged"] for row in rows),4)
                with self.assertRaises(FileExistsError):
                    pilot.local_capture(output,"2026-12-28")
                self.assertEqual(request.call_count,2)

    def test_schedule_reuses_an_eligible_published_run(self):
        utc = dt.timezone.utc
        start = dt.datetime(2026,12,30,16,20,tzinfo=utc)
        end = dt.datetime(2026,12,30,18,25,tzinfo=utc)
        millis = lambda moment: int(moment.timestamp()*1000)
        event = {"sunsetMs":millis(start+dt.timedelta(hours=1)),
                 "window":{"hasNauticalEnd":True,"startMs":millis(start),"endMs":millis(end)},
                 "first":millis(start-dt.timedelta(hours=1)),"last":millis(end+dt.timedelta(hours=1))}
        run = start.replace(hour=6,minute=0)
        self.assertIsNone(schedule.availability(start.replace(hour=12,minute=53),run,event))
        self.assertEqual(schedule.availability(start.replace(hour=5),run,event),"before-pilot-window")
        self.assertEqual(schedule.availability(start.replace(hour=20),run,event),"after-sunset")
        self.assertEqual(schedule.availability(start.replace(hour=12),run,{**event,"last":millis(start)}),
                         "base-run-does-not-bracket-event")
        newer = json.dumps({"model":{"initializedAtMs":millis(run+dt.timedelta(hours=6))}}).encode()
        original = json.dumps({"model":{"initializedAtMs":millis(run)}}).encode()
        with patch.object(schedule,"git",side_effect=[b"newer\noriginal\n",newer,original]) as git:
            self.assertEqual(schedule.published_base(pathlib.Path("."),"2026-12-30T06:00"),original)
            self.assertEqual(git.call_count,3)

    def test_archive_recovery_preserves_first_indexing_time(self):
        with tempfile.TemporaryDirectory() as scratch, patch.object(archive,"git",return_value=b""):
            output=pathlib.Path(scratch)
            received=1798640000000
            record={"kind":"regional-cloud-forecast","region":"santa-cruz-pilot-v1",
                    "bounds":{},"provider":"Open-Meteo","product":"ICON Global",
                    "eventDay":"2026-12-30","initializedAtMs":received-1200000,
                    "receivedAtMs":received,"publishedAtMs":received,"liveExpiresAtMs":received+3600000,
                    "firstValidTimeMs":received,"lastValidTimeMs":received+3600000,"columns":[]}
            import gzip
            source=output/"pilot-source-20261230T0600.json.gz"
            source.write_bytes(gzip.compress(archive.encode(record)))
            first=archive.build("HEAD",output,received+30000,stamp_pilot_publication=True)[0]
            again=archive.build("HEAD",output,received+60000,stamp_pilot_publication=True)[0]
            self.assertEqual(first["publishedAtMs"],received+30000)
            self.assertEqual(again,first)

    def test_missing_source_and_spent_tranche_do_not_acquire(self):
        now=dt.datetime(2026,12,30,12,53,tzinfo=dt.timezone.utc)
        with tempfile.TemporaryDirectory() as scratch, patch.object(schedule,"diagnostic") as outcome, \
                patch.object(schedule,"published_base") as base:
            output=pathlib.Path(scratch)
            ledger=output/"pilot-ledger-2026-12-30.json"
            for status,expected in [("received","received-ledger-source-missing"),("reserved","charged-attempt-unavailable")]:
                ledger.write_bytes(archive.encode([{"tier":"disk","run":"2026-12-30T06:00","status":status}]))
                schedule.capture(output,output,now,output)
                self.assertEqual(outcome.call_args[0][1],expected)
            base.assert_not_called()


if __name__=="__main__":
    unittest.main()
