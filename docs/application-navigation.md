# Application navigation

## Primary navigation controls

The header provides three primary views: **Dashboard**, **Beaches** and **Settings**. The icon buttons keep translated accessible names, equal touch targets and keyboard focus. The right-aligned text-scale slider can shorten and wrap on narrow screens.

## Select a beach

- **Beaches** searches partial names and reviewed aliases without requiring accents or matching case. Selecting a search result clears the search. Search, geographic browsing, favourites, recents and the finder map all update the selected beach in place. The Dashboard tab shows conditions for that selection. Recent beaches below Favourites shows the last six distinct beaches selected on this device. Remove an entry with **×**, or empty the list with **Clear all**.
- **Startup location** lists Last dashboard location first, then Last selected beach, favourites marked with a solid heart, and recent beaches. A beach that is both a favourite and recent appears once, with its heart. A saved startup choice remains available if it drops out of either list.
- Startup preferences choose the opening view and either the last dashboard origin (beach or saved GPS coordinates), the last selected beach, or a specific beach. Saved GPS restores without requesting a new fix and displays the most local available area name. Opening Beaches cancels GPS and restores the already selected beach without requiring a selection change. With no valid saved origin or beach, the app opens Beaches. [Dashboard location behaviour](Dashboard_GPS.md)
- Selection resolves one catalogue identity and updates Dashboard through the same display path. Favourites and startup choices use beach IDs, so accepted label or point corrections preserve saved choices.
- **Find on map** sits below the Region, Area and Beach controls. Tap a pin to preview the beach name and area, then choose **Select beach** to update those controls and the selected beach details. Panning and previewing leave the selection and Recent beaches alone. Reopening the finder keeps the viewport for the session. The future top-level Atmora map will show beach pins only when **Show beaches** is enabled. [Delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md)
- **Nearby** ranks results by driving time or distance from your location, a point on the map, or the selected beach. The app screens candidates by straight-line distance on the device and sends the starting point and candidate coordinates to the routing service when you run a search. The starting point and route results stay in memory for the session. Choosing a result stays in Beaches and updates the geographic selectors.
- **Search by beach name** searches the full catalogue. Favorites and Recent beaches sit directly below it.
- **Attribute filters** applies facilities and access, published bathing season and supervision, water type and annual quality, Blue Flag, food and drink, surf schools, and naturism to Nearby and map pins. Each condition has Include, Indifferent and Exclude radio choices. The bathing-season filter checks for published dates, which are shown in the beach summary. Missing evidence remains unknown: permissive mode admits uncertain matches and confirmed-only mode rejects them. Unknowns in an independently satisfied OR clause do not make a match uncertain. The catalogue count distinguishes confirmed and uncertain results before applying the Nearby radius.
- A filter appears when at least one catalogue beach has a confirmed positive record. Saved profiles skip any hidden filters when applied.
- **Browse for beaches** groups the Region, Area and Beach selectors, Nearby and Find on map.
- Included annual water-quality ratings, food types, food locations and naturism types each form an automatic OR group. Independent requirements and active groups combine with AND; every exclusion remains an independent veto. Contradictory choices show a warning and no matches without clearing selections. [Final filter rules and evidence limits](Beach_Filter_and_Dashboard_Location_Implementation.md)
- To create a profile, set the attribute choices and enter a **Name** under **Save Profile**, then choose **Save**. Select a saved profile under **Search profile** and choose **Apply**. **Update** appears when the active profile’s choices change. Applying a profile keeps the current beach, name search, Nearby starting point, and radius.
- The selected beach summary shows recorded attributes, including explicit negatives and known section or season details. A check badge marks verified entries. Unverified mapped food venues and surf-school locations appear in the same rows with their source and distance from the beach pin. These listings do not count as confirmed filter evidence. Rows without evidence are hidden.

## National catalogue preview

Open the root `index.html` through Live Server and append `?catalogue=national`. Use **Browse area** to choose All Portugal, Mainland coastal and estuaries, Mainland inland, Azores, or Madeira. It scopes geographic browsing, finder pins, Nearby results and attribute-match counts. Attribute filters stay separate. Name search, favourites and recents cover all preview identities. Water-environment evidence is descriptive and available under beach details.

In **All Portugal**, the Region picker shows four labelled groups in order: mainland coastal and estuaries, mainland inland, Azores, and Madeira. A region name shared by the two mainland groups opens the areas for the chosen group.

Parent and section links appear in the selected beach summary. Preview storage uses existing production saved values as a fallback and saves subsequent changes to separate preview keys. Supported filters read v0.98 resolved evidence. The preview hides the Sea panel and marine refresh message where marine coverage is unavailable. Offshore forecasts remain visible at eligible sites. The **Bathing water quality** panel shows the latest available grade, its year and a strip of historic results. Tap a year for its classification and qualifiers. Expand for annual histories and open the nested source disclosure for monitored-water identifiers and reports. In **Beach Attributes**, use the shared straight-line distance selector for **Food & Drink** and **Surf Schools**. Counts refer to mapped records, while independently documented services have their own list. An empty mapped result means no mapped establishments were found within the selected distance. The selector leaves beach discovery filters alone. Detailed attribute evidence and sources have their own disclosure. The national count shows physical places and reports parent-only matches separately. [Preview checkpoint and device checklist](Praias_v098_Implementation_Plan.md#breakpoint-3-results)

## Dashboard and Settings

Dashboard keeps current conditions, warnings, Sky View, Air/Sea readings and forecast charts in one scrollable view. Opening Settings does not change the selected beach. View visibility and focus are independent from weather freshness and lookup ownership.

Settings controls language, units, text scale, startup, dashboard readings and Live Sky. Leaving Settings closes its open sections. The next visit starts with the sections collapsed and the saved choices applied. Sky conditions and status feedback remain available independently. [Architecture](architecture.md) · [Sky View controls](Praias_de_Portugal_Astronomical_Sky_View.md#settings) · [Weather status](weather-service-contract.md#display-and-verification)

### Language

The language selector starts with **Português** and **English**, followed by **Deutsch**, **Español**, **Français** and **Italiano**. Choose **Show more languages…** for **Nederlands** and **Polski**. **Show fewer languages…** collapses the list and keeps the selected language visible. Changing language updates the interface immediately and saves the choice on this device.

The Air card uses a short translated humidity label, such as **Humidity**, **Humidade** or **Humedad**. Dashboard readings and screen readers use the full local term for relative humidity. Beach names keep their catalogue spelling, and official IPMA warning descriptions stay in the published Portuguese. Some detailed astronomy popover text uses English or Portuguese. [Sky View](Praias_de_Portugal_Astronomical_Sky_View.md#settings)

### Dashboard readings

Open **Settings → Dashboard readings**, between **Units** and **Live Sky**. Each Air and Sea card has a **Primary reading** selector. Set each secondary reading to **Always visible**, **On expand**, or **Hidden**. **Reset to default** restores that card’s default choices. The **All** checkbox controls visibility for the whole group. Hiding every reading removes the card. Other dashboard groups use reading checkboxes.

Primary readings use the same font and weight. A card with no visible secondary values uses the larger primary size, even if an inline pressure arrow or tide curve is visible. Values and units stay together with a space between them. Units and AQI categories use smaller, lighter text, with extra room for the category to stay on one line on narrow cards. The temperature range shows one unit, and gusts share the wind speed unit when the wind speed is visible alongside them.

Expanded readings that describe the primary reading appear directly underneath it. For example, Surf period and direction appear together beneath Surf height when both are set to **On expand**. Swell and wind waves have their own groups, separated by dividers. Hidden groups leave no empty dividers. The pressure arrow and tide curve sit beside the corresponding primary value when set to **Always visible** and wrap when needed. The tide curve shows rising, falling or steady water. Its dot marks the current time between the previous and next estimated turning points when both are available.

With Live Sky on, dashboard text uses a halo that responds to the sky behind it. The lower **Days shown** label and footer attributions can turn dark navy over bright sky. The upper **Days shown** label stays white. [Dashboard text contrast](Praias_de_Portugal_Astronomical_Sky_View.md#dashboard-text-contrast)
