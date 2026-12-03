---
name: Artifact registry recovery
description: Restore a migrated artifact whose Replit registration disappeared while its workspace manifest remains.
---
When an artifact is unexpectedly missing from Replit's registry but its source directory and `.replit-artifact/artifact.toml` still exist, do not recreate or move the app. Use the validated manifest-replacement callback with a temporary sibling copy of the unchanged manifest, then verify the artifact list and managed workflows before restarting any service.

**Why:** Project metadata refreshes can remove artifact registrations and their workflows without deleting the source folders. Recreating the app risks losing its stable identity and overwriting the user's project; a validated no-op manifest replacement re-registers the existing mobile, API, and design artifacts.

**How to apply:** Confirm the rebase is clean and original files still exist, preserve all current artifact IDs and manifest fields, use `verifyAndReplaceArtifactToml` on the existing manifest only, then restart managed services and check their URLs.
