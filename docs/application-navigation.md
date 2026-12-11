# Application navigation

## Primary navigation controls

The header provides four primary views: **Dashboard**, **Beaches**, **Map** and **Settings**. The icon buttons keep translated accessible names, equal touch targets and keyboard focus. The right-aligned text-scale slider can shorten and wrap on narrow screens.

## Select a beach

- **Beaches** searches partial names and reviewed aliases without requiring accents or matching case. Opening a search result clears the search and opens the beach on Dashboard. Region → area → beach browsing follows coastal order, and favourites can open a saved beach. Recent beaches below Favourites shows the last five distinct beaches opened on this device.
- **Startup beach** lists Last selected beach first, then favourites marked with a solid heart, followed by recent beaches. A beach that is both a favourite and recent appears once, with its heart. A saved startup choice remains available if it drops out of either list.
- Startup preferences choose the opening view and the last or a saved beach. With no valid selection the dashboard can prompt the user to select one.
- Selection resolves one catalogue identity and updates Dashboard through the same display path. Favourites and startup choices use beach IDs, so accepted label or point corrections preserve saved choices.
- **Map** loads the same catalogue as Beaches and starts with all its pins in view. Tap a pin to preview the beach name and area, then choose **Open beach** to go to Dashboard. Panning and previewing leave the current beach and Recent beaches alone. Reopening Map keeps the current viewport for the session. Map tiles come from OpenStreetMap. [Delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md)

## Dashboard and Settings

Dashboard keeps current conditions, warnings, Sky View, Air/Sea readings and forecast charts in one scrollable view. Opening Settings does not change the selected beach. View visibility and focus are independent from weather freshness and lookup ownership.

Settings controls language, units, text scale, startup, Live Sky and dashboard readings. Individual readings and group choices can hide configured panes. Sky conditions and status feedback remain available independently. [Architecture](architecture.md) · [Sky View controls](Praias_de_Portugal_Astronomical_Sky_View.md#settings) · [Weather status](weather-service-contract.md#display-and-verification)
