# Domain Model

## Proposed mainland catalogue and tide relationships

The [mainland delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md) proposes permanent internal registry IDs after the initial test-catalogue transition. Source identifiers, annual designations, access points, and attribute evidence link to those IDs. The [tide production plan](Tide_Production_Implementation_Plan.md) defines separate reference and mapping records joined by registry ID. Browse area and tidal water body are distinct relationships.

## Purpose

The domain model describes the core entities used by Praias de Portugal and the relationships between them.

The model separates geographic groupings, individual beaches, and environmental and beach-specific information so that each concept can evolve independently.

---

# Geographic Hierarchy

The application uses the following geographic hierarchy:

```text
Region
    │
    └── Municipality
            │
            └── Area
                    │
                    └── Beach
