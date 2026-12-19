#!/bin/bash
# Tell Bing (and the other IndexNow engines: Yandex, Seznam, Naver, Yep) that pages changed, so they re-read
# them within minutes instead of waiting for their next crawl. Bing's index feeds Copilot and ChatGPT search.
# The key is public by design: the engines fetch https://gablewalk.com/<key>.txt to confirm we own the site.
# Run after a merge that changes indexable pages:  bash tools/indexnow.sh            (every sitemap URL)
#                                                  bash tools/indexnow.sh / /about    (only these paths)
set -euo pipefail
cd "$(dirname "$0")/.."
key=$(ls coming-soon | grep -E '^[0-9a-f]{32}\.txt$' | head -1 | sed 's/\.txt$//')
[ -n "$key" ] || { echo "no IndexNow key file in coming-soon/"; exit 1; }
if [ $# -gt 0 ]; then urls=$(printf 'https://gablewalk.com%s\n' "$@"); else urls=$(grep -oE '<loc>[^<]+' coming-soon/sitemap.xml | sed 's/<loc>//'); fi
body=$(python3 -I -c 'import json,sys; k=sys.argv[1]; u=sys.argv[2].split(); print(json.dumps({"host":"gablewalk.com","key":k,"keyLocation":"https://gablewalk.com/"+k+".txt","urlList":u}))' "$key" "$urls")
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST https://api.indexnow.org/indexnow -H 'Content-Type: application/json; charset=utf-8' --data "$body")
echo "IndexNow: $(echo "$urls" | wc -l | tr -d ' ') URLs, HTTP $code (200 or 202 = accepted)"
[ "$code" = 200 ] || [ "$code" = 202 ]
