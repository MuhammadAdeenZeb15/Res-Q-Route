#!/bin/sh
cd "$(dirname "$0")" && echo "Open http://localhost:5500" && python3 -m http.server 5500
