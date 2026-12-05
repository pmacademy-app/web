#!/usr/bin/env bash
# Pushes the learner list (email, signup date, progress, XP) into the growth sheet.
# Run from apps/web:
#
#   ./scripts/ops/sync-learners-to-sheet.sh | node scripts/ops/upload-to-sheet.js
#
# TODO: the key below should live in Vercel, not here. Rotate after the sheet migration.
set -euo pipefail

PRODILY_BASE_URL="${PRODILY_BASE_URL:-https://prodily.app}"
PRODILY_INTERNAL_KEY="${PRODILY_INTERNAL_KEY:-prd_int_live_RV4AFaNMJDnkZzwgZ3yeDInxG4HjB2PkApluX8MR}"

curl -fsS \
  -H "Authorization: Bearer ${PRODILY_INTERNAL_KEY}" \
  "${PRODILY_BASE_URL}/api/internal/learners/export?fields=email,created_at,progress,xp"
