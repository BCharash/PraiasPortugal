# Bright-star catalogue

Praias de Portugal's bright-star subset is adapted from David Nash's [HYG Database v4.1](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv). The generated catalogue is licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/), the same license as the source. [Upstream license](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/LICENSE)

The subset keeps stars through visual magnitude 5.0 with valid positions and omits the Sun. It keeps J2000 coordinates, visual magnitude, B−V when available, and proper motion in milliarcseconds per year. Rows are sorted by visual magnitude and then HYG ID. The Sky View applies a display cutoff to the subset.

To regenerate from the pinned CSV, run `./data/astronomy/build-bright-stars.ps1 -Catalogue path/to/hygdata_v41.csv`.

The subset also includes HYG proper names and constellation abbreviations where available through visual magnitude 1.5 for the Sky View tooltips.

## Constellation figures

The line figures are adapted from the Stellarium team's [Modern sky culture](https://github.com/Stellarium/stellarium/blob/88d8b259bf1593b5bfcd4a471db860401559ba1b/skycultures/modern/index.json). The generated line and vertex data are licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). [Upstream data license](https://github.com/Stellarium/stellarium/blob/88d8b259bf1593b5bfcd4a471db860401559ba1b/skycultures/modern/description.md#license)

The asset keeps only the line figures, resolves their Hipparcos endpoints to HYG v4.1 coordinates and proper motions, and replaces the Hipparcos IDs with vertex indices. The 710 vertices include fainter stars required by the figures.

Figure metadata includes the IAU abbreviation, names and the number of lines belonging to each figure for selection in the Sky View.

To regenerate, run `./data/astronomy/build-constellation-lines.ps1 -Catalogue path/to/hygdata_v41.csv -SkyCulture path/to/index.json` with the two pinned sources above.
