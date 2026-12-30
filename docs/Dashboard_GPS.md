Dashboard GPS
=============

The GPS button requests one fresh location fix. The last dashboard origin (beach
or GPS coordinates, capture time, resolved place name and time zone) is saved in
browser localStorage. Startup location offers Last dashboard location, Last
selected beach, and the existing specific beach choices. Last dashboard location
is the default; existing `startupBeach: "last"` preferences now include GPS.
Restoring GPS uses saved coordinates without requesting device permission or a
fresh fix. Weather is requested normally and marine eligibility is recalculated
from the local coastline file; forecast data and eligibility are not persisted.

Opening Beaches cancels pending GPS work and restores the active selected beach,
including when that beach is already selected. That restored beach becomes the
saved dashboard origin. Startup page Beaches preserves this same behaviour.
An explicit startup beach or Last selected beach takes precedence over saved GPS.
Invalid/unreadable origin data falls back to the existing selected-beach path.
Storage failures leave dashboard operation available for the current session.
The isolated national preview has its own dashboard-origin storage key.

Weather, air quality, lightning, charts, astronomy, sunset prediction and Live
Sky share the accepted dashboard origin. GPS forecasts use the browser's local
time zone. The dashboard retains the accepted coordinates when another fix
falls within 100 m. That fix does not start weather, geocoding or forecast
work. The GPS button accepts a sufficiently different fix as a new observer.
If a new fix fails, the status explicitly identifies any last accepted GPS
position that remains on screen. Acquisition is a one-shot action.

### iPhone 12 Pro Max release check

1. In Safari or the installed PWA, deny the first GPS request. Confirm the dashboard shows the permission feedback and keeps the selected location. Allow location access, retry, and confirm the dashboard and Sun popover reflect the accepted GPS location.
2. Tap GPS again nearby. Confirm the dashboard retains its location for a small adjustment. Repeat after moving far enough for a new fix and check that the location and Sun information update together.
3. Open the Sun popover, then switch to a favourite beach and back to GPS. The previous popover should dismiss. Reopen it and check the new location and astronomical information, including scrolling at the narrow viewport.
4. With a lightning snapshot or the existing developer sample, open the lightning map. Background the app, resume, and change between beach and GPS. Confirm the map centres on the displayed location and nearest-event distance and bearing update. A missing or stale feed should show its status.

The celestial context retains the observer identity, coordinates and time zone
alongside the provider weather data. Provider grid coordinates stay separate.
Changing observer dismisses the previous celestial popover. In-flight sunset
work is checked against the active observer before display and prospective
storage. Lightning keeps the shared regional snapshot and recalculates
distance, bearing, nearest event and radius filtering for the active observer.

Coastline lookup
---------------

Coast distance is calculated locally from data/portugal-coastline.json (21 KB),
with no external coastline requests. The file contains 928 vertices in separate
lines for mainland Portugal, Madeira (including Porto Santo and the southern
islands), and the Azores. Regions include a border margin; nearby Spanish shore
segments are retained so the international border cannot create an artificial
coastline or an incorrect distance near the Minho and Guadiana mouths.

The source is Natural Earth's public-domain 1:10 million coastline GeoJSON:
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_coastline.geojson
License: https://www.naturalearthdata.com/about/terms-of-use/

This is generalized map geometry, not a 10-metre survey. Estuary shorelines that
are present in the source count, including the Tagus. Small inlets and islands
may be generalized or omitted; classifications close to the cutoff are approximate.
The algorithm measures great-circle distance to each segment, including its
interior, rather than only to sample points. Separate lines remain disconnected;
no bounding-box edges or country borders become coastline.

The threshold is 5 km, inclusive. A match enables marine requests, panels and
charts. Outside the dataset's
three regional coverage boxes, or if the local file cannot load, marine data
remains hidden silently. A failed file load can be retried by pressing GPS again.
The coastline file is fetched once per session on first use and cached in memory.

Run getDashboardCoastCheck() in the browser console to inspect status, distanceKm,
region and radiusKm. Status is checking, coast-within-radius,
no-coast-within-radius, outside-coverage, or lookup-failed. No explanatory messages
are added to the page. These diagnostics are cleared when the beach is restored.

Regenerate the file with:
node labs/build-portugal-coastline.cjs <downloaded-ne_10m_coastline.geojson>

The generated file records the source SHA-256. The builder retains original
vertices and splits lines when they leave a regional box, without joining gaps.

Place names
-----------

Nominatim reverse geocoding independently supplies the most local available area
in Portuguese: neighbourhood, quarter, suburb, city district, hamlet, village,
town, city, municipality, county, state or country, in that order. Only the name
is displayed; the city is not appended and no location explanation is added.
The requested detail remains zoom 14. Local naming depends on mapped coverage;
coordinates remain the silent fallback. The resolved name is saved with the
last GPS origin, avoiding another lookup when that origin is restored.
Other successful results are cached for the session; requests are spaced
at least 1.1 seconds apart. Only this
lookup sends coordinates to nominatim.openstreetmap.org; coastline calculations
stay in the browser. Source credits appear in the footer. GPS permission requires
HTTPS or localhost.

Validation
----------

tests/portugal-coastline-check.cjs verifies distance to segment interiors and
endpoints, regional coverage, representative mainland and island locations,
invalid coordinates and file caching. Central Lisboa measures about 1.56 km from
the mapped Tagus shoreline, Cascais 0.92 km, and Evora 62.68 km.
tests/dashboard-location-check.cjs covers GPS state, permission denial, silent
failure, independent name resolution, local name precedence, persisted origin
validation, blocked storage and stale fixes.
tests/dashboard-location-browser.cjs exercises reloads, startup preferences,
local names and opening Beaches without reselecting the already selected beach
in Chromium using mocked providers. It also checks the filter contradiction
warning/reset on a narrow viewport and translations in all eight languages.
tests/catalogue-app-check.js checks marine request and panel suppression plus
existing catalogue behavior. Device permission and visual layout need browser
verification.
