#!/usr/bin/env bash
dir="${CODE_SHARK_SESSIONS:-$(cd "$(dirname "$0")/../.." && pwd)/sessions}"
mkdir -p "$dir" 2>/dev/null
input="$(cat)"
sid="$(jq -r '.session_id // "unknown"' <<<"$input" 2>/dev/null)"
jq -c --argjson ts "$(date +%s%3N)" '
  def tail: if type == "string" and length > 2000 then "…" + .[-1990:] else . end;
  del(.tool_input.content?, .last_assistant_message?)
  | if (.tool_response | type) == "object" then .tool_response |= (del(.originalFile) | if (.file | type) == "object" then del(.file.content) else . end) else . end
  | if (.tool_response | type) == "object" then .tool_response |= with_entries(if .key == "stdout" or .key == "stderr" then .value |= tail else . end) else . end
  | if has("error") then .error |= tail else . end
  | walk(if type == "string" and length > 2000 then .[0:2000] + "…[truncated]" else . end)
  | . + {ts: $ts}
' <<<"$input" >>"$dir/${sid:-unknown}.jsonl" 2>/dev/null
exit 0
