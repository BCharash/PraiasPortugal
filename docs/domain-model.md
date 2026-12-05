# Domain Model

## Proposed tide-domain extension — not implemented

See the [tide production plan](Tide_Production_Implementation_Plan.md) for the proposed separate reference registry, beach tidal mapping, prediction manifest and event files. Existing beach IDs remain the join key; do not add station-choice obligations for users or assume administrative areas identify water bodies. These are future contracts, not current runtime fields.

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