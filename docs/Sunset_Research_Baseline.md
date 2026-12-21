# Praias sunset research baseline 1.0.0

The scoring snapshot is experimental-1.0.0, introduced in production commit 853c598. Export tracing preserves the score functions, weights, gates and event windows. The research framework reserves independent outputs for solar disk visibility, golden-hour illumination of land and sea, cloud colour, afterglow, and atmospheric transparency. The baseline implements three event components and one internal visibility proxy. The two new indices have no formula or weight. No grade is exposed in the normal interface.

## Shared inputs and geometry

- The selected beach supplies geographic latitude, longitude and IANA timezone. UTC epoch milliseconds are converted to civil time. The event uses the selected civil date and ordinary sea-level upper-limb sunset. The bundled calculateSolarPosition computes day-of-year fractional angle, harmonic equation of time and solar declination, true solar time corrected for longitude and civil UTC offset, hour angle, then elevation and north-clockwise azimuth. Its exact coefficients are in the bundled celestial service. The horizon solver bisects around the fixed refraction and solar semidiameter model. Observer height, terrain, wavelength-dependent refraction and local horizon profile are outside this baseline.
- Score every five minutes from sunset minus 45 minutes through sunset plus 100 minutes, stopping before the first sample below −12°. Skip samples without a valid model plan. The separate export input timeline starts at minus 90 minutes and ends at the −12° crossing, including the terminal instant.
- Regional hourly low, middle and high cloud cover is floored to a five-minute UTC request bucket, then linearly interpolated between adjacent provider frames at most three hours apart. Both values must be finite and in [0,100]. Unknown is null. A known zero stays zero. Local visibility in metres comes from already acquired local hourly weather at an exact hour or interpolated between consecutive hourly rows.
- Geometry is spherical with radius 6,371 km. For distance d and height z in km, apparent elevation is atan2((R+z)cos(d/R)−R, (R+z)sin(d/R)). Model base/top pairs are 0.4/1.8, 2.8/5.5 and 7/10 km, respectively 1.4, 2.7 and 3 km thick. These are illustrative layers. Pressure-level wind and height do not determine their opacity or actual boundaries.
- Cloud canvas representatives use the window 55°–305° expanded to include the event's sunrise/set bearing, range 12–450 km, positive top elevation and centre elevation ≤25°. Base elevation clips at zero. Centre elevation is the mean of top and clipped base. The nearest supported nonzero-cover representative is retained per 5° × 2.5° bearing/elevation bin, using 2.5° bearing bins within 12° of sunrise or sunset. The model supplies sparse point evidence.

Below c(x)=min(1,max(0,x)). Cover is the fractional value after dividing by 100. Transmission denotes a diagnostic proxy.

## Solar disk visibility

**Sun → observer.** Trace 20 geodesic targets at 15, 30, …, 300 km on the instantaneous solar azimuth. Pick the first input column within that column's support radius of the target. Require its angular offset from the Sun to be within atan2(support radius, distance), and select the first assumed layer whose projected base/top brackets max(0, solar altitude). Ignore absent columns, nonintersecting layers and missing cover. T=∏(1−0.75c(cover)) over unique column/layer pairs. Keep support count divided by 20 separately. With zero supported targets, T is null. A gap adds neither a clear observation nor an extinction term.

For altitude a≥−0.83°, H=c((a+0.83)/0.53) and V=c(visibility metres/25,000). D=100HTV, with null when T or V is unknown. The event disk score is the mean of supported samples from sunset minus 15 minutes through sunset, requiring two samples. H is a linear sea-level limb proxy, T a cover penalty, and V a local scalar.

## Cloud colour potential

Only binned visible representatives within ±35° of instantaneous solar azimuth contribute. For each, width w=min(bin width, 2 atan2(footprint radius, distance)) in degrees. Its angular area A=w×max(0,top elevation−base elevation). Use h=(base+top)/2. At the cloud coordinates calculate the local Sun elevation α. Geometric Earth dip δh=acos(R/(R+h)) in degrees. L=c((α+δh)/0.5).

**Sun → cloud.** The local solar position and Earth-limb geometry are computed. A uniform factor of 0.7 represents assumed upstream transmission. No remote cloud interception or atmospheric extinction is traced.

**Cloud → observer.** Vc=exp(−d/350 km), multiplied by 0.45 if another representative is nearer than 0.9d, within half the subject's angular width in bearing, and overlaps its centre elevation. This is apparent-distance attenuation and binary overlap.

The cloud term is canvas=Σ(A×Q×L×Vc×0.7). Q is cover times 0.9 above 6 km, 0.6 above 2 km, otherwise 0.3. Independently W=c(1−|a+1|/7), clear warmth K=WT if T is known. Colour C=100c(0.3(K or 0)+0.7canvas/840). The fixed 840 deg² denominator is 70×12 and includes potentially clear or unknown sky. When K is unknown and no qualifying representatives exist, C is null. Otherwise missing terms contribute zero to this proxy. The event colour score is the highest mean of two adjacent five-minute C samples with both elevations in [−3°,5°].

## Afterglow, overall and confidence

For a<−0.83° with non-null colour, G=c(0.7canvas/840 + 0.3c(1−(|a|−0.83)/8)(T or 0)). For the event use only G with a≥−6°. Its peak is the highest two-adjacent-sample mean. Afterglow A=100c(0.6peak+0.4mean(all civil G)); without a peak return null. Nautical samples appear without a separate residual score. Overall is 0.25D+0.50C+0.25A and requires all three scores. There is no renormalization for missing components.

For each retained model sample, coverage proxy is 0.6×supported disk targets/20 + 0.4×c(Σ angular area/840). Event confidence is min(0.35, mean(coverage proxy)); null if there are no model samples, on a fractional 0–1 scale. It measures modeled sampling support. Because visible cloud area enters the second term, a clear domain can register low confidence. It includes no calibration, lead penalty, ensemble agreement, terrain or optical uncertainty assessment.

## Candidate viewing windows

For each eligible component independently, choose the consecutive pair exactly five minutes apart with the greatest arithmetic mean. Ties keep the earlier pair. Disk uses its own last-15-minute eligibility; colour uses the elevation gate; afterglow uses civil G and reports its pair's score on a 0–1 scale. The timestamps delimit five minutes even though the conceptual research described a sustained ten-minute mean. The algorithm applies no quality threshold. The hourly model constrains temporal skill.

## Comparison with previous research

The Atmospheric Research Master proposed finite-disk ray coverage, independently modeled three-path transmission, opacity sensitivity, multi-event validation, sustained colour and distinct twilight windows. The implementation uses the same broad D/C/A decomposition and overall weights, but uses sparse, heuristic path proxies, fixed heights and adjacent-pair peaks. It cannot determine a physical disk probability or radiative-transfer forecast. The supplied Sunset Laboratory's separate baseline is a local low/mid/high and humidity heuristic with geometric tracing demonstrations. It is included as a prior fixture and is unused by this implementation.
