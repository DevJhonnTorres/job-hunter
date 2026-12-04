#!/usr/bin/env bash
# Daily run: cd into the repo and execute the pipeline. Schedule with cron or launchd.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data
npm start >> data/run.log 2>&1
