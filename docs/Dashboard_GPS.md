Dashboard GPS
=============

The GPS button requests one fresh location fix. GPS coordinates are temporary;
opening Beaches cancels pending work and restores the active selected beach.
Weather, air quality, lightning, charts, astronomy and Live Sky share the GPS
origin. GPS forecasts use the browser's local time zone.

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

Nominatim reverse geocoding independently supplies the city, town or village in
Portuguese. Successful results are cached for the session; requests are spaced
at least 1.1 seconds apart. Coordinates remain the silent fallback. Only this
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
failure, independent name resolution and stale fixes.
tests/catalogue-app-check.js checks marine request and panel suppression plus
existing catalogue behavior. Device permission and visual layout need browser
verification.
