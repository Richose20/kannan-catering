---
name: Expo browser test scoping
description: Avoid false browser failures from retained Expo Router screens and animated native modals.
---
Scope browser selectors to the current Expo Router screen and wait for native modal transitions before interacting with their inputs. A nonzero element bounding box alone does not prove it belongs to the active screen.

**Why:** Browser checks encountered duplicate More tabs from retained routes. Immediate follow-up clicks during bottom-sheet animations also targeted stale inputs or controls outside the sheet viewport, causing harness failures even when normal navigation and persistence worked.

**How to apply:** Prefer the active screen or modal over the first matching label; inspect the rendered state when a selector times out. For numeric inputs, type characters individually rather than using a single fill operation, which can hide intermediate-state bugs. Keep application failures separate from automation failures and do not rerun an entire passing journey to correct a selector.
