#!/usr/bin/env bash
set -euo pipefail
node --check server.js
node --check report-lib.js
