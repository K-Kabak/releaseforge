# Release checklist

- [x] Public origin with license, issue tracking, atomic history and contribution guidance.
- [x] Disposable PostgreSQL starts, migrations repeat safely and deterministic fixtures run.
- [x] Membership boundaries, independent credentials and two-organization denials tested.
- [x] End-to-end delivery through server SDK, stale-edit conflict, rollback and kill switch verified.
- [x] Weighted decisions and real usage counters have automated coverage of the underlying decision pipeline.
- [x] Responsive navigation, theme changes and local browser screenshots.
- [x] Hosted workspace creation and example store connected with the runtime database role.
- [x] Documented limitations, reproduction steps and operational controls.

## Publication gate

[Issue #11](https://github.com/K-Kabak/releaseforge/issues/11) is the record of final SHA, CI run URLs, production deployment revisions, browser results and release URL. Tag the exact tested main commit only when every deployment and CI gate passes. Close the issue after comparing the published tag with the deployed Git revision.

A failing required check blocks the merge. The release issue records post-merge observations, branch SHA and public links.
