#!/usr/bin/env bash
# Daily run: cd into the repo and execute the pipeline. Schedule with cron or launchd.
set -euo pipefail
# cron runs with a minimal PATH; add the usual Node locations (Homebrew, system).
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")/.."
mkdir -p data
npm start >> data/run.log 2>&1
