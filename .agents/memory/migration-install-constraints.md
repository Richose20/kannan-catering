---
name: Migration install constraints
description: Non-obvious dependency constraints encountered while preserving the imported product.
---

Package firewall errors may arise from otherwise valid scaffold lockfiles.
Updating to the newest published package can then fail the minimum-release-age
policy; these are distinct constraints.

**Why:** A generated lockfile can reference a now-blocked release, while the
registry's newest release is still too recent for workspace installation.

**How to apply:** Preserve the firewall and release-age protections. Prefer a
safe, mature, compatible patch release, and only use a narrow transitive override
when the parent cannot supply a safe compatible resolution.
