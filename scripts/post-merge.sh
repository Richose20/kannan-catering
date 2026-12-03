#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm install --frozen-lockfile
# Existing catering data uses reviewed migrations. Never push or reset its
# schema automatically during dependency setup after a merge.
