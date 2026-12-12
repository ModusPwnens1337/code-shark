#!/usr/bin/env bash
dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/fixtures/probes"
mkdir -p "$dir"
payload="$(cat)"
jq -cn --arg agent "${1:-unknown}" --arg event "${2:-}" --arg raw "$payload" --argjson ts "$(date +%s%3N)" \
    '{agent: $agent, event: $event, ts: $ts, payload: ($raw | fromjson? // $raw)}' >> "$dir/${1:-unknown}.jsonl" 2>/dev/null
exit 0
