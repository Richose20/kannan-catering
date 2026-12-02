---
name: Expo workspace type resolution
description: Diagnose missing React class component properties after pnpm SDK dependency alignment.
---
In a pnpm workspace, class-based Expo components can report missing React `props`, `state`, and lifecycle members when their dependency declarations cannot resolve React's type package, even while application imports resolve it correctly.

**Why:** During SDK upgrade verification, a frozen install removed stale hoisted links. Transitive declaration files then failed to resolve React types; the errors appeared across otherwise compatible Expo components. Native exports still succeeded.

**How to apply:** Check TypeScript resolution from the failing dependency declaration, not only the app's direct React dependency. Keep shared React versions aligned, make compatible type tooling visible at the workspace root when required, and verify using a frozen install. Do not rewrite the app's class-component consumers or hide the errors with type assertions.
