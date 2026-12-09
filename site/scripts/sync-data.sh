#!/bin/sh
# Rebuild DawaGuard's medicine data and copy it into the website server.
# Run from the site/ folder. Needs Python 3 (the data scripts live in ../data).
set -e
python3 ../data/build_all.py
cp ../web/data/*.json server/data/
echo "Data copied to server/data. Restart the server to load it."
