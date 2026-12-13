# Praias de Portugal — Codex integration release 0.98

Use the production ZIP as the input dataset, not older checkpoints. Back up the repository and inspect current loaders before replacing data. No app code is supplied.

## Integration order
1. Load four catalogues and join by UUID. Preserve existing UUIDs and coordinates. Add parent/section handling: parents remain selectable; exclude parents from independent physical beach counts when sections are counted. Co-located pins may be clustered, never merged by coordinates.
2. Use resolved-attributes as filter input, not sparse evidence sidecars. Missing evidence is unknown. Present passes include, absent passes exclude, unknown passes both, not applicable passes exclude only; indifferent always passes. Show unknown active filters. AND across filters, OR within selected categorical values. Do not inherit parent facilities.
3. Display annual water quality by verified water code and year. Do not treat it as current advisory. Awards are year-specific. Do not infer absence from APA zero or from an unmatched award list.
4. Keep mapped food/surf separate from verified beachside services. New section service associations are not recalculated; missing means unknown.
5. Weather and astronomy available for all; tides and local water temperature require verified applicability and provider. Never substitute marine forecasts for inland sites.
6. Implement maintenance contracts and test vectors in maintenance/; start disabled, dry-run, validate, protect manual coordinates, publish atomically, retain last valid release. No paid dependency required by design.
7. Run filter vectors, UUID joins, existing favourites migration, map and mobile tests, offline rollback, and maintenance failure scenarios before deployment.

## Release limitations
Eleven new sections use provisional APA source pins. Existing Guincho Norte linked without moving it. New section positive facilities use its own APA record; zero remains unknown. New section award flags remain unknown pending section-aware reconciliation. No new negative values inferred. APA published totals differ from retained raw counts; see research archive. No PWA execution or live maintenance deployment performed.

## Validation
```json
{
  "version": "0.98",
  "counts": {
    "mainland": {
      "identities": 649,
      "states": {
        "unknown": 14541,
        "present": 3610,
        "absent": 21
      }
    },
    "mainland-inland": {
      "identities": 166,
      "states": {
        "unknown": 3680,
        "present": 968
      }
    },
    "azores": {
      "identities": 88,
      "states": {
        "present": 659,
        "unknown": 1805
      }
    },
    "madeira": {
      "identities": 60,
      "states": {
        "present": 358,
        "unknown": 1322
      }
    }
  },
  "newSections": [
    "c4efd814-9b0a-5a0f-b6f1-139846dab91d",
    "5490dad6-20e3-5811-afe7-4d10fa1ea0ad",
    "1a490c5a-f8c2-5957-a201-3bc35d98a195",
    "6070c103-4e2e-557b-908b-3c0e635b98d3",
    "a9938188-457d-5d19-88d6-32aa2f8c2219",
    "4364db08-1411-580e-82e9-a5327df8b86b",
    "24af1ead-2689-56c3-9e9f-cd1101606300",
    "3d338cc3-cb51-59c6-bf59-c795bfd735a2",
    "aa0c2c22-e886-5ba6-b081-7cd8b6b3885d",
    "b550fe3d-f916-56ae-8172-ecf53e7a1c35",
    "72a20e64-9b70-5bc1-9f33-939c292689e2"
  ],
  "limitations": [
    "New section pins are provisional APA points, not verified dry-land pins.",
    "No new negative states inferred.",
    "New section mapped services and research sidecars remain sparse; do not inherit parent facilities.",
    "PWA and maintenance workflows not executed."
  ]
}
```
