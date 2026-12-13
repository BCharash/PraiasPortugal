# Application architecture

PraiasPortugal is a static, framework-free browser app for visitors to the Portuguese coast. It brings observations and forecasts together around a selected beach, with compact readings for phones and the same navigation on wider screens. Data acquisition, domain interpretation and presentation have separate owners. [Design journal](design-journal.md#decision-index)

## Domain data and state

- A **region** groups browse **areas**. An area is an app-defined geographic grouping of beaches. It does not imply a shared tide source or an administrative boundary.
- Each selectable beach or verified named section has a permanent registry ID. The generated catalogue links it to an area and representative point. Annual designation codes, monitoring sites, entrances, attribute facts and tide assignments have different roles and can change independently. [Identity policy](Mainland_Beach_Identity_Policy.md) · [Data contract](Mainland_Beach_Catalogue_Data_Contract.md)
- `data.js` loads the generated catalogue and resolves legacy IDs. Startup choice, last selected beach, favourites, language, units, text scale, dashboard readings and sky options are persisted by the app. A successful legacy-ID migration preserves the user's selection and favourites. [Catalogue work](Mainland_Catalogue_Expansion_and_Attributes.md)
- Request generations, accepted snapshots and refresh backoff live with the data owner. Popover state, chart cursor, simulator time and the active view are transient. Valid measurements stay numeric in normalized units. Formatting applies units and locale at the UI boundary.

The language selector in `index.html` lists language names as they appear in their own languages. `app.js` saves the selected language, updates the document language, and reapplies translated text and accessible names. The six added languages use `interfaceTranslations.js`, with English as the fallback for missing keys. Show more and Show fewer control the selector’s temporary display state. A saved Dutch or Polish selection stays visible in the compact list. [Language settings](application-navigation.md#language)

## Selection and data flow

1. A beach selection resolves a registry record and starts a display generation.
2. The data manager and request owners acquire and accept provider results for that identity and its coordinates. Services normalize the provider payload and preserve source metadata.
3. Display applies a result only when the generation and selected location still match. Dashboard consumers render the accepted weather/marine data, model-derived quantities and unavailable states.
4. Saved presentation changes rerender available data. Manual refresh and the visible lifecycle scheduler own network refresh.

The weather contract defines identity matching, cancellation, deadlines, retry, staleness and expiry. Marine sea-level data drives the default mainland tide estimate. The national preview allows labelled offshore reference forecasts for 538 identities and aborts or discards superseded marine requests. Station information, offshore model sea level and verified local tide predictions have separate applicability rules in the next preview phase. Air quality, warnings and lightning keep their own acquisition and presentation boundaries. [Weather contract](weather-service-contract.md) · [Sources](data-sources.md) · [Preview capability table](Praias_v098_Implementation_Plan.md#water-data-and-applicability)

## Dashboard and Sky View

Dashboard groups independent readings and synchronized forecast charts. A collapsed or hidden panel does not become an acquisition owner. Preference changes do not request new environmental data merely to reformat readings. Units for tide height, wave height, speed and pressure are presentation choices for distinct quantities.

`dashboardPreferences.js` applies saved Air and Sea primary selections and secondary placements. It groups related expanded readings and treats open disclosures as transient UI state. Navigation clears open disclosures in Settings. The page declares both the standard and Apple mobile web app capability tags alongside the manifest. [Dashboard reading controls](application-navigation.md#dashboard-readings)

Sky View builds an environment context from the selected beach and a Lisbon civil clock. Provider-grid coordinates and cached weather times remain metadata. Astronomy advances locally and does not request weather. The illustrative weather renderer subscribes to accepted state and draws clouds independently of astronomical geometry. Planet, star and telescope layers use bundled data and the resolved viewing instant. [Clock contract](environment-context.md) · [Sky View](Praias_de_Portugal_Astronomical_Sky_View.md)

## Module boundaries

| Area | Responsibility |
|---|---|
| Application and navigation | `app.js` coordinates initialization, persisted preferences and view changes. `browse.js` handles cascaded browse selection, `display.js` guards display results and `dashboard.js` coordinates widgets. |
| Services and ownership | Services speak provider protocols and normalize results. The weather request owner and scheduler handle acquisition lifetime. Shared formatters consume normalized fields. |
| Astronomy and weather visuals | `celestialService.js` computes coordinates and passages. Formatters and popovers draw and present them. `liveSky.js` owns the weather-renderer subscription, and `skyBackground.js` draws it. |
| Maintenance and diagnostics | Catalogue generation, harmonic tide experiments and fixture previews live under `labs/`. The runtime loads reviewed data artifacts, never the maintenance scripts. |

Use the [file map](file-map.md) to find implementation entry points and [development rules](development-rules.md) for change boundaries. [Navigation](application-navigation.md) describes the current user flow. [Roadmap](architecture-roadmap.md) records work still under review.
