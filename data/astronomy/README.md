# Bright-star catalogue

Praias de Portugal's bright-star subset is adapted from David Nash's [HYG Database v4.1](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv). The generated catalogue is licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/), the same license as the source. [Upstream license](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/LICENSE)

The subset keeps stars through visual magnitude 5.0 with valid positions and omits the Sun. It keeps J2000 coordinates, visual magnitude, B−V when available, and proper motion in milliarcseconds per year. Rows are sorted by visual magnitude and then HYG ID. The Sky View applies a display cutoff to the subset.

To regenerate from the pinned CSV, run `./data/astronomy/build-bright-stars.ps1 -Catalogue path/to/hygdata_v41.csv`.
