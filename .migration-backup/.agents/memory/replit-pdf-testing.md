---
name: Replit PDF testing
description: Environment-specific browser and timeout requirements discovered during import setup.
---

Use Nix-installed Chromium for PDF integration tests and allow 30 seconds per test.

**Why:** On Replit, the imported browser library had no downloaded browser, and
multi-PDF scenarios exceeded the default five-second test timeout even when the
system browser was configured. With system Chromium and a longer timeout, the
suite passed without application behavior changes.

**How to apply:** Export `CHROMIUM_PATH` from `command -v chromium` when invoking
tests outside the development launcher. Use sequential test files against an
isolated disposable database/schema, never the business-data schema.
