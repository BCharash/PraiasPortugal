# Praias Atmospheric Checkpoint 4

The owner visually approved Checkpoint 3. This compatibility pass used app baseline `5d3603d`. The checks did not justify a production renderer change.

## Verification

- The existing cloud-light fixture passed. At a solar elevation of −2°, its 1.2 km sample was in Earth shadow while the 8.5 km sample still received direct sunlight. The diffuse-only case remained lit. The direct transition was continuous across the sampled horizon sweep, and lighting changes preserved sprite alpha.
- Chromium passed clear, partial and fully obscured disk fixtures, trajectory pixel comparisons at DPR 1–3, forward/reverse simulator scrubbing and sunset playback. Partial coverage preserved the clear colour on the exposed side of the disk. Opaque coverage extinguished disk emission.
- Synthetic low and high decks at Santa Rita Sul used the same date, solar geometry, 93% cover and forecast visibility. The low deck rendered as darker mauve and rust patches, while the high deck was more translucent against the sunset sky. Both left the actual solar sightline open with sampled disk transmission 1.0. Hiding clouds preserved the sky radiance and matched disk inputs. All five display controls left the paused cloud canvas pixel-identical. Compression changed mean backdrop display luminance from 0.3430 at 0% to 0.3418 at 20% and 0.3375 at 100%, with the same physical sky and exposure.
- Cloud geometry, motion, altitude and directional placement use the existing paths. The review used synthetic cloud inputs. Actual regional horizon-bank placement, outdoor colour matching and iPhone Safari appearance remain for visual review.
- The wider Chromium suite passed state and weather contracts, forecast preview, cloud motion and 37 fixtures. Its strict desktop dashboard screenshot comparison stopped on 25 differing pixels out of 1,152,000. The Enhanced and Atmospheric cloud canvases were byte-identical in the same check, with equal request counts. The dashboard comparison remains open.

## Physical limits

The E3 direct and diffuse cloud illumination remains a compatibility approximation alongside the Lab 7C backdrop. The existing observer-side cloud alpha can cover the disk and backdrop where sprites overlap. The sky LUT supplies integrated clear-sky radiance along the whole ray. A cloud sprite cannot separate scattering in front of the cloud, scattering behind it, and cloud-scattered light. The 93% replay therefore does not establish how bright the glare should be behind a genuinely opaque deck. A future physical cloud-lighting checkpoint should evaluate that separation with directional cloud optical depth and matched direct and diffuse illumination. A global glare reduction based on total forecast cover would also dim clear sightlines.

Near the horizon, the app uses the existing apparent-position and horizon clip for the finite-size disk graphic. The matched solar table uses straight rays at geometric elevations starting at 0°. Where the graphic remains visible below geometric zero, transmission holds at the 0° sample. This approximation does not model refracted ray paths or varying transmission across the solar disk.

## Visual acceptance

In Live Server, select **Atmospheric** and compare the sunset with clouds shown and hidden. At the same simulator time, check low clouds against high clouds, then scrub through sunset in both directions. If the forecast offers a cloud crossing the disk, check the exposed portion and the fully obscured outline. Use **Export Sky diagnostics JSON** for any surprising glare or cloud colour. Checkpoints 5 and 5B await authorization.
