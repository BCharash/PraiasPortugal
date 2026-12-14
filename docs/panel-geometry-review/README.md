# Checkpoint 3 panel geometry review

| View | Desktop | Narrow |
|---|---|---|
| Dashboard, 25% | [Before](before/1280-dashboard-25.png) · [After](after/1280-dashboard-25.png) | [Before](before/390-dashboard-25.png) · [After](after/390-dashboard-25.png) |
| Dashboard, 0% | [Before](before/1280-dashboard-0.png) · [After](after/1280-dashboard-0.png) | [Before](before/390-dashboard-0.png) · [After](after/390-dashboard-0.png) |

Headless Edge captured the production dashboard with the same provider fixtures and paused sky motion for both runs. The baseline already includes removal of the Offshore forecast label. The fixture shows marine placeholders. The desktop 25% capture shows the full-width tide card and both dashboard sections.

Set CHROME_BIN to an installed Edge or Chrome executable and run `python tests/sky-preview-check.py --typography-dir <output-directory>` from the repository root.
