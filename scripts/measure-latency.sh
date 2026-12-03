#!/usr/bin/env bash
set -euo pipefail
: "${URL:?Set URL to the deployed HTTPS API origin}"
printf 'request,http_status,time_total_seconds\n'
for i in 1 2 3 4 5; do
  printf '%s,' "$i"
  curl --fail --silent --show-error --output /dev/null --write-out '%{http_code},%{time_total}\n' "${URL%/}/"
done
# Run after 15 minutes without traffic. Idle time alone does not prove a cold start.
