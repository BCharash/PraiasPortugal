# Design journal

This journal records the reasoning behind the app’s design decisions. Entries are chronological, with a subject index here for current work. Use the [documentation index](README.md) for operating instructions and the [archive](archive/README.md) for dated evidence.

## Decision index

| Subject | Decision record |
|---|---|
| Product and geographic model | [Areas](#dj006--beach-complex-renamed-area) · [Catalogue identity and release workflow](#dj0016--one-beach-identity-across-catalogue-and-discovery) |
| App architecture and accessibility | [Dashboard](#dj003--dashboard-becomes-the-primary-user-interface) · [Display principles](#dj005--dashboard-accessibility-and-visual-hierarchy) · [Request ownership and freshness](#dj0017--provider-data-and-display-have-separate-owners) |
| Sky View | [Coordinate model](#dj0012--celestial-positioning-and-astronomical-coordinate-system) · [Current astronomy and rendering](#dj0018--one-astronomical-clock-and-separate-weather-visuals) · [Telescope previews](#dj0019--planet-popovers-and-telescope-previews) |
| Tides | [Tidal qualification](#dj0020--qualify-tide-timing-height-and-transfer-separately) |
| Finder and map | [Shared discovery](#dj0021--one-finder-selection-map-and-filter-model) |
| Observations, lightning and radar | [Observation boundaries](#dj0022--distinguish-observations-forecasts-and-illustrative-weather) |
| Further Sky View interaction | [Time scrubber and star identification](#dj0023--explore-the-sky-without-permanent-labels) |

# DJ001 — Beach Complexes are Geographic Abstractions

**Date:** 2026-07-29

## Decision

Introduce the concept of a **Beach Complex** as a first-class domain object.

A Beach Complex is a continuous stretch of coastline that can ordinarily be traversed on foot without crossing a significant natural or human-made barrier.

Beach Complexes are a conceptual abstraction defined by **Praias de Portugal**. They are not official Portuguese administrative entities.

A Beach Complex contains one or more named Beaches.

Examples:

- Praia de Santa Rita
  - Praia de Santa Rita Norte
  - Praia de Santa Rita Sul

- Santa Cruz
  - Praia da Física
  - Praia do Centro
  - Praia Formosa

## Motivation

During development it became clear that Portugal officially recognises individual beaches, but does not generally define larger groupings that correspond to how visitors experience continuous stretches of coastline.

A visitor walking along the shoreline often moves seamlessly between multiple named beaches without recognising any meaningful transition. These continuous stretches of coastline share common environmental characteristics while individual beaches retain their own facilities and services.

Environmental information is naturally associated with the Beach Complex, including:

- Weather
- Marine forecast
- Tide predictions
- Sea temperature
- General coastal conditions

Individual Beaches remain the operational units responsible for visitor services, including:

- Lifeguards
- Swimming areas
- Restaurants
- Snack bars
- Parking
- Accessibility
- Toilets
- Beach support infrastructure

This distinction reflects both the physical geography of the coastline and how visitors experience beaches.

## Consequences

The domain model now distinguishes between two different concepts:

- **Beach Complex** — a geographic abstraction representing a continuous coastline.
- **Beach** — an individual named public beach within that coastline.

To support this separation, the application stores the concepts independently.

Beach Complexes and Beaches are stored as separate entity sets linked by explicit relationships. The current implementation represents these using separate data files, but the separation is an architectural property rather than an implementation detail.

This architecture separates relationships from entities, reduces duplication, and allows Beaches to evolve independently of Beach Complexes.

Future information such as facilities, accessibility, water quality, photographs, webcams, and points of interest will belong to individual Beaches, while environmental information will belong to Beach Complexes.

## Alternatives Considered

### Flat list of Beaches

A single list of Beaches without Beach Complexes was considered.

This was rejected because environmental information such as weather, tides, and marine forecasts would need to be duplicated across neighbouring beaches that share identical conditions.

### Nested Beaches inside Beach Complexes

Embedding complete Beach objects inside Beach Complexes was considered.

This was rejected because Beaches are independent real-world entities. Storing them independently avoids duplication, allows them to be referenced by multiple datasets, and cleanly separates entities from relationships.

## Status

Accepted


# DJ002 — Domain Entities are Normalized

**Date:** 2026-07-29

## Decision

Represent each domain concept as an independent entity with its own identity.

Beach Complexes and Beaches are stored independently and connected through explicit relationships rather than by embedding one inside the other.

## Motivation

Beach Complexes and Beaches represent fundamentally different concepts.

A Beach Complex describes a continuous geographic feature of the coastline, while a Beach represents an individual named public beach with its own facilities, services, and operational characteristics.

Treating these as independent entities avoids duplication, preserves the identity of each concept, and allows them to evolve independently as the application grows.

The architecture also follows the principle that entities should be modeled independently from the relationships that connect them.

## Consequences

Each Beach has a unique identity independent of its Beach Complex.

Relationships between Beach Complexes and Beaches are represented explicitly rather than by nesting complete Beach objects.

This allows future datasets—such as photographs, accessibility information, Blue Flag status, webcams, historical information, environmental monitoring, and user-generated content—to reference Beaches directly without duplicating data.

The storage mechanism may change over time, but the normalized domain model remains unchanged.

## Alternatives Considered

### Nested Beach objects

Embedding complete Beach objects inside Beach Complexes was considered.

This approach was rejected because it couples the lifecycle of Beaches to their parent Beach Complex, increases duplication, and makes future relationships with other datasets more difficult.

## Status

Accepted

# DJ003 — Dashboard Becomes the Primary User Interface

**Date:** 2026-07-30

## Decision

The Dashboard becomes the primary entry point to the application.

Rather than navigating through lists of beaches before viewing information, users should normally arrive immediately at a dashboard showing the current conditions for a beach.

The dashboard is designed to answer the question:

> "Should I go to this beach today?"

Navigation, search, and exploration become secondary activities.

## Motivation

Most users repeatedly visit the same beach or a small number of nearby beaches.

Opening directly to a useful dashboard minimizes interaction and allows the application to communicate meaningful information within a few seconds.

The application should optimize for immediate access to useful information rather than requiring navigation before displaying data.

Startup behaviour will eventually become configurable through user preferences.

Possible startup modes include:

- Last visited beach
- Home beach
- Beach selector
- Current location

## Dashboard Architecture

The Dashboard is composed of independent widgets.

Examples include:

- Beach Summary
- Alerts
- Weather
- Forecast
- Charts

Each widget has a single responsibility.

Widgets do not communicate directly with one another. They receive updates from the application through well-defined interfaces.

For example:



displayBeach()
    ├── updateDashboardBeachName()
    ├── updateWeatherWidget()
    ├── updateForecastWidget()
    ├── updateChartsWidget()
    └── updateAlertWidget()


This minimizes coupling between modules and allows widgets to evolve independently.

## Widget Design

The dashboard is composed of reusable widgets rather than a single monolithic page.

Metric displays such as:

- Air Temperature
- Sea Temperature
- Wind
- Surf Swell
- Tide
- UV Index

share a common visual structure.

These should eventually be implemented as reusable Metric Widgets populated with different data rather than as independent implementations.

This promotes consistency while minimizing duplicated code.

## User Experience Principles

The Dashboard should:

- Display useful information immediately.
- Minimize taps and navigation.
- Avoid unnecessary scrolling.
- Present high information density without appearing cluttered.
- Work equally well on mobile devices and desktop browsers.
- Present environmental conditions before detailed exploration.
- Allow progressive disclosure through interactive elements such as charts and tooltips.

## Consequences

The existing selection interface becomes an implementation detail rather than the primary user experience.

Information currently displayed elsewhere in the application will gradually migrate into Dashboard widgets until the dashboard becomes the principal interface.

Navigation views such as:

- Beach Selector
- Explorer
- Preferences
- About

become secondary views.

## Alternatives Considered

### Beach Selection as the primary interface

Opening directly to the Beach Selector was considered.

This was rejected because most users repeatedly visit the same beaches. Requiring navigation before displaying useful information introduces unnecessary interaction.

### Dashboard as a single monolithic page

Building the dashboard as one large page without internal widget boundaries was considered.

This was rejected because it tightly couples unrelated functionality, increases maintenance complexity, and makes future enhancements more difficult.

A widget-based architecture allows each portion of the dashboard to evolve independently while maintaining a consistent user experience.

## Status

Accepted

# DJ004 — Dashboard Metrics Support Composite Environmental Metrics

**Date:** 2026-07-31

## Decision

Dashboard metrics may display multiple related values rather than a single measurement.

Each metric presents one primary value together with zero or more secondary values that provide additional context for interpreting the measurement.

Examples include:

- Air
  - Current Temperature
  - Relative Humidity
  - Feels Like Temperature
  - Daily High / Low

- Wind
  - Current Speed
  - Gust Speed
  - Direction

- UV
  - Current UV Index
  - Daily Maximum UV Index

- Tide
  - Current Height
  - Rising / Falling
  - Next High or Low Tide

The primary value should remain immediately recognizable while secondary values provide additional information without requiring navigation to another screen.

## Motivation

Users make decisions based on environmental conditions rather than isolated measurements.

A single value often lacks sufficient context.

For example, air temperature is better interpreted when accompanied by relative humidity, apparent temperature, and the expected daily temperature range.

Displaying related information together increases information density while reducing navigation and supporting the Dashboard's goal of answering the question:

> "Should I go to this beach today?"

## Consequences

Dashboard widgets become capable of presenting multiple related measurements within a single logical metric.

Formatters remain responsible for formatting individual measurements rather than constructing complete dashboard layouts.

Widgets are responsible for presenting those formatted values.

This separation preserves modularity while allowing widgets to evolve independently.

Future metric enhancements can be added without changing the overall dashboard architecture.

Examples include:

- Wind Gusts
- Maximum UV Index
- Sunrise and Sunset
- Water Quality Indicators
- Swell Components
- Tide Predictions

## Alternatives Considered

### Single Value Metrics

Displaying only one value for each metric was considered.

This approach was rejected because it omits contextual information that users routinely consider when making beach decisions and would require additional navigation to obtain related data.

### Concatenated Text Strings

Combining all related information into a single formatted string was considered.

This approach was rejected because it mixes presentation with formatting, reduces flexibility, and complicates future enhancements such as user-selectable units and responsive layouts.

## Status

Accepted

# DJ005 — Dashboard Accessibility and Visual Hierarchy

**Date:** 2026-08-11

## Decision

The Dashboard visual design will prioritize readability and accessibility as
fundamental design requirements rather than treating accessibility as a later
enhancement.

The Dashboard must remain comfortably usable by users with color-vision
deficiency and reduced near-vision acuity, including under less-than-ideal
lighting conditions.

## Accessibility Principles

Color must not be the sole means of communicating information.

Important distinctions should remain understandable through a combination of:

- Text
- Position
- Labels
- Line style
- Icons
- Markers
- Contrast
- Color

The color palette should be selected and evaluated for compatibility with
protan color-vision deficiency.

Luminance contrast is more important than relying on differences in hue alone.

## Visual Hierarchy

Dashboard information should have a deliberate hierarchy.

Primary measurements should be visually dominant.

Secondary measurements should provide context without competing with the
primary value.

Examples include:

- Air temperature as the primary value, with humidity, feels-like
  temperature, and daily range as secondary information.
- Wind speed as the primary value, with gust speed and direction as secondary
  information.
- UV index as the primary value, with daily maximum and risk classification
  as secondary information.

This is consistent with DJ004's decision that dashboard metrics may contain
multiple related values.

## Typography

Font sizes should be chosen according to information hierarchy rather than
using a single global size.

Primary dashboard values should be substantially larger than labels and
secondary information.

Selectors and other interactive controls should remain comfortably readable.

The application should eventually support user-selectable display scaling so
that users can increase text size without requiring a redesign of individual
widgets.

## Charts

Charts must remain interpretable without depending solely on color.

Where multiple data series are displayed, visual distinctions should include
one or more of:

- Line style
- Line weight
- Markers
- Direct labels
- Explicit legends

Color may reinforce these distinctions but should not be their only mechanism.

## Consequences

Accessibility becomes part of the visual design system for Praias de Portugal.

Future Dashboard widgets should be evaluated against these principles before
being considered complete.

The existing Dashboard typography and color palette should be treated as a
starting point rather than a fixed standard.

Future visual refinement should establish a consistent application-wide
typography and color system that applies to:

- Dashboard
- Beach selector
- Settings
- Charts
- Alerts
- Navigation

## Status

Accepted

# DJ006 — Beach Complex Renamed Area

**Date:** 2026-08-18

## Decision

Rename the application concept **Beach Complex** to **Area**.

An Area represents a continuous or geographically coherent stretch of coastline used by *Praias de Portugal* as a grouping of one or more named Beaches.

The term **Area** is used throughout the application's user interface, domain terminology, data structures, and internal code rather than Beach Complex.

## Motivation

During development it became clear that **Beach Complex** was unnecessarily technical and potentially misleading as a user-facing concept.

The grouping represents a geographic area containing one or more named beaches. It is not an official Portuguese administrative designation and should not be confused with an administrative or regulatory entity.

**Area** is simpler, more intuitive, and better suited to the eventual Beach Selector interface.

The distinction between an Area and an individual Beach remains important:

- **Area** — a geographic grouping used to associate beaches sharing environmental conditions and other area-level information.
- **Beach** — an individual named beach with its own facilities, services, accessibility characteristics, and other beach-specific information.

## Consequences

The application's terminology and internal model will use **Area** rather than **Beach Complex**.

This includes:

- Data files
- Variables
- Functions
- Selectors
- Navigation and user interface terminology
- Documentation
- Future datasets and relationships

The underlying architectural principle remains unchanged: Areas and Beaches are independent entities connected through explicit relationships.

Environmental information such as weather, marine conditions, tides, and sea temperature remains associated with Areas, while beach-specific characteristics remain associated with individual Beaches.

## Alternatives Considered

### Retain Beach Complex

Rejected because the term is unnecessarily technical and does not accurately communicate the concept to users.

### Region

Rejected because Region already represents a higher-level geographic classification within the application.

### Location

Rejected because Location is too generic and could refer to either an Area or an individual Beach.

## Status

Accepted


# DJ007 — Global User-Adjustable Text Scaling

**Date:** 2026-08-18

## Decision

Introduce a global, user-adjustable text-size control accessible from the application's primary navigation.

The control uses a compact **A–A slider** with four discrete text-size settings:

- Small
- Normal
- Large
- Extra-large

The control is available from the primary navigation rather than being confined to Settings.

## Motivation

The Dashboard accessibility work established that typography must support users with different levels of visual acuity and that font sizes should reflect information hierarchy. DJ005 specifically identified user-selectable display scaling as a future requirement.

A global control is preferable to placing this preference only within Settings because text scaling affects the entire application and may need to be adjusted while viewing any page.

The compact A–A representation was chosen because it communicates the function without requiring a textual label and occupies minimal navigation space.

## Design

The control uses four discrete positions rather than continuous scaling.

The smallest and largest A markers visually represent the approximate lower and upper bounds of the available text sizes.

The slider is intentionally compact so that it can remain in the primary navigation on mobile devices.

The current implementation uses a 100px slider and applies the selected scale throughout the application.

Text scaling is applied globally while preserving the existing hierarchy between primary values, secondary values, labels, controls, and other interface elements.

## Interaction

The slider uses discrete detents corresponding to the four supported sizes.

The selected size is applied when the user finishes moving the control rather than continuously during touch movement.

This avoids repeated dashboard rendering and data refreshes while a user is dragging the control on a touch device.

This behavior is particularly important on mobile devices, where continuous layout changes during a finger drag can make the control difficult to operate.

## Consequences

Text scaling becomes an application-wide accessibility feature rather than a Settings-only preference.

The typography system must therefore support scaling without destroying the intended visual hierarchy.

Future refinement should ensure that:

- Primary measurements remain visually dominant.
- Secondary measurements remain subordinate.
- Navigation remains usable at the largest size.
- Charts, axes, labels, and other graphical text scale appropriately.
- Mobile layouts do not develop horizontal overflow.
- The selected size persists between application sessions.

The A–A control itself should remain accessible regardless of which application page is currently displayed.

## Alternatives Considered

### Text-size dropdown in Settings

Rejected because the control is less discoverable and requires navigating to Settings before the user can adjust readability.

### Continuous text scaling

Rejected because the application currently has four deliberate typography levels and a continuous scale could produce awkward intermediate sizes and inconsistent visual hierarchy.

### Continuous updating while dragging

Rejected because changing the entire application layout repeatedly during touch interaction causes visible reflow and makes precise slider manipulation difficult.

## Status

Accepted

# DJ008 — Conditions Panel CSS Refactor and Temperature Graphic

**Date:** 2026-08-21  
**Project:** Praias de Portugal  
**Focus:** Conditions panel architecture, CSS modularization, typography scaling, temperature-range graphic

---

## 1. Purpose of today's work

We returned to the Conditions panel work and first addressed the growing size of `styles.css`.

The original `styles.css` had grown to approximately 2,400 lines, making it increasingly difficult to manage safely. We decided to divide the CSS into functional modules before continuing visual refinement.

The Conditions panel itself is intended to be the dominant visual element of the Dashboard and eventually will contain:

- Current weather condition text
- Temperature range/current temperature
- Feels-like temperature
- Relative humidity
- UV index/current and daily maximum
- Celestial/weather graphic
- Sunrise
- Sunset
- Moon phase and illumination
- Eventually solar and lunar celestial arcs
- Eventually cloud-layer and fog/mist representation

The four lower Dashboard tiles (Wind, Sea, Tide, Surf) are **not being refined yet**.

---

## 2. Current CSS architecture

The CSS is now divided as follows:

text
src/css/
├── base.css
├── layout.css
├── components.css
├── conditions.css
├── dashboard.css
└── styles.css

## Status

Accepted

# DJ009 — Conditions Section Divided into Upper and Lower Panels

**Date:** 2026-08-22

**Project:** Praias de Portugal

**Focus:** Conditions Section architecture, Upper Conditions Panel, Lower Weather/Celestial Panel

---

## 1. Decision

The Dashboard Conditions Section is defined as two distinct visual panels:

1. **Upper Conditions Panel**
2. **Lower Weather/Celestial Panel**

The two panels are conceptually and architecturally independent.

The term **Conditions Section** refers to the complete combined area.

The term **Upper Conditions Panel** refers specifically to the compact environmental metrics displayed above the graphical weather/celestial area.

The term **Lower Weather/Celestial Panel** refers specifically to the graphical representation of the current sky, weather, sun, and moon.

This terminology should be used consistently in future design and development discussions.

---

## 2. Upper Conditions Panel

The Upper Conditions Panel uses a three-column layout.

### Left — Temperature

The temperature area contains:

- Daily minimum temperature
- Horizontal temperature-range bar
- Current temperature marker
- Daily maximum temperature
- Feels-like temperature below the range
- Relative humidity below the range

The current temperature marker should represent the current temperature's actual position within the daily minimum/maximum range.

Conceptually:

text
minimum ───────────●────────── maximum
                         current temperature

                    Feels like
                    Relative humidity



I think this is the right level for the **design journal**: it captures the design decision and its consequences without trying to specify implementation details prematurely.

One thing I deliberately **did not specify** is exactly how we will implement the solar/lunar arcs, cloud layers, or the upper-panel grid. Those are implementation decisions we'll make later. The journal should preserve **what we want the application to mean and communicate**, without prematurely locking us into a particular CSS or JavaScript solution.

And this gives us a much better foundation for the next step: **we can redesign the Conditions Section around this architecture rather than continuing to repair the current positioning system.**

## Status

Accepted


#  DJ010— Graphic Coordinate Systems and Responsive Text

## Status

Established design principle.

## Purpose

Define a consistent approach for graphics that combine a visual scale, track, range, position marker, or other geometric reference with associated textual information.

The graphic itself should establish the visual coordinate system. Associated text should be positioned in relation to that coordinate system rather than independently relative to the larger containing panel.

---

## Core Principle

> Let the graphic establish the coordinate system. Align associated text to that system. Prefer simple CSS layout over JavaScript-driven layout calculations.

This principle should be applied consistently to future graphics throughout the application.

The goal is not merely to make an individual widget look correct. The goal is to establish a predictable visual language that remains coherent as the application grows.

---

## Temperature Widget

### Graphic Coordinate System

The temperature range graphic establishes its own horizontal coordinate system.

The temperature track occupies the central portion of the temperature range:

    MIN ───────────────────────── MAX
    ↑                              ↑
    track start                    track end

The current-temperature marker is positioned relative to the temperature track.

The minimum and maximum values are positioned at the corresponding ends of the track.

The current temperature value is positioned independently at the current temperature's calculated location.

Conceptually:

    MIN ───────────────────────── MAX
                     │
                    25°

The marker and current-temperature value therefore share the temperature coordinate system.

---

## Secondary Information

Secondary information belonging to the temperature graphic includes:

- Feels Like
- Relative Humidity (RH)

These values should use the same horizontal coordinate system as the temperature graphic.

The desired relationship is:

    MIN ───────────────────────── MAX
    Feels Like       RH

The left edge of the secondary information should align with the left edge of the temperature track.

The secondary information should not extend farther left than the graphic.

This alignment is more important than maintaining horizontal centering of the secondary information at every viewport width.

---

## Responsive Behavior

### General Rule

Responsive behavior should preserve the visual relationship between the graphic and its associated text.

For this type of graphic:

- Keep associated secondary information on one line.
- Left-justify the secondary information to the graphic's left edge.
- Do not allow the secondary information to extend to the left of the graphic.
- Do not allow the secondary information to wrap onto a second line.
- Do not use JavaScript calculations merely to maintain centering.
- Do not introduce arbitrary responsive calculations when simple CSS produces the desired result.

At smaller viewport widths, preserving alignment and readability is preferable to preserving centering.

---

## Why Left Alignment Is Preferred

The original implementation attempted to keep the secondary information centered.

At sufficiently narrow widths, this caused the text to extend beyond the left boundary of the temperature graphic and become clipped.

The visually preferable solution is to establish the graphic's left edge as the stable alignment point.

Thus:

    MIN ───────────────────────── MAX
    Feels Like       RH

is preferable to allowing the centered group to move beyond the graphic:

       MIN ───────────────────────── MAX
    Feels Like       RH

The second arrangement breaks the visual coordinate system because the secondary information begins outside the graphic.

---

## Geometry

The graphic and its associated secondary information should share the same horizontal boundaries.

For the temperature widget, the current design uses:

    left: 12%;
    width: 76%;

for both the temperature range and the secondary information row.

This creates a shared coordinate system:

    |----------------------------------------------------------|
            |----------------------------------------|
            ↑                                        ↑
            12%                                      88%
            graphic / secondary-row boundaries

The important principle is not the particular values `12%` and `76%`.

The important principle is:

> Associated elements should use the same geometric boundaries when they belong to the same visual coordinate system.

If the graphic geometry changes in the future, associated text should be changed with it.

---

## Typography

### Semantic Typography

Graphic geometry and typography are separate concerns.

The application has semantic typography variables in `base.css`.

The primary metric uses:

    --font-primary-metric

The secondary information uses:

    --font-secondary-metric

These variables change according to the user's selected text-size preference.

Current primary metric sizes:

| Text Size | Primary Metric |
|-----------|----------------|
| Small | 19px |
| Normal | 21px |
| Large | 24px |
| Extra-large | 28px |

Current secondary metric sizes:

| Text Size | Secondary Metric |
|-----------|------------------|
| Small | 10px |
| Normal | 11px |
| Large | 14px |
| Extra-large | 16px |

The font family is:

    Arial,
    Helvetica,
    sans-serif;

---

## Typography Must Not Control Graphic Geometry

Changing the primary metric font size must not change the geometry of the graphic.

For example, changing:

    --font-primary-metric:
        21px;

to:

    --font-primary-metric:
        20px;

must not alter:

- the temperature track position;
- the temperature track width;
- the minimum position;
- the maximum position;
- the current-temperature marker position;
- the underlying temperature-position calculation.

The graphic's geometry belongs to the graphic.

Typography belongs to the text.

---

## Primary Metric

The current temperature is a primary metric and intentionally uses the larger, bolder metric style.

The primary metric is shared with other major dashboard values such as UV.

Therefore, any future adjustment to the visual prominence of the current temperature should be made through the existing semantic typography system rather than by creating a special temperature-only font rule unless there is a deliberate design reason to do so.

The primary metric may be slightly larger and bolder than strictly necessary because it functions as a prominent dashboard value.

---

## Temperature Position Calculation

The current temperature's position on the track is determined by the underlying temperature values.

Conceptually:

    temperature position =
        (current temperature - minimum temperature)
        /
        (maximum temperature - minimum temperature)

This produces a normalized position between the minimum and maximum.

The resulting position is independent of typography.

Changing the size or weight of the current-temperature text must never affect the calculated position of the marker.

---

## CSS vs JavaScript

### Prefer CSS

Use CSS for:

- horizontal alignment;
- widths;
- margins;
- flexbox positioning;
- responsive layout;
- text alignment;
- prevention of text wrapping;
- relationships between elements that can be expressed geometrically.

### Use JavaScript Only When Necessary

Do not introduce JavaScript simply because a CSS layout is inconvenient.

JavaScript should be used for layout only when the browser cannot express the required relationship robustly through CSS.

In particular, avoid JavaScript functions whose sole purpose is to repeatedly measure text and change `justify-content` when a simple fixed alignment produces an acceptable and coherent design.

---

## Lessons From the Temperature Widget

Several approaches were considered during development:

1. Centering the secondary information across the entire temperature panel.
2. Centering it within the temperature graphic.
3. Dynamically measuring the rendered text with JavaScript.
4. Using responsive calculations to switch between centered and left-aligned layouts.
5. Simply aligning the secondary information with the graphic's left edge.

The final design favors the simplest robust solution:

> The secondary information is left-aligned to the same horizontal boundary as the temperature graphic.

This avoids:

- clipping at narrow widths;
- arbitrary breakpoints;
- JavaScript measurement;
- interactions with the text-size preference system;
- unnecessary layout complexity.

The result is visually coherent and predictable.

---

## Design Philosophy

A graphic should have a clear internal geometry.

When multiple elements communicate information about the same graphic, they should share that geometry.

Do not independently position related elements merely because they happen to be text, labels, or values.

Instead:

                 GRAPHIC
        ┌───────────────────┐
        │                   │
        │    visual data    │
        │                   │
        └───────────────────┘
        ↑                   ↑
        shared boundaries
        ↑
        associated text

The graphic establishes the reference frame.

Associated information belongs to that reference frame.

---

## Future Application

Apply this principle whenever a future widget contains:

- a temperature range;
- a wind-speed scale;
- a UV scale;
- a tide or wave range;
- a progress track;
- a timeline;
- a horizontal severity scale;
- a chart with aligned annotations;
- a slider-like visual;
- a range with minimum and maximum labels;
- any other graphic where text describes positions or values along a visual axis.

Before modifying such a widget, identify:

1. What element establishes the coordinate system?
2. What are its horizontal or vertical boundaries?
3. Which associated text belongs to that coordinate system?
4. Should those elements share the same boundaries?
5. What should happen when the viewport becomes narrow?
6. Can the desired behavior be achieved with CSS alone?

Do not begin by modifying individual offsets.

First identify the conceptual geometry.

---

## Implementation Rule

When modifying an existing graphic:

> Do not compensate for a flawed coordinate system with repeated pixel adjustments.

If repeated changes to `left`, `right`, `width`, `top`, `transform`, or similar properties are required to make related elements line up, stop and reconsider the underlying geometry.

A correct conceptual coordinate system should make the correct CSS relationships relatively obvious.

---

## Summary

The application's graphics should be designed around explicit visual coordinate systems.

For the temperature widget:

- The temperature track establishes the horizontal coordinate system.
- The track occupies the central graphic region.
- Minimum and maximum values align with the track endpoints.
- The current-temperature marker is calculated from the temperature data.
- The current-temperature value is independent of marker geometry but uses the same horizontal position.
- Feels Like and RH belong to the same graphic and align with its left boundary.
- Secondary information remains on one line.
- Typography changes must not alter graphic geometry.
- CSS is preferred over JavaScript for layout.
- Simplicity and predictable behavior are preferred over unnecessary dynamic calculations.

## Guiding Principle

> Establish the geometry first. Then place the information within that geometry. Do not use responsive or JavaScript complexity to compensate for an unclear coordinate system.

# DJ0011 — Realistic Lunar Graphic and Phase Asset System

**Date:** 2026-09-07  
**Project:** Praias de Portugal  
**Focus:** Replacing the textual Moon-phase indicator with a realistic lunar graphic

---

## 1. Objective

The Conditions panel originally represented the Moon primarily through textual phase information. The goal was to replace this with a visually realistic representation of the Moon while retaining the existing numerical illumination information.

The graphic should communicate the Moon's current appearance immediately, while the percentage illumination remains available as explicit data.

The implementation should also remain lightweight enough for a static GitHub Pages application and should not require a dynamically generated lunar image from an external service.

---

## 2. Design Decision

A library of realistic Moon images was selected rather than attempting to construct the illuminated portion of the Moon using CSS or a simple geometric diagram.

The reason was visual fidelity.

The Moon's appearance is not merely a simple illuminated semicircle. Real lunar images contain visible surface features, and the apparent shape changes with the Moon's phase and libration.

A static library therefore provides a substantially more convincing result while keeping the runtime implementation simple.

---

## 3. Source Material

NASA Scientific Visualization Studio's:

**Moon Phase and Libration, 2026 (SVS-5587)**

was selected as the source material.

The NASA visualization provides hourly frames throughout 2026 and incorporates:

- lunar phase
- lunar libration
- changing apparent orientation
- changing apparent diameter
- lunar surface detail derived from Lunar Reconnaissance Orbiter data

The complete 2026 animation was obtained through Wikimedia Commons when direct access to the individual NASA frame files was not practical.

The resulting asset set therefore retains the appearance of the NASA visualization while allowing the application to use individual PNG images locally.

---

## 4. Asset Strategy

Thirty representative lunar images were extracted from the 2026 animation.

The images were selected according to illumination rather than simply taking thirty evenly spaced points in time.

The resulting sequence approximates:

- 0%
- 7%
- 14%
- 21%
- 29%
- 36%
- 43%
- 50%
- 57%
- 64%
- 71%
- 79%
- 86%
- 93%
- 100%

followed by the corresponding waning sequence back toward the New Moon.

This produces a visually useful distribution across the complete lunar cycle.

---

## 5. Image Processing

The extracted frames were processed into application assets.

Each Moon image was:

1. isolated from its original background;
2. cleaned of unwanted dark edge artifacts;
3. standardized to a common lunar-disk size;
4. placed on a transparent 128 × 128 pixel canvas;
5. saved as a PNG.

The dark outer crescent/rim artifact found on some source frames was removed without eliminating the legitimate dark portion of the lunar surface.

This distinction was important.

The dark hemisphere and earthshine are part of the actual appearance of the Moon and should remain visible. The unwanted black edge surrounding the illuminated portion was an artifact of the source/background treatment and was removed.

---

## 6. Application Mapping

The application receives a normalized lunar phase value between 0 and 1.

The phase is normalized before selecting an image:

    normalizedPhase =
        ((normalizedPhase % 1) + 1) % 1;

The normalized phase is then mapped onto the thirty-image library:

    const imageNumber =
        Math.round(normalizedPhase * 30) % 30 + 1;

The resulting asset path follows the convention:

    assets/moon/moon-01.png
    assets/moon/moon-02.png
    ...
    assets/moon/moon-30.png

This keeps the runtime implementation independent of the original source video.

---

## 7. Conditions Panel Integration

The textual phase representation was replaced by an image element.

The Moon graphic is displayed separately from the numerical illumination value.

The visual Moon therefore communicates:

> What does the Moon look like?

while the numerical value communicates:

> How much of the Moon is illuminated?

This preserves both visual and explicit informational representations.

---

## 8. Illumination

The application's existing illumination calculation was retained:

    (1 - Math.cos(2 * Math.PI * phase)) / 2

The resulting value is displayed as a percentage.

The image selection and numerical illumination are therefore derived from the same underlying phase value.

A small discrepancy between the application's calculated percentage and an external lunar application was observed during testing. This was not changed because the discrepancy appears to relate to differences in the underlying phase timing rather than an error in the graphic asset system itself.

---

## 9. Visual Result

The Moon is now represented as a realistic lunar object rather than a symbolic crescent/quarter/full-circle diagram.

This provides:

- recognizable lunar surface detail;
- realistic phase geometry;
- visible earthshine where appropriate;
- consistent apparent scale;
- a transparent background suitable for the celestial Conditions graphic.

The implementation remains entirely compatible with the application's static architecture.

---

## Status

Accepted

---

# DJ0012 — Celestial Positioning and Astronomical Coordinate System

**Date:** 2026-09-07  
**Project:** Praias de Portugal  
**Focus:** Establishing the astronomical coordinate system and visual movement of the Sun

---

## 1. Objective

The celestial Conditions graphic needed to represent the Sun's position in a way that was both astronomically meaningful and visually useful.

The central requirement was that the Sun's position should correspond to its actual:

- azimuth;
- altitude;
- local civil time;
- sunrise and sunset.

The graphic should therefore function as a coordinate system rather than as a decorative illustration.

---

## 2. Coordinate System

The celestial graphic uses:

- **X-axis = azimuth**
- **Y-axis = altitude**

The horizon represents:

    altitude = 0°

Positions above the horizon have positive altitude.

Positions below the horizon have negative astronomical altitude.

The horizontal center of the graphic represents:

    South = 180° azimuth

The horizontal direction is intentionally reversed from the conventional mathematical orientation:

    East  → left
    South → center
    West  → right

This corresponds to viewing the sky from the observer's perspective.

---

## 3. Fixed Azimuth Envelope

A complete 360° azimuth display was rejected.

Instead, the graphic uses a fixed useful envelope of approximately:

    ±132° from South

or approximately:

    48° → 312° absolute azimuth

This is sufficient to contain the maximum useful solar/lunar azimuth excursion for mainland Portugal throughout the year.

The advantage of a fixed envelope is that the coordinate system does not change from day to day or season to season.

The Sun therefore moves through a stable visual coordinate system.

---

## 4. Solar Position

The Sun's astronomical position is calculated from:

- latitude;
- longitude;
- local civil date;
- local civil time;
- UTC offset.

The calculation uses a NOAA/Meeus-style solar-position model.

The resulting position contains:

    azimuth
    altitude

with conventional astronomical azimuth:

    0°   = North
    90°  = East
    180° = South
    270° = West

The application's graphic then converts this absolute azimuth into its observer-oriented horizontal coordinate.

---

## 5. Local Civil Time

The application deliberately works from the local civil time supplied by the weather service.

This is important because the user sees sunrise and sunset in Portuguese local clock time.

The UTC offset is applied exactly once within the solar-time correction.

This preserves the relationship between:

- the displayed clock;
- the calculated solar position;
- sunrise;
- sunset.

Daylight-saving time is therefore represented through the local UTC offset rather than by manually shifting the displayed times.

---

## 6. Solar Arc

When the Sun is above the horizon, its position follows the calculated astronomical position.

The daytime path is generated by sampling the solar position between sunrise and sunset.

The first and last path points are explicitly placed at:

    altitude = 0°

This ensures that the visible daytime arc meets the horizon at sunrise and sunset.

The established daytime astronomical arc is not altered merely to accommodate the visual appearance of the Sun's disk.

---

## 7. Separation of Astronomy and Graphics

A critical architectural decision was made during development:

> The astronomical position and the visual appearance of the Sun are separate concerns.

The celestial service calculates where the Sun actually is.

The formatter determines how the Sun is visually represented at the horizon.

This prevents visual effects from corrupting the astronomical coordinate system.

In particular, the Sun's calculated altitude is not artificially changed simply because the graphic is large enough to extend across the horizon.

---

## 8. Sunrise and Sunset Visual Transition

The Sun's physical graphic is larger than a mathematical point.

Consequently, a purely geometric altitude crossing would make the graphic appear abruptly.

A visual reveal system was therefore introduced.

At sunrise:

    sunrise       → 0%
    +1 minute     → 20%
    +2 minutes    → 40%
    +3 minutes    → 60%
    +4 minutes    → 80%
    +5 minutes    → 100%

At sunset the sequence is reversed:

    -5 minutes    → 100%
    -4 minutes    → 80%
    -3 minutes    → 60%
    -2 minutes    → 40%
    -1 minute     → 20%
    sunset        → 0%

The astronomical position itself does not change during this visual transition.

Only the visible portion of the Sun's disk changes.

---

## 9. Nighttime Position

The behavior immediately surrounding the horizon was deliberately made symmetric.

At the exact sunset minute, the Sun remains on its astronomical path while its disk has visually disappeared.

Beginning one minute after sunset, the Sun moves immediately to the horizontal nighttime track.

The same principle applies before sunrise.

One minute before sunrise, the Sun remains on the horizontal nighttime track.

At sunrise, the visual emergence begins and the Sun resumes its astronomical path.

This produces a clean conceptual distinction:

    Astronomical arc
          ↓
    visual horizon transition
          ↓
    horizontal nighttime track

and the reverse sequence at sunrise.

---

## 10. Nighttime Azimuth

During the night, the application does not attempt to display the Sun's full astronomical journey toward the northern sky.

Instead, the Sun follows a controlled visual path from:

    sunset position → sunrise position

while moving:

    West → East

visually across the nighttime portion of the graphic.

The purpose is not to imply that the Sun literally travels along a horizontal line beneath the observer.

The nighttime track is a visualization of the continuous daily celestial cycle.

The underlying astronomical calculation remains available separately.

---

## 11. Horizontal Nighttime Line

The horizontal nighttime line therefore has a specific meaning in the visualization:

> The Sun is below the horizon and is being represented by its controlled nighttime position rather than by its true negative altitude.

This avoids allowing the Sun to disappear far below the useful display area during the night.

It also makes the transition between sunset, nighttime, and sunrise visually comprehensible.

---

## 12. Simulation

A temporary celestial simulation mechanism was retained for development and testing.

The URL parameter uses the four-digit form:

    ?celestialSim=0710
    ?celestialSim=1200
    ?celestialSim=2015
    ?celestialSim=2100

"2400" is accepted as the equivalent of midnight at the end of the simulated day.

The simulation represents the continuous cycle:

    today's sunrise
            ↓
    today's sunset
            ↓
    tomorrow's sunrise

Therefore a simulated time before today's sunrise belongs to the following sunrise-to-sunrise cycle rather than to an earlier point on the same calendar day.

This distinction is important for correctly representing the nighttime Sun movement.

---

## 13. Automatic Celestial Updating

The celestial graphic is designed to update independently of the main weather-data refresh.

Once weather data has been loaded, the application can recalculate the celestial position using the existing data.

The celestial calculation does not require another weather or marine API request every minute.

The intended update sequence is therefore:

    Load weather data
           ↓
    Calculate celestial state
           ↓
    Display celestial graphic
           ↓
    Wait for next minute boundary
           ↓
    Recalculate celestial state
           ↓
    Redraw celestial graphic
           ↓
    Repeat

This allows the Sun and Moon graphic to track the passage of time while leaving the rest of the Conditions panel unchanged.

---

## 14. Design Principle

The celestial graphic is consequently treated as a small astronomical visualization system rather than a static decoration.

Its responsibilities are divided into three layers:

### Astronomical layer

Determines:

- solar azimuth;
- solar altitude;
- lunar state;
- sunrise;
- sunset;
- moonrise;
- moonset.

### Coordinate layer

Converts astronomical coordinates into the fixed Portuguese display system.

### Visual layer

Determines:

- Sun disk appearance;
- horizon reveal;
- nighttime positioning;
- path rendering;
- lunar image selection.

This separation allows visual improvements to be made without changing the underlying astronomical calculations.

---

## Status

Accepted

# DJ0013 — Sunrise, Sunset, and Celestial Simulator Date Handling

Purpose
-------
The celestial display was updated so that sunrise and sunset behavior remains visually correct when the simulator moves through midnight and into another calendar day.

The change affects both the normal celestial rendering and the development simulator.

Sunrise and Sunset Date Handling
---------------------------------
Sunrise and sunset are now treated as date-specific celestial events rather than simply as the sunrise and sunset values associated with the weather data's original date.

The celestial service supplies the relevant horizon events, including:

- sunriseTime
- sunsetTime
- previousSunsetTime
- nextSunriseTime

The formatter uses these events to construct the daytime astronomical path and the nighttime path appropriate to the simulated date and time.

This is important when the simulator crosses midnight. For example, after advancing from today's sunset through midnight, the display must use tomorrow's sunrise rather than continuing to use today's sunrise.

Nighttime Path
--------------
The daytime astronomical path terminates at sunset.

The nighttime path begins at the sunset horizon position and continues along the horizontal night/park azimuth path toward the next sunrise.

The sunset connection is produced as part of the celestial path itself. No separate sunset connector line is required.

This avoids the previous situation in which an additional connector could produce an unwanted vertical line.

Solar Disk Behavior
-------------------
The solar disk has a five-minute visual reveal transition around sunrise and sunset.

At sunrise:

- Before sunrise, the solar disk is hidden.
- At the exact displayed sunrise time, the disk is still invisible.
- Glow and solar rays are visible.
- During the following five minutes, the solar disk progressively becomes visible.
- After the transition, the normal fully illuminated solar disk is displayed.

At sunset:

- During the five minutes leading up to sunset, the solar disk progressively disappears.
- At the exact displayed sunset time, the disk is invisible.
- Glow and solar rays remain visible.
- The nighttime state then takes over.

Because the simulator operates in whole-minute increments, there can be a visually acceptable one-minute overlap after sunset in which the sunset glow and rays remain visible before the display switches completely to night mode. This is intentional and is considered acceptable from a visual standpoint.

The important visual requirement is that the solar disk itself does not suddenly remain fully illuminated after sunset.

Simulator
---------
A development simulator is available through the URL query parameter:

?dev

When the application is opened with this parameter, the celestial simulator is displayed as a compact development overlay.

The simulator:

- Initializes to the current date and time.
- Allows the simulated date to be changed.
- Allows the simulated time to be changed.
- Provides step backward and forward controls.
- Supports one-minute, ten-minute, and sixty-minute stepping.
- Provides play/pause controls.
- Supports one-minute, ten-minute, and sixty-minute playback increments.
- Displays diagnostic information useful for verifying the celestial calculations.

The simulator uses the same celestial rendering code as the normal application. Consequently, changing the simulated date and time exercises the actual sunrise, sunset, daytime-path, and nighttime-path logic rather than a separate visualization.

Midnight and Multi-Day Behavior
-------------------------------
The simulator was specifically tested by moving forward from the current day's sunset through midnight into the following day.

The critical requirement is that the celestial display continue to use the correct astronomical events for the simulated calendar date.

For example:

Today's sunset
    ↓
Nighttime
    ↓
Midnight
    ↓
Tomorrow's nighttime path
    ↓
Tomorrow's sunrise
    ↓
Tomorrow's daytime path
    ↓
Tomorrow's sunset

The first sunrise and last sunset of a simulated day must therefore be handled using that day's actual sunrise and sunset events.

Result
------
The resulting behavior preserves the previously correct sunrise transition, provides a smooth sunset transition, correctly follows the celestial paths across midnight, and keeps the simulator synchronized with the simulated date.

The final implementation intentionally favors visual continuity and stability over eliminating a minor one-minute transition artifact after sunset.


---

## Status**

Accepted

# DJ0014 — Astronomical Sun Path and Nighttime Azimuth Projection**

Purpose

-------

The celestial Sun display was refined so that its horizontal movement follows the astronomical solar azimuth throughout the complete daily cycle.

The principal objective was to eliminate artificial horizontal reversals and discontinuities while preserving a visually continuous transition between the daytime and nighttime portions of the Sun's path.

Daytime Astronomical Path

---------------------------

The daytime horizontal position of the Sun is now based directly on astronomical solar azimuth.

The horizontal scale is fixed throughout the year, with south represented as the center of the display.

Consequently:

- Sunrise, when the Sun is in the eastern sky, appears toward the left.

- The Sun's passage through the southern sky moves progressively from left toward right.

- Sunset, when the Sun is in the western sky, appears toward the right.

The horizontal scale is fixed at approximately ±125° relative to south.

This fixed scale avoids changing the apparent geometry of the celestial display between seasons.

The previous east/west sine projection was removed because it caused the Sun to reach a horizontal maximum before sunset and then reverse direction. That behavior did not represent the desired astronomical azimuth movement.

Nighttime Astronomical Path

----------------------------

The nighttime path is derived from the actual astronomical azimuth of the Sun below the horizon.

Because the Sun's nighttime azimuth does not always follow the shortest angular route between sunset and the following sunrise, the nighttime projection preserves the appropriate continuous astronomical direction.

This distinction is particularly important during the winter half of the year.

At the winter solstice, the Sun's azimuth progresses through the western sky, across north, and then toward the eastern sky before sunrise. The display therefore follows the corresponding full astronomical azimuth progression rather than treating the sunset-to-sunrise interval as a simple shortest-angle transition.

This prevents the Sun from leaving the right side of the display and reappearing on the left.

The nighttime astronomical path is projected onto the horizontal nighttime line. The vertical component of the below-horizon Sun is intentionally compressed so that the Sun remains visible as part of the nighttime celestial path.

Seasonal Behavior

-----------------

The implementation was tested against both summer and winter behavior.

During the summer half of the year, the nighttime projection remains continuous from sunset through the following sunrise.

During the winter half of the year, including the winter solstice, the nighttime projection follows the appropriate longer azimuth progression without wrapping across the screen.

The same underlying astronomical calculations are therefore used throughout the year rather than employing separate seasonal visual approximations.

Sunset and Sunrise Continuity

------------------------------

The transition between the daytime and nighttime paths is designed to maintain horizontal continuity.

The Sun does not suddenly jump horizontally when the display changes from the daytime astronomical path to the nighttime projected path.

Likewise, the transition from the nighttime path into the following sunrise remains continuous.

The previously established solar-disk transition behavior is retained:

- Sunset progressively removes the solar disk.

- At sunset the disk is hidden while glow and rays remain visible.

- The nighttime state then places the complete dimmed solar graphic on the nighttime path.

- Before sunrise the solar disk remains hidden while the glow and rays become fully visible.

- The solar disk progressively appears during the sunrise transition.

Fixed Vertical Scale

-------------------

The vertical scale remains fixed throughout the year.

The horizon is represented by a solid horizontal line.

The daytime solar altitude is mapped against the fixed vertical scale so that the high summer Sun occupies most of the available vertical range without changing the scale seasonally.

Below the horizon, the Sun is vertically parked on the nighttime line while its horizontal position continues to represent its astronomical azimuth progression.

Simulator Verification

----------------------

The development simulator remains available through:

?dev

The simulator uses the same celestial service and formatter as the normal application.

Testing was performed at the critical transition points around:

- Sunset −2 minutes

- Sunset −1 minute

- Sunset

- Sunset +1 minute

- Sunset +2 minutes

- Midnight

- Sunrise −2 minutes

- Sunrise −1 minute

- Sunrise

The simulator was also used to compare summer and winter solstice behavior.

Result

------

The celestial display now provides a consistent astronomical horizontal coordinate system during daylight and an appropriate projected representation of the Sun's actual below-horizon azimuth during nighttime.

The previously observed artificial daytime reversal has been eliminated.

The previously observed winter nighttime wraparound, in which the Sun disappeared off the right side of the display and reappeared on the left, has also been eliminated.

The implementation is considered stable and accepted for the current version of the application.

---

## Status**

Accepted

# DJ0015 — Dashboard, Sky View, and Forecasts

**Date:** 2026-12-03

**Dashboard build:** `2026-12-03.25`

## Sky View and dashboard controls

- Temperature and UV moved to compact circular gauges on the left. The UV gauge uses the estimated clear-sky maximum for the location and date as its scale and marks the day's forecast maximum on the gauge. Feels-like temperature and relative humidity moved to the Air section.
- The horizon sits low in Sky View to leave room for the celestial paths, and live sky rendering ends at the horizon. Sun and Moon rise/set times are positioned near their path endpoints below the nighttime tracks so the labels leave room for the discs. The Moon display uses the phase graphic and omits the illumination percentage and below-horizon caption.
- Each daytime arc ends one visible disc radius above the horizon, so the bottom edge of the disc touches the line at the endpoint. The Sun's solid disc has a 12 px radius, with the glow and rays drawn separately. The Moon retains its 34 px phase image and uses about 12.6 px of clearance based on the visible disc inside the transparent image.
- The renderer calculates rise and set from the current astronomical state, including when the dashboard first opens during a crossing. Both discs take three minutes to cross. At rise, the lower edge clears the horizon at the listed time. At set, the lower edge touches the horizon at the listed time and the disc descends over the following three minutes. The Sun's rays remain visible during the minute before sunrise and the minute after sunset. Sky View redraws more often near both solar and lunar crossings.
- The compact Sky conditions disclosure and refresh icon sit above current conditions, which sit immediately above Sky View. Live Sky is enabled from Settings. The controls inherit the sky background, with light or dark-blue text treatments and shadows chosen for legibility through changing sky colours.
- Coastal fog, mist or risk appears with current conditions when indicated. Visibility is shown by default, and the next six hours' rain chance appears there when any forecast value is above zero. The dashboard build number sits with the illustrative-sky and data attributions in the footer.

## Air and Sea readings

- **Air** groups current temperature, the daily low–high range, feels-like temperature, RH and forecast sunshine duration. The wind pane combines speed, gusts, and the direction wind comes from using an arrow, a 16-point compass abbreviation and degrees.
- **Air quality** shows the European AQI from Open-Meteo and Copernicus CAMS. A **Details** disclosure contains PM2.5, PM10 and dust concentrations. Source attribution sits in the dashboard footer.
- **Pressure** shows sea-level pressure in hPa, inHg or mmHg, as selected in Settings. The three-hour tendency uses up, down or steady arrows. The amount is shown for a rise or fall.
- **Sea** groups water temperature and current speed and direction, with the current explicitly labelled as moving *towards* its bearing. The surf pane includes wave height, period and bearing, plus primary swell and wind-wave readings. Bearings use arrows, compass abbreviations and degrees.
- The tide pane shows current height, rising or falling tendency, and the preceding and following high or low with local times and heights. It interpolates the current level between hourly marine samples and estimates turning points from that series using an approximate Portuguese Hydrographic Zero offset.

## Forecast charts

- The dashboard gained Atmosphere, Rain and Sea charts. The Rain chart, between the other two, pairs precipitation probability with forecast precipitation amount. Each chart has independently selectable series, two labelled vertical scales and a collapse control that keeps its title visible. Chart values and labels follow the applicable unit settings.
- A shared selector shows one through seven days, with controls that shift the window in one-day steps as far as the data allows. The date range and current-time reference stay tied to mainland Portugal time. Multi-day views show several local times where space permits, with diagonal labels on narrow screens.
- Hovering or touching the plot curves synchronizes the timestamp, cursor and tooltip across the open charts. Touching elsewhere dismisses them. The Atmosphere tooltip starts with the predicted conditions and leaves precipitation probability to the Rain chart.
- Forecast condition icons sit above the Atmosphere plot, beneath the legend, with small wind-direction arrows below them. Nighttime icons indicate conditions without depicting lunar phase.

## Refresh, warnings, and display preferences

- The refresh icon checks weather, marine and air-quality data. The compact status distinguishes a successful check, an unchanged weather-model timestamp, retained data and unavailable data. It reports when the marine refresh recalculates tide estimates.
- Weather freshness depends on both the age of the fetch and the provider's valid time. The scheduler checks when cached weather reaches its stale boundary and uses a retry delay after failures. An older model timestamp can still produce a stale reading after a successful check.
- IPMA warnings are checked every ten minutes while the dashboard is visible. The current beach catalogue maps to Lisboa (LSB). The dashboard distinguishes active and upcoming district warnings and links to the official warning page.
- **Dashboard readings** in Settings offers individual checkboxes and an **All** checkbox for each pane. The group checkbox indicates partial selection. Clearing every reading hides the pane, including Sky View, and enabling a reading restores it. Choices persist in local settings. Sky conditions remains a dashboard disclosure outside this list. Dashboard updates continue when Sky View is hidden.

## Celestial simulator

- Open `/?dev`, select a beach and date, and choose **Play sunrise**, **Play sunset**, **Play moonrise**, or **Play moonset** beneath Sky View. Each sequence runs at 4× speed and shows the full crossing. Rise previews run from four simulated minutes before the event until two minutes after it. Set previews run from two minutes before until four minutes after. Use **Pause** to inspect a frame or select the event again to replay it.
- Playback feeds the simulated instant directly into the same renderer used by the dashboard. The simulator reports when a sequence starts or finishes, when Sky View is unavailable, or when the date has no matching event.

## Deferred

- The localized classic text forecast remains deferred. Current conditions can open a forecast dialog when text is available, and a beach-area forecast provider is still pending.

## Verification

Today's code changes updated the weather service, weather request, environment-context and sky preview checks. Settings checks covered selection state, persistence and pane visibility across all nine categories. Celestial checks verified the raised arc endpoints, all four playback sequences, sunset rays and Pause. The reported sunset playback failure could not be reproduced in the automated checks. Browser playback and live horizon transitions remain unverified for build `2026-12-03.23`.

# Dashboard decisions on 6 December 2026

- **Pressure.** Use a fixed hPa scale and one hourly model reference for the gauge, tendency, and histograms. Preserve the true signed change in the per-bar tooltip across display units and overflow. Keep interval times in the accessible labels. [Pressure handoff](Praias_de_Portugal_Pressure_Panel_Handoff.md)
- **Clouds and condition codes.** Change the whole current cloud and code group together and require the same valid instant as Best Match. Retain the primary group when the optional request fails, and name the chosen model in Cloud cover details. [Weather service contract](weather-service-contract.md#current-cloud-source-change--6-december-2026)
- **Celestial popovers.** Keep focusable controls outside the redrawn SVG and use the exact Sky View instant for their readings. Give each body its own saved selection and use a shared chooser for overlapping targets. Treat the Sun’s tropical Zodiac sign and its astronomical constellation as distinct fields. [Celestial popover handoff](Praias_de_Portugal_Astronomical_Sky_View.md#sun-and-moon)
- **Navigation.** Give the three icon controls equal touch targets. Let the text-size slider shorten and wrap based on available space while remaining right-aligned. [Navigation](application-navigation.md#primary-navigation-controls)

The [day’s change record](archive/dashboard-checkpoints.md#dashboard-changes--6-december-2026) lists the commits and remaining acceptance checks.

# DJ0016 — One beach identity across catalogue and discovery

**Implemented** · Identity migration. Expansion and richer attribute records are staged.

PraiasPortugal helps residents and visitors answer which beach to visit and when. Keep the directory small enough to browse on a phone while allowing facilities, accessibility, maps and authoritative environmental data to be added incrementally.

Give every accepted independently selectable named beach or section a permanent ID. The regular catalogue preserves all 35 legacy selections through a slug-to-UUID crosswalk and contains 173 beaches in 47 areas. Areas serve browse geography. Annual bathing-water designations, APA monitoring points, representative beach pins, public/vehicle entrances, water bodies and tide assignments are separate relationships. A shared designation or polygon cannot settle identity on its own. A seasonal omission or corrected pin does not retire an identity.

Build from a reviewed registry with source evidence and reproducible snapshots. Keep the 364-code/454-site 2026 mainland baseline as evidence. Group careful reviews by coast and municipality. The 116-pin batch (111 approvals, five corrections) has been integrated into the default catalogue. Quebrada stays in review. Preserve the Marbelo site/sample and Tróia section questions. Use verified local sources and shoreline evidence to resolve pin roles. Record attribute assertions with scope, date, validity and provenance, and keep unknown facts explicit. [Catalogue handoff](Mainland_Catalogue_Expansion_and_Attributes.md) · [Catalogue data contract](Mainland_Beach_Catalogue_Data_Contract.md) · [Baseline and migration evidence](archive/catalogue-baseline.md)

# DJ0017 — Provider data and display have separate owners

**Implemented.**

The data manager acquires weather under one selected-beach identity and coordinate pair. Same-key requests join, changes invalidate prior generations, and the display guards against late results. Freshness uses both observation/model validity and retrieval time. Matching stale data can remain until expiry, with retry owned by the scheduler. No formatting, local clock update, or passive map movement starts a weather fetch. Normalized numeric units and direction semantics survive until presentation. Temperature endpoints follow the selected temperature unit, tide height stays distinct from wave height, and current bearing is a direction *toward*.

Use the complete time-aligned ECMWF cloud and condition-code group or the complete Best Match fallback. Normalize unknown optionals without discarding useful valid readings. Pressure and its tendency and histograms use one hourly Best Match sea-level reference, fixed hPa calculation bounds and the selected display unit. Persistent preferences (including language, text size, per-body readings and favourites) are distinct from chart cursors, popovers and request state. The header uses accessible equally sized icon controls, and parent layout owns responsive composition. [Weather contract](weather-service-contract.md) · [Pressure panel](Praias_de_Portugal_Pressure_Panel_Handoff.md) · [Architecture](architecture.md) · [Development rules](development-rules.md)

# DJ0018 — One astronomical clock and separate weather visuals

**Implemented.** Physical iPhone visual and performance checks remain open.

Use the selected beach and resolved Lisbon instant for Sun, Moon, planets, stars, constellation lines and popovers. Keep provider validity times immutable. The simulator feeds the same astronomy path. Rise/set labels and coordinates agree across midnight, daylight-saving changes and browser zones. Use the same altitude mapping for the Moon disc and its arc. Keep the enlarged-disc horizon transition and separate below-horizon tracks. Sun and Moon upper/lower meridian readouts switch at their own horizon crossings, independent of any proposed tide interval method.

Retain the **250°** south-centred window and grow upward only for an in-frame planet that needs extra height. Put above-horizon planets in view after sunset. Marker positions stay astronomical, with matching colour symbols and magnitude-scaled visibility. Draw stars from HYG with magnitude, colour index, twilight and density controls. Thin optional Stellarium Modern lines use the same positions and clip at the viewport. The weather scene sits behind the celestial layer and does not add decorative stars.

Live Sky, planets and stars default on. Constellation lines default off. Normal density and Composite clouds are the defaults. Animation respects reduced motion and saved choices. Keep clouds' independent low, mid and high cover, desktop patches and cached phone tiles. Proposed phone drift or palette changes require visual comparison. [Sky View](Praias_de_Portugal_Astronomical_Sky_View.md) · [Location and clock](environment-context.md) · [Sky review evidence](archive/sky-review-evidence.md)

# DJ0019 — Planet popovers and telescope previews

**Implemented.**

Use the existing popover with persistent accessible moving targets and an overlap chooser. Sun and Moon maintain independent readings. Tropical sign and astronomical constellation are separate values. For planets show the rise and set of the current pass in Lisbon time, with time before the short date when an event crosses midnight. The separate planet list below the panel was removed.

The expandable telescope view uses locally bundled maps, phase and solar direction. Saturn's opening, tilt, textured rings and planetary shadow follow the selected instant. Jupiter has a separate, labelled moon diagram with enlarged dots. Preserve the compact panel by drawing the high-resolution globes only when expanded. Detailed planetary images remain simulations from representative data. [Sky View and telescope notes](Praias_de_Portugal_Astronomical_Sky_View.md#telescope-view) · [Texture credits](../assets/astronomy/planets/README.md)

# DJ0020 — Qualify tide timing, height and transfer separately

**Current** · Marine estimate. Harmonic and lunitidal production work is proposed.

The current tide pane estimates events from hourly marine sea-level data. Finer interpolation alone did not resolve the reference-port timing differences. In the TICON-4 pilot, the historical Cascais and Peniche records had mean absolute differences of roughly 0.7–3.2 minutes against the official same-week predicted events, versus 28–33 minutes for the current model in that test. This is station event-time evidence. Observations, transfer to a beach, absolute height datum, geographic coverage and source reuse each need separate qualification.

Propose reviewed per-beach assignments to one qualified local or reference model. Distinguish documented corrections, named reference estimates and unsupported locations. Generate versioned UTC events ahead of time, with source, coverage and fallback. Avoid distance-based timing shifts. Defer height delivery until datum is qualified and preserve discovery when tides are unsupported. For lunitidal intervals define whether the preceding upper transit or an explicitly identified upper/lower transit is used, match the longitude to the prediction location, and validate astronomy independently. The conditional M2-derived mean is a different quantity. [Tide production proposal](Tide_Production_Implementation_Plan.md) · [Measured and scientific evidence](archive/tide-research.md)

# DJ0021 — One finder selection, map and filter model

**Implemented** · Browse and favourites. Shared map, expanded finder modes and routing are proposed.

Use one canonical beach-selection action across browse, favourites, recents and the future map. Keep marker preview separate from changing the Dashboard beach. The proposed map preserves layers, viewport and filters on return and reuses Atmora only after establishing a controlled lifecycle. Automatic defaults should leave manual layer choices intact. Current imagery and movie history have separate loading priorities. A cloud-only overlay needs suitable products or an aligned mask.

Filters use Include, Indifferent and Exclude with explicit unknown evidence and optional uncertain results. Apply time-sensitive designations and schedules at the planned visit time. Keep direct distance, road distance and travel time separate. Use verified access points, explicit origin and bounded matrix requests. The OSRM experiment established feasibility on 35 destinations, with provider terms, accuracy and coverage still open. [Finder and routing plan](Mainland_Beach_Discovery_and_Tide_Plan.md) · [Catalogue contract](Mainland_Beach_Catalogue_Data_Contract.md)

# DJ0022 — Distinguish observations, forecasts and illustrative weather

**Implemented** · Warning and lightning dashboard display. Station and radar studies are isolated.

Warnings use district coverage and active/upcoming time windows. Lightning counts use fresh observable detections within a radius/lookback and distinguish an empty fresh sample from stale, missing or unsupported data. The normal Dashboard uses Luso Meteo’s IPMA-derived snapshot. The local IPMA collector remains a development path. A future map should share one observation owner and compare strike timestamps to the actual radar frame for playback. [Lightning plan](Lightning_Integration_Plan.md)

Coastal stations are point observations. Distance from a mapped shoreline is separate from representativeness for a beach. Sensor capability, observation freshness and denominator for completeness must be explicit. The OPERA diagnostic keeps observation time, publication delay, undetect and no-data separate. Global advection improved over persistence in one held-out Paris sequence, with local vectors still a comparison. Portuguese wet events, independent replay and longer-horizon skill are open, and the companion sequence is external to this repo. [Station evaluation](archive/coastal-stations-evaluation.md) · [Radar handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md) · [Source index](data-sources.md)

# DJ0023 — Explore the sky without permanent labels

**Proposed.**

The Live Sky time scrubber is implemented. Its **Now** position resumes live readings, and forecast positions update the sky, temperature and UV for the selected hour. Midnight and DST remain part of the review whenever the clock or preview changes. [Live Sky scrubber](Praias_de_Portugal_Astronomical_Sky_View.md#live-sky-weather-renderer)

Bright-star identification could use the closest visible HYG position on hover or touch and show a common name or catalogue ID, magnitude and current direction. Keep the field unlabeled at rest and avoid hundreds of tab stops. Give existing celestial controls priority wherever targets overlap. Compass ticks, Jovian moon labels and Saturn zoom are additional refinements. [Sky View proposals](Praias_de_Portugal_Astronomical_Sky_View.md#proposed-improvements)

# DJ0024 — Stage Atmospheric within Live Sky

**Checkpoints 0–2 accepted · Checkpoint 3 in progress.**

Checkpoint 1 is recorded at `dce7395`. The approved Checkpoint 2 baseline is `31e2f4b` plus `a2c8e6e`, including forecast visibility and the −12° panel handoff. Both commits were already present when Checkpoint 3 began. The full offline Edge suite passed at that baseline. The cloudless browser replay measured a maximum channel change of 1 across 0° and 0 across −12° after the fix. Second-order air scattering remains a possible later refinement.

Atmospheric (`atmospheric`, Atmosférico in Portuguese) uses the existing Enhanced cloud canvas, geometry, projection and motion. Classic remains the default. Settings and the celestial simulator expose the effective engine and any fallback reason. The stored choice survives fallback to Classic. A subsequent environment update can restore Atmospheric when the selected scene has usable cloud data and the renderer can draw it.

The existing regional feed is eligible under the same conditions for Atmospheric and Enhanced. The renderer reuses local cloud forecasts where regional support is unavailable. Cloud illumination and device performance review follow in later checkpoints. [Implementation handoff](Praias_LiveSky_Atmospheric_Implementation_Handoff.md) · [Horizon projection](LiveSky_Horizon_Projection_Handoff.md)

Atmospheric now renders a directional backdrop within the Sky View panel using the existing geometric solar angle and azimuth. The offline table uses the Phase II-E3 spherical gas and aerosol single-scattering calculation, a 21-band solar continuum, an approximate stratospheric ozone profile, and CIE XYZ. The browser interpolates relative radiance, applies one fixed exposure of 18 with luminance compression, and converts to sRGB. Forecast cloud cover controls a display blend with the existing palette. The blend also softens grazing angles and fades to the existing sky at astronomical night. Solar disk colour uses wavelength-dependent extinction and tangent attenuation near the existing apparent horizon. Disk size and position still come from the celestial renderer.

Optical properties are approximate. The default 550 nm aerosol optical depth is 0.12. Dry forecasts with usable visibility and low cloud cover can supply a bounded haze proxy between 0.06 and 0.30. Forecast preview and the simulator use hourly visibility from the displayed hour. Live Sky uses accepted current visibility at Now. Ozone and the sea-level molecular column are assumed. Missing cloud evidence keeps the existing backdrop. Cloud optical depths, observed AOD and ozone, refraction through the full optical paths, and atmospheric multiple scattering remain unresolved. Inspect the active parameters via `getLiveSkyAppearanceDiagnostics()`.

Rebuild with `python tools/build_atmospheric_sky.py <Phase-II-E3.zip> src/js/atmosphericSkyTable.js`. The table builder extracts only the archived spectral, radiance, and spherical geometry modules to a temporary directory. Rebuilds report separate spectral quadrature and off-grid interpolation differences. The full offline browser runner accepts `--atmospheric-review-dir` to capture matched Classic, Enhanced, and Atmospheric scenes with a labelled synthetic forecast. [Table builder](../tools/build_atmospheric_sky.py) · [Browser runner](../tests/sky-preview-check.py)

The Atmospheric panel now uses the existing night fade to carry its civil-twilight display backing into the night palette between −6° and −18°. This removes the legacy −12° palette switch from that panel. The display fade preserves the spectral contribution, including the rapid falloff in directly illuminated, singly scattered light after sunset. Adding diffuse light scattered a second time by air and aerosols is a separate numerical refinement. Phase II-E3 used diffuse sky irradiance at cloud boundaries. It did not supply a validated atmospheric second-scattering solution for the observer. [Twilight browser checks](../tests/atmospheric_twilight_check.py)

### Checkpoint 3 handoff

The user approved cloud illumination work in Praias and requested a handoff after each update. Keep this section current with completed checks, results, open work, and the next action. Use the existing browser runner and archived fixtures. Keep changes local and stop for visual approval before Checkpoint 4.

The first slice is implemented locally in `src/js/atmosphericCloudLight.js` and the shared atlas shader. It uses the existing cloud positions and local solar geometry, continuous solar disk occultation, and Phase II-C/E3 gas column profiles on separate Sun-to-cloud and cloud-to-observer paths. The atlas and bounded shading caches are reused. The display uses three optical wavelengths and a square-root compression of direct light. The existing ambient and aerial colours remain illustrative. Forecast cloud cover and sprite opacity do not supply optical thickness.

The first slice is recorded at `5f30796`. The complete offline Edge run passed with all 37 fixtures, the 8 archived satellite scans, 6 archived wind columns, frozen ICON bundle, and the Checkpoint 2 colour and continuity tests. At observer solar elevation −2° and 10 km range, the 1.2 km representative had 0% of the solar disk visible and the 8.5 km representative had 100% visible through attenuating gas. The controlled opacity sample remained 181 in both cases. Desktop scrub and animation frame interval p95 was about 16.8 ms in each mode. Scrubbing added zero mocked requests. Physical mobile measurements remain open.

Run `tests/sky-preview-check.py --directional-fixture <fixture.js> --wind-fixture <wind_icon.raw> --regional-bundle <mainland-portugal-v1.json> --atmospheric-review-dir <output>`. The workstation's fixture directory is `%TEMP%/praias-checkpoint0-e2669b3c041741c8992e82702ce58559`. It contains the two extracted fixtures and the published bundle taken from local ref `origin/livesky-data` at `b7902f8`. The capture folder `checkpoint3-direct` contains the matched production screenshots, timing measurements, and `cloud-light.json`.

The 19 December 16:30 MTG bank replay is reproducible with `--bank-review-dir <output>`. The projected footprint had 3,585 covered pixels and 3,141 alpha-equivalent pixels. The atlas texture reduced those to 3,266 and 1,426, and applying forecast/observation coverage opacity yielded 3,246 and 1,156. The selected cloud colours have no effect on canvas alpha. Moving the simulator Sun along its natural path against the frozen scan did not overlap its centre. In the separate labelled control with the actual SVG disk repositioned over 77% bank alpha, all 25 central screenshot pixels matched with the bank hidden, Enhanced and Atmospheric. The cloud canvas is behind the disk and does not attenuate it. The disk's gas-only tint and horizon clipping use their own paths. These controls do not reproduce the original live event.

The bank audit is recorded at `f2395f1`. The next slice adds the E3 atmosphere-to-cloud diffuse boundary integral in `src/js/atmosphericCloudDiffuseTable.js`. Rebuild it with `python tools/build_atmospheric_sky.py <Phase-II-E3.zip> src/js/atmosphericCloudDiffuseTable.js --cloud-diffuse`. It stores separate upper and lower gas-only irradiance in XYZ versus representative height, local solar angle, and aerosol proxy. Lower hemisphere quadrature is split at the Earth limb so it can resolve shallow sky rays without treating downward surface intersections as open air. The 4 × 6 angular result differed from 8 × 12 by up to 4.2% in upper and 10.8% in lower luminance across four sampled height/solar pairs and all four aerosol settings. These are quadrature differences within the model.

The Atmospheric shader adds the atlas response to the diffuse flux and direct sunlight separately. It applies gas transmission toward the observer once and includes an illustrative foreground colour term. The existing Sun-to-observer disk tint is independent. Cloud alpha, geometry and motion use the established renderer. A controlled diffuse-only sprite remained visible in shadow at the same alpha as its dark control. Cloud thickness, single-scattering albedo, and phase function remain unresolved. All 72 archived E3 geometries failed the slab eligibility check. Cloud fraction continues to control coverage without supplying an optical depth, and the slab lookup stays out of the operational path. The table covers representatives from 0.1 to 14 km and falls back to the first slice's ambient response outside that height domain.

The complete offline suite passed with `--bank-review-dir <output>` and `--atmospheric-review-dir <output>`. The new and prior frozen scenes have identical geometry, texture alpha and disk pixels. The approved Checkpoint 2 sky table rebuilt identically. Desktop p95 frame interval was 16.8 ms in both modes during animation and scrubbing, with zero new weather, marine or shared ICON requests. The workstation fixture directory above now contains `checkpoint3-bank-review.html`, `checkpoint3-bank-after`, `checkpoint3-diffuse`, and the quadrature diagnostics. Review the real app and matched scenes before Checkpoint 4. The original live event has not been reproduced. Real handheld performance, observed cloud optical properties, cloud attenuation between separate paths, and any eligibility-gated slab integration remain open.

### Checkpoint 3 solar and physical iPhone correction

The approved direct and diffuse cloud implementation remains at `5f30796` and `72de830`. Checkpoint 3 remains unapproved. At gas-only AOD 0.12, the previous tone-mapped solar disk was around RGB 153/77/0 at +2° and 1/0/0 at 0°. Rendering that as an opaque fill, then mixing in a small gold baseline, produced a dark silhouette even without a bank. Rays inherited that same dark fill. The legacy glow was a fixed 19-pixel circle at 12% opacity, with the parked marker group separately at 30%. The cloud canvas did not directly modify these values. The physical solar colour now contributes light over the scene through the existing disk footprint and horizon. Cloud sprite alpha supplies an illustrative observer-side transmission mask. It leaves independent cloud and atmosphere light paths untouched. The optional faint outline and rays are position cues, and the spectral backdrop still supplies the aureole.

Phone follow-up is pending on the actual device. The independent spectral backdrop was tied to the cloud atlas status, so a failed texture could force Classic visuals even with valid forecast inputs. The corrective path keeps the spectral backdrop when it can render and leaves the cloud engine's fallback status explicit. Use the existing local app on the phone with `?dev`, scrub to the grey hour, and tap **Show Sky diagnostics**. It reports loaded asset releases, forecast hour and visibility, aerosol proxy, effective cloud engine, and backdrop size, opacity, and colour. Compare with desktop for the same beach, instant, and revision. The offline runner writes `solar-and-phone.json` and a matched phone-sized Edge capture under `checkpoint3-solar`. Edge emulation does not establish a Safari or physical-device result.

The full offline suite passed with the archived bank and all 37 normal fixtures. Controlled disk coverage produced visual transmission 1, 0.5, and 0, with no opaque output for the blocked half. The 428 × 926 viewport with device scale 3 started fresh and scrubbed to the same frozen November forecast hour as desktop. Both used 35 km visibility and yielded the same upper backdrop sample RGB 84/111/150. Injected atlas failure preserved the spectral backdrop while reporting Classic cloud fallback. The disk samples cloud colour only where projected sprite bounds intersect its footprint, and it coalesces fast scrub updates to the cloud paint cadence. Final Edge p95 was 16.8 ms during animation and about 16.7 ms during Atmospheric scrubbing, with no new requests. Request the device report before treating the physical iPhone symptom as resolved or advancing the checkpoint.

### Checkpoint 3 iPhone colour comparison

The reported iPhone hour is 24 December 2026 at 15:49:03 Lisbon time, instant 1798127343000. All five reported asset release identifiers match `7095f45`. That report did not include release identifiers for acquisition, shared state, or spectral tables, and did not verify cached asset bytes. It shows Atmospheric effective and the corrected 41.78 km forecast visibility setting AOD to 0.06. The matched production replay uses coordinates inferred by inverting the reported solar geometry, because the old report did not record the GPS coordinates. It reproduces 13.156393° elevation, 224.716818° azimuth, relative zenith Y 0.004929599, and raw canvas RGB 63/89/123 at pixel (5,5) in desktop and phone-sized Edge. The 428 × 815, DPR 3 replay matches the physical report's 382 × 290 CSS backdrop size.

At that sample, the table-interpolated relative XYZ is approximately 0.00445/0.00473/0.00762. Exposure 18 and tone mapping produce spectral sRGB 67/80/98. The 82% spectral and 18% legacy blend produces 63/89/123. The legacy palette alone is 46/131/240 at the same normalized height. It supplies more blue to the blend. The respective display luminances are 0.096 and 0.231, a luminance contrast ratio of 1.92:1. The approximate CIE76 difference is 45, or 43 after the existing full-protanopia simulation. At the same screen row, the page's actual fixed viewport gradient has a different coordinate from the Sky View. The surrounding gradient and translucent tiles retain the legacy palette, while Sky View renders directional spectral colour. This explains a substantial difference even before Safari compositing. Night weight and dusk fraction are both expected to be 1 in daylight. Cloud cover 6% leaves the nominal spectral blend at 0.82.

The report's `upperRGB` is an sRGB canvas readback after the baked palette blend and before CSS. In the 428-pixel Edge layout, a gauge overlays that screen location. At unobstructed middle and side samples, the Edge composite matches the canvas, and the same frame's solar disk changes the near-Sun screenshot sample. No physical screenshot pixels are available yet. The `?dev` panel now displays matching CSS and canvas swatches, native and scaled backdrop copies, the real live composite, the application gradient and the modeled dashboard-tile composite. Temporary layer isolation controls and exported samples record the remaining on-device comparison without changing normal rendering. Reproduce with the existing offline browser runner and `--atmospheric-review-dir`. Its `iphone-exact` directory contains matched screenshots and `reproduction.json`.

No evidence currently supports changing the scattering, exposure, or desktop palette. Pending physical check: open the updated local build with `?dev`, reproduce the hour, open **Show Sky diagnostics**, compare the two swatches and both backdrop sizes, then isolate decorations and the weather layers in the real Sky View. Send a panel screenshot and updated JSON if they still differ. Later, an Atmospheric-specific representative gradient for the shared app is a separate architecture decision. It would need to feed the same gradient to the dashboard contrast and halo model and be reviewed for translucent and expanded tiles before approval.

Verification completed locally. The frozen bank capture now pauses the existing solar timer during its screenshot control and restores it afterwards. The full Edge suite passed with 37 fixtures, the archived bank, all atmospheric checks, and 16.8 ms p95 animation and scrub frame intervals in both engines. The exact-hour follow-up passed with clouds enabled and disabled, identical backdrop RGB, and matched raw versus isolated Edge screenshot samples. Detailed outputs are in `%TEMP%/praias-checkpoint0-e2669b3c041741c8992e82702ce58559/checkpoint3-iphone-exact`. Checkpoint 3 remains open for physical iPhone confirmation.
