# Research handoffs

[START_HERE](../START_HERE.md) is the authoritative index for priorities, checkpoint status and document precedence. This directory holds cumulative research, experiments and supporting implementation references. The existing app contracts, workstream implementation handoffs and documentation guide remain in [docs](../README.md).

The five supplied supporting Markdown files were already present in the repository and matched the 30 December handoff package. They were moved here intact. The original package brief's dated checks are preserved in the [package checkpoint](2026-12-30-package-checkpoint.md). Resolve conflicting readiness claims using the index and the latest verified checkpoint. Historical filenames and prototype references inside the supplied documents identify source material and may refer to package members or earlier revisions.

## Local research inputs

Retain the original handoff package, its checksum manifest, experimental ZIPs and large datasets outside Git. The ignored repository-root `research-local/` directory is available for temporary extraction. Use `Research/Praias_KNMI_Adapter_Lab.zip` in the package for `knmi-lab/adapter.mjs`, its replay definition and manifest, and compact real frames. `Research/B5C173_decoder.zip` is reference material. The lightning lab ZIP and scheduled Worker text revisions are supporting inputs for their respective checkpoints. Keep the package intact and verify selected files against its checksum manifest before use. The original HDF5 datasets and some scientific scripts were outside the package.

When a checkpoint needs reusable code, place it with the relevant app code, tools or labs. Place small, provenance-documented regression fixtures under `tests/fixtures/` and reference the test that uses them. Check redistribution terms, remove credential values and private data, and retain representative failure cases. Keep bulk replay corpora and experiment archives local.

## Publication

GitHub reported a Pages deployment from `main` at commit `899d773`, and the repository is public. The Jekyll exclusions in `_config.yml` keep this research tree, the dated lightning operational record and local research inputs out of the Pages build. GitHub repository access is separate from Pages access. Keep secrets and private operational material outside the public repository, including Git history. Before committing operational documentation, check the tracked diff and the current Pages source and build rules. After an authorized deployment, verify the affected paths against the published site.
