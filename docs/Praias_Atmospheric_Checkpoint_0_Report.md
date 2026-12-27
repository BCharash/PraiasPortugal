# Praias Atmospheric Checkpoint 0

The owner accepted the clean production tree at `25c0e94f70393ca5610a870bb5a06f90a254a5a5` as the authoritative baseline and rollback reference. The production ZIP was a repository snapshot, and the owner waived the ZIP comparison. The new implementation contract governs checkpoint scope and approval. Consult the cumulative handoff for research relevant to each checkpoint. The owner waived the full historical reread and deferred actual iPhone testing to later checkpoints.

The owner accepted the verified research assets, metadata and checksums, and the 30 passing Atmospheric state, environment context, weather service and weather request checks run in a JavaScript harness. The reference NPZ SHA-256 is `1da9652fadc6542e93ff96b0fa291cedb7af9e338dc93dca8abb52cb4fbf4cf1`. The current production sky table SHA-256 is `d55cff5b00919e309f71d153ceb97162f37a9ccaef08e631e5b97e4a85cfe0ef`, matching the release query in `index.html`.

The Chrome and Edge runs of `tests/sky-preview-check.py --atmospheric-review-dir` stopped at `Page.enable` before application assertions. In a bounded Chrome follow-up with isolated profiles, SwiftShader and GPU-disabled software compositing both terminated with an unusable GPU process. In-process SwiftShader timed out after 14 seconds. There are no automated production screenshots or browser diagnostics from these runs. No production code, GPU settings or drivers changed.

## Manual desktop baseline

1. Open `index.html` with Live Server in your usual browser and append `?dev` to the URL. Open the dashboard and select **Atmospheric** under **Sky Rendering Engine**. Note your current sky settings so you can restore them afterward.
2. Capture the dashboard and Sky View in daylight. Use a mostly clear forecast and a lower-visibility or overcast forecast when available. Record the beach, forecast time and cloud and visibility values alongside the screenshots. Toggle **Show clouds** off for a matching cloud-hidden capture, then restore it. Record any weather case that was unavailable.
3. Use the celestial simulator to capture sunset, nautical twilight and night while keeping the solar position marker and trajectory visible where applicable. Use **Show Sky diagnostics** to copy the diagnostics alongside the captures. Restore the original settings after the review.

## Decisions carried forward

Keep the current renderer as an internal asset-failure fallback for the existing Atmospheric engine. For Checkpoint 3, preserve the visible solar disk. When it is represented by an obscured position marker, add one CSS pixel to the existing outline, keep the sky and clouds visible inside the circle, and mask the solar trajectory there. Preserve sunset animation trajectory suppression. Add no artificial rays, halos or decorative solar graphics.

Checkpoint 1 awaits explicit owner authorization.
