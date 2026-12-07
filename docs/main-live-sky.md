# Main-app live sky — 12 November 2026

The 6 December main app uses the accepted ECMWF cloud and weather-code group for the illustrative sky when available, with Best Match fallback. The Sun and Moon popovers belong to the celestial renderer and follow its resolved time, including in the simulator. [Weather service contract](weather-service-contract.md#current-cloud-source-change--6-december-2026) · [Celestial popovers](Praias_de_Portugal_Celestial_Popovers_Handoff.md)

The user authorized moving the sky work into the main development app and merging
`preview/sky-background` into local `main`. This supersedes earlier lab-only and
no-main-activation instructions. The sky remains an opt-in preference, not a forced
background. No remote push or deployment is part of this integration.

Implementation commit: `a1f9dbd`.
Starting checkpoint: `d55a8ac`. Local `main` was still at `476d190`; it is an ancestor
of the preview branch. The merge retains the entire branch history, including
6A–6F and the four clock/sunrise/sunset fixes from 6E (`1d52a93`).

## Use

Open `index.html` with Live Server (the normal root URL). On Dashboard, check
**Live sky**. Select a beach if none is selected. Uncheck to immediately restore
the original background and opaque panels. The preference is saved locally.

In Settings → Live sky:

- Animate clouds: on/off. System Reduce Motion remains authoritative.
- Animation speed: 0–2 (default 0.2; 0 freezes movement, 1 is the earlier full speed, 2 doubles it), independently of five-second weather transitions.
- Panel opacity: 0–100%, default 45%, with text shadows to retain readability.
- Cloud style: revised Composite or previous Individual patches.

Dashboard also has a collapsible Sky conditions readout for total cloud,
independent low/mid/high cover, weather condition, solar elevation and freshness.
Controls/readout support English and Portuguese. Sky defaults off, animation on,
speed 0.2 and Composite style. Invalid stored new settings fall back to safe values.

The sky persists across Dashboard, Beaches and Settings. It represents the selected
beach, uses the existing manager snapshot and solar-minute publication, and never
starts a weather request or timer of its own. Matching stale data stays usable
until hard expiry; missing/expired weather clears cloud and precipitation effects.
No beach means the ordinary fallback, with no invented location/weather.

## Implementation

- `src/js/liveSky.js`: main-app subscription/controller. Creates one renderer on
  enable; disables/removes sky, credits and subscription on disable. It consumes
  app-published location, shared clock and manager-approved weather only.
- `src/js/app.js`: saved options, normalized preferences, controls, translations,
  readout and initialization/lifecycle wiring. Navigation and settings remain
  free of extra environmental acquisition.
- `index.html`: Dashboard checkbox/readout and Settings section; loads shared sky
  assets plus the main controller/styles.
- `src/css/live-sky.css`: readable surfaces scoped to `data-live-sky="enabled"`,
  plus control/readout layout. Turning the sky off removes the scoped styling.
- `src/js/skyBackground.js`: animation speed uses CSS-animation playback rate,
  preserving weather transitions and independent phases. More per-cloud shape,
  proportion and travel variation remains within low/mid/high families. Root and
  individual motion remain independent; no additional weather or animation timer.
- `labs/preview-frame.js`: strips main-app sky controller/assets/controls from its
  copied document before installing preview-owned assets. Fixture/live previews
  remain available without starting a second main-app sky in the same frame.

## Clock fixes explicitly retained

1. Current Lisbon display time is separate from immutable weather model/fetch time.
2. Provider sunrise/sunset dates themselves must match the displayed Lisbon date;
   the existing solar model supplies the next day's horizon after midnight.
3. Sunrise/sunset labels and the sun graphic use the same resolved celestial state.
4. Civil-date arithmetic is independent of the browser timezone/DST; current
   instants carry Lisbon's exact offset through the repeated autumn hour.

`celestialService.js`, `celestialFormatter.js`, `environmentContext.js`,
`weatherTime.js` and `conditions.js` were not changed by this main integration.
The full branch history is retained rather than cherry-picking only artwork.

## Focused verification

Per the user's credit/testing preference, no broad visual lab suite was run.
One temporary Chrome script (`/private/tmp/main-sky-check.py`) used fixed provider
responses and a temporary profile. All actual provider requests were blocked.

Passed: default-off startup; enable/disable; speed/playback-rate updates; opacity
and style options; pause and system reduced motion; navigation without remount;
English/Portuguese controls; preference persistence on reload; repeated toggles
with one/no root and subscription; expiry clearing effects; zero additional weather
or marine calls from controls/navigation. The existing environment contract also
passed in Lisbon, Los Angeles and Tokyo, comparing clock/DST/midnight behaviour,
horizon labels/path values and SVG output. Narrow Dashboard/Settings stills were
inspected. The broad lab harness's default-off assertion was updated for the
intentional fact that the normal entry now loads shared renderer assets.

No actual provider-availability claim or physical iPhone/Safari acceptance is made.
Existing inherited narrow navigation overflow and variable cloud realism remain
review items. User testing in the development main app is the next step.

## Reversal and continuation

Uncheck Live sky for the immediate visual fallback. The integration has its own
local implementation commit on top of the retained branch checkpoints. Do not use
a broad reset that drops the earlier data/clock fixes. Further cloud refinement
can now happen in the main development checkout, as explicitly authorized, with
focused verification and user visual review. No automatic push/deploy is implied.

## Pending user review (uncommitted)

Live sky Settings now sits immediately below Units. Speed range is now 0–1 with plain numeric labels,
with 0.2 as the default; 0 freezes movement and 1 restores the earlier full speed.
All cloud types and sheet openings drift rightward, without the former reverse/
alternating tier motion or vertical wandering. Clouds recycle beyond the view.
Per-cloud speed/shape variation remains. Clock fixes are unchanged. No browser
or lab suite was run for this follow-up; the user will test before any commit.

## Phone composition/smoothness candidate (uncommitted)

Narrow screens and touch layouts up to 1100px now use aspect-preserving cloud
image tiles sized from viewport width, repeated vertically. This replaces the
portrait crop of the wide scene, giving smaller clouds and more visible cloud
shapes. Each tile is a cached snapshot of the same tier's selected shapes, masks,
colour and coverage; it rebuilds on changed inputs or width, not each frame or
Safari address-bar height change.

On this path, three HTML image layers move rightward using 3D transforms instead
of individually animating SVG shapes inside blur filters/masks. This trades
individual per-cloud drift on phones for lighter layer compositing; Mac's
individual-cloud renderer remains unchanged. Speed, pause, Reduce Motion and
freshness clearing still use existing controls/state. No weather requests were
added. Actual iPhone smoothness and composition are pending user testing; no lab
or browser suite was run. Clock/celestial files remain untouched. No commit yet.


## Presentation refinements — 7 December 2026

Language is now the first Settings section. Live sky has its checkbox at the
right of its heading; Animate clouds has a checkbox on the same row as its label.
The static Reduce Motion notice was removed without introducing a runtime status
check; system motion preferences continue to apply through the existing behavior.
The animation-speed slider, stored-setting validation and embedded renderer now
accept 0–2, retaining the 0.2 default and independent weather transitions.

Daylight and visibility share midpoint-sized typography, including weight and
line height. Cloud and solar details share row tracks where supported, with
content-start alignment as the fallback. The dark-text contrast cutoff changed
from 4.5 to 5.0, preferring shadowed light text sooner on intermediate backgrounds.

Dashboard verification covers compact checkbox rows, section order, removed
notice, actual animation playback at speed 2 on desktop and phone layouts,
matching reading typography, aligned detail rows and the contrast transition.
Physical iPhone acceptance remains pending.

The cloud source credit now sits immediately beneath High cloud, independently
of the longer solar column. Panel opacity also controls Cloud cover, Air/Sea
cards and forecast cards; their outer wrappers are transparent to avoid stacked
opacity. Dashboard checks verify the credit gap and panel alpha at 0%, 45% and
100%, alongside the existing mobile layouts.


Forecast graphs now have a separate Graph opacity slider (0–100%, default 85%)
in Live sky Settings, persisted independently of Panel opacity. Other dashboard
panels retain their existing opacity setting. Graph weather symbols increased
from 20 to 24 SVG pixels, with their baseline adjusted to preserve top padding
and separation from wind arrows. The dashboard check covers opacity independence,
persistence and icon bounds, with a 375px graph screenshot for review.


Both opacity sliders now live in Settings → Opacity, immediately below Language
and above Units. Their saved values, ranges and behavior are unchanged; Live sky
retains its enable, animation, speed and cloud-style controls.

On 7 December the app-wide gradient moved to a fixed viewport layer behind the
page content. It shares the live palette with Sky View. The user confirmed that
the app-wide sunset colours now appear on iPhone. The phone check covers this
background change. [7 December verification](Changes_2026-12-07.md)
