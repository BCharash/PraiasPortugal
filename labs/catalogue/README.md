# Mainland pilot catalogue

5 December 2026 · Breakpoint 2A · Standalone review

The pilot reads the [reviewed pilot registry](pilot-registry.json), [2026 Annex I draft](../../docs/inventory/mainland-annex-i-2026-draft.csv), and [legacy catalogue](../../data/beaches.json). It emits a standalone JSON report. Permanent UUIDs come from the registry. The generator resolves approved pilot links by exact code, expected water name, and municipality. Source omissions and conflicts remain in the review report while the beach identity persists. Cases awaiting an identity decision are kept outside the UUID list.

## Run and verify

From the repository root in PowerShell:

```powershell
& ./labs/catalogue/Build-PilotCatalogue.ps1 -OutputFile ./labs/catalogue/pilot-result.json
& ./labs/catalogue/Test-PilotCatalogue.ps1
```

The generator takes optional `-RegistryFile` and `-AnnexFile` paths for local experiments. The destination directory must exist. The tests use temporary inputs and output, leaving the reviewed registry and app data intact. The pilot requires PowerShell and runs without packages or network access.

## Measured result

The [generated result](pilot-result.json) contains **five identities**, of which **two pass the pilot discovery gate**, **four matched bathing-water links**, **one historical sampling point**, and **five review items**.

| Case | Outcome |
|---|---|
| Duquesa | Accepted pilot identity, annual bathing-water link, and municipal map point. |
| Bafureira | Accepted pilot identity and municipal map point. There is no direct 2026 Annex I code assigned. Current restrictions and vehicle access are outside the pilot. |
| Santa Rita Norte and Sul | Two IDs and two annual links. APA’s historical shared sampling point appears separately. Each beach still needs a verified representative point. |
| Baleal Norte | New mainland identity and annual link. Its map point still needs verification. |
| Caxias and São Bruno | Named candidates and evidence remain queued for scope and point review. |
| Guincho | Both printed and candidate codes remain in the queue while the named sections and legacy pin are reviewed. |

Point evidence for Duquesa and Bafureira comes from the municipal beach map pages. The [source inspection](../../docs/Mainland_Catalogue_Source_Inspection.md) documents the remaining place and sampling evidence. [Duquesa](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-duquesa) · [Bafureira](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira)

Verified with Windows PowerShell. Repeat builds and reordered source rows produced identical JSON. A simulated rename and corrected pin kept the permanent UUID and source link. An omitted annual row and a conflicting source name both generated review entries. These are pilot checks. Bulk GIS reconciliation, mainland discovery gating, routes, and harmonic assignments remain later steps.
