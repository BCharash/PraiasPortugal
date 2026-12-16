# Praias de Portugal — Unified Astronomical Sky View

## Current Sky View

Sky View combines the existing Sun and Moon display with the five naked-eye planets, a catalogue-based star field, optional constellation figures and the animated Live Sky weather background. Positions follow the selected beach and the resolved Sky View instant, including the development simulator. Astronomy Engine 2.1.19, the sky catalogues and the telescope textures are bundled locally. Offline relaunch of the installed app remains unverified. [Astronomy Engine license](../src/vendor/astronomy-engine-LICENSE.txt)

### Settings

**Live sky — celestial and atmospheric** controls the complete sky panel. Off leaves only the temperature and UV gauges, subject to their existing choices. The controls are grouped as Celestial, Atmospheric and Clouds. Sun, Moon and Planet tooltip settings follow immediately. All saved choices are preserved.

First startup enables Live sky, Sun, Moon, atmospheric background, clouds, planets, stars, rise/set and meridian times. Constellation lines start off. Atmospheric off uses a fixed dark background and removes daylight attenuation from stars and the nighttime restriction on planets. Clouds remain independently selectable. Sun and Moon switches also hide their associated paths, event labels and tooltip targets. [Accepted settings](Praias_de_Portugal_Planetary_Orbital_Cycles.md#11-accepted-settings-and-first-implementation-checkpoint--11-december-2026)

### Live Sky weather renderer

The scene represents weather for the selected beach and consumes the shared application publication. It updates appearance without starting its own provider refresh. Valid stale weather can remain visible until expiry. Unavailable weather clears weather effects. The Sun’s elevation sets the palette while the astronomical renderer positions the bodies. The Dashboard **Sky conditions** disclosure displays coverage, condition, solar elevation and freshness. [Weather source and freshness](weather-service-contract.md)

Composite clouds are the default, with Individual patches available for comparison. Animation defaults to on at speed 0.2 and respects reduced motion. The Opacity controls set separate scene, panel and forecast graph blending. Phone widths use cached moving image layers. Larger layouts use individual SVG patches. [Live Sky controller](../src/js/liveSky.js) · [Drawing implementation](../src/js/skyBackground.js)

The time scrubber previews the sky up to 24 hours ahead. The conditions text and the temperature and UV gauges show the selected Lisbon civil hour’s forecast, with temperature limits and UV scale and peak from that date when available. Moving the slider back to **Now** restores current readings immediately. The preview also returns to live after 30 seconds of inactivity while the celestial popover is closed. Scrubbing uses the accepted forecast snapshot. [Weather display contract](weather-service-contract.md#display-and-verification)

### Dashboard text contrast

Live Sky samples the gradient behind visible dashboard text and accounts for the tint and opacity of any panel underneath it. The centred halo strengthens over brighter backgrounds and fades where the text already has enough contrast. It updates as the sky changes, as you scroll, and when you adjust panel opacity.

The upper **Days shown** label and the **Now** time or date stay white. The lower **Days shown** label and footer attributions switch to dark navy with a light halo when white falls below 4.5:1 contrast and navy reaches at least 4.5:1. They return to white over darker sky. These labels and attributions sit directly over the sky and respond independently of tile opacity. Attribution links remain underlined. [Live Sky controller](../src/js/liveSky.js)

### Projection and horizon

The **250° azimuth window** runs from 55° to 305°, with south at the centre, east on the left and west on the right. The Sun’s daily arc shows its path across the local sky. The display has no separate ecliptic line. Above-horizon planets appear after sunset if they fall inside the azimuth window; with Atmospheric off they can also appear during daylight. The separate planet list below Sky View was removed.

The panel retains its vertical scale and grows upward when an in-frame planet needs extra room. Playback retains the extra height already needed while the planet layer is active. The Moon disc and its arc use the same altitude mapping through moonset. The Sun and Moon retain their below-horizon return tracks. [Renderer](../src/js/celestialFormatter.js) · [Sky View state and height](../src/js/conditions.js)

A 2026–2055 geometric scan supported retaining the window. In the sampled northern mainland case, above-horizon planets beyond the edges while the Sun was down were under 4° altitude. The scan found no cases for Jupiter or Saturn in the sampled latitudes. These were sample results for the tested dates and sites.

### Sun and Moon

The shared popover uses persistent 44 × 44 CSS-pixel HTML controls over the SVG discs. Hover and keyboard focus preview the reading. Click or tap pins or closes it, and Escape or an outside interaction dismisses it. Overlapping targets offer a chooser. Independent Sun and Moon reading selections are stored in Settings. Clearing a body's readings hides its trigger.

| Body | Default readings | Optional readings |
|---|---|---|
| Sun | Constellation, tropical Zodiac sign, altitude, azimuth, remaining daylight, change since yesterday, next solstice or equinox | Total daylight, maximum altitude, declination, distance, orbital distance and apsis |
| Moon | Phase, illumination, altitude, azimuth, next new/full phases and distance | Lunar age, constellation, declination, orbital distance and apsis |

The tropical sign uses equal ecliptic longitude sectors. The constellation uses astronomical boundaries. Daily daylight comparison uses the preceding Lisbon calendar day. The Moon disc and popover share the bundled engine's phase. The phase artwork rotates to the observer's local bright-limb orientation using the selected beach and resolved viewing time, including simulator and scrubber playback. Below the horizon, the schematic return track instead points the illuminated side toward the displayed Sun. Visible-sky rotation resumes at moonrise. [Sun calculations](../src/js/sunDetails.js) · [Moon calculations](../src/js/moonDetails.js)

The Sun and Moon show upper meridian crossing while visible and lower crossing on the return track. Each changes at its own rise or set. A below-horizon pass keeps its lower crossing until the next rise and includes the date when it falls on another civil day. The crossings come from the hour-angle models. Tide work requires separately qualified astronomy and a defined transit pairing. [Current celestial calculations](../src/js/celestialService.js) · [Lunitidal proposal](Tide_Production_Implementation_Plan.md#7-tide-panel-and-lunitidal-display)

### Planets and popovers

Mercury, Venus, Mars, Jupiter and Saturn appear as small coloured circles, slightly larger than star dots. Each has a matching symbol beside it with no background. Apparent magnitude changes the dot size and opacity within a range that keeps faint planets legible. Markers use the shared celestial popover and its overlap chooser. [Planet positions and appearance](../src/js/planetDetails.js) · [Popover](../src/js/celestialPopover.js)

The popover has a shared configurable reading list for position, magnitude, rise/set, diameter/trend and optional distance/constellation, with applicable elongation, opposition, phase, Saturn ring opening, Mercury retrograde and optional solar transit dates. The app searches backward for the rise and forward for the set. Times use the existing **Europe/Lisbon** Sky View clock. Same-day events show the time alone. Events on another calendar day show the time first and then a short date, for example **Rise: 22:31 9 Dec · Set: 11:57**. A dash indicates an unavailable event. [Rise and set lookup](../src/js/planetDetails.js)

### Bright stars and constellation figures

The local HYG v4.1 subset contains **1,637 stars** through magnitude 5.0. Stars use J2000 coordinates, proper motion and B−V colour where available. The layer updates on the selected minute and clips at the horizon and panel edges. Stars are unlabeled, brighten through twilight and disappear during daylight. Sparse, Normal, Dense and Very dense use limiting magnitudes of 2.5, 3.5, 4.5 and 5.0 respectively. The main Live Sky scene omits the original fixed decorative dots. The astronomical layer sits above the animated clouds. [Star data and license](../data/astronomy/README.md) · [Star projection](../src/js/brightStarField.js) · [Weather layering](../src/css/live-sky.css)

The optional layer draws **88 Stellarium Modern figures** using 710 HYG vertices. Strokes are 0.65 CSS pixels wide, faint and unlabeled. The figures share the stars’ projection and twilight timing, with a fade beginning below −3° solar altitude. Segments are subdivided on the sphere and clipped at the horizon and sides of the panel. The separate toggle allows the lines to be shown with stars hidden. [Figure data and license](../data/astronomy/README.md#constellation-figures) · [Constellation projection](../src/js/constellationLines.js)

### Telescope view

Expand **Telescope view** inside a planet popover to see an enlarged textured simulation, oriented north up and east left. Textures load on demand. All five globes render at **1080 × 468 pixels** with interpolated texture sampling and fit the same responsive space in the popover. [Telescope renderer](../src/js/planetTelescope.js) · [Texture credits and license](../assets/astronomy/planets/README.md)

- **Mercury and Venus** show their illuminated fraction and the position of the bright limb relative to the Sun. **Mars** uses the same textured globe and lighting model.
- **Jupiter** has a separate diagram of Io, Europa, Ganymede and Callisto at the selected time. Moon dots are enlarged for legibility. The legend identifies moons hidden behind Jupiter.
- **Saturn** uses the viewing geometry to set the apparent ring opening and orientation. A radial colour and transparency texture shows fine bands and gaps, and Saturn casts a shadow onto the rings.

### Verification and history

Automated checks covered the six existing environment and Sky View checks, night-only planet markers, the azimuth window, adaptive height, and the Moon’s alignment near moonset. Star checks covered twilight, density, movement with simulator time, Sirius’s projection and its alignment with a constellation vertex. Rise and set checks covered midnight and daylight-saving transitions. Telescope checks covered lighting fractions, Saturn’s ring opening, changing Jovian moon positions, lazy loading, and renders using all five bundled maps. The user checked the planet display and moonset behaviour in Live Server. Visual checks of the latest telescope renders and benchmarking on iPhone Safari are still open. [Environment regression harness](../tests/environment-context-contract.html)

| Commit | Change |
|---|---|
| `f160be9` | Nighttime planets, adaptive height and default-on Live Sky |
| `d10bc89` | Catalogue-based stars, twilight and density controls |
| `2d0343f` | Optional constellation lines, magnitude-based planet styling and rise/set details |
| `37eb1ca` | Telescope previews, finer Saturn rings, higher-resolution planet renders and removal of the planet list |

## Proposed improvements

### Time scrubber

The [Live Sky scrubber](#live-sky-weather-renderer) uses the Lisbon clock. Follow-up review covers dragging and keyboard stepping across midnight, date rollover in rise/set labels, touch behaviour on narrow screens, and redraw performance with the telescope open. If the app moves to beach-local time, update the clock, simulator and event formatting together, including Azores and daylight-saving changes.

### Bright-star tooltips

Keep the field unlabeled at rest. Hovering near a bright rendered star could open a small tooltip with its common name or catalogue designation, apparent magnitude, altitude and compass direction. On touch screens, tap the star to identify it. Keep keyboard identification available without adding a tab stop for every star.

Carry the stable HYG ID into the rendered star data and bundle a compact name lookup for the brightest stars. Use the nearest visible plotted position within a small hit radius. Let Sun, Moon and planet controls take precedence where targets overlap. Dismiss the tooltip when the star leaves the view or the pointer moves away. Verify that density changes, twilight and scrubbing keep the tooltip tied to the correct star.

### Other ideas

- Add subtle compass marks to the horizon.
- Trial slower, independently moving phone cloud tiers and gradual palette changes with the cached tile renderer. Measure smoothness on a physical iPhone before adopting a change. [Renderer review](archive/sky-review-evidence.md#sky-rendering-review-and-cross-computer-handoff)
- Label Jupiter’s moons directly when there is room, distinguish foreground transits, and add an optional zoom for Saturn’s rings.
- Consider a compact **Tonight’s Sky** forecast summary with astronomical viewing windows and separate cloud information.
