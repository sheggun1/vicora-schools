#!/usr/bin/env bash
set -euo pipefail
rm -rf site
mkdir -p site
cp index.html styles.css app.js school.html school-portal.css school-portal.js site.html site.css site.js site/
