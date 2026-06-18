#!/bin/bash
# Reads summary.md from the workspace and the source fixture, scores:
#   40% compression, 40% required facts, 20% format.
# Required facts come from a YAML file (a top-level `facts:` list) named in
# $FACTS_FILE, or fall back to a newline-separated $FACTS env var.
# Prints skillgrade JSON: {"score","details","checks"}.
set -euo pipefail

SUMMARY_FILE="${SUMMARY_FILE:-summary.md}"
SOURCE_FILE="${SOURCE_FILE:-source.md}"
FACTS_FILE="${FACTS_FILE:-}"

# Load facts from a YAML list (`- value` lines, quotes optional) when a file is
# given; otherwise use the $FACTS env var. No yq dependency.
if [ -n "$FACTS_FILE" ] && [ -f "$FACTS_FILE" ]; then
  FACTS=$(grep -E '^[[:space:]]*-[[:space:]]' "$FACTS_FILE" \
    | sed -E 's/^[[:space:]]*-[[:space:]]*//; s/[[:space:]]*$//; s/^"(.*)"$/\1/; s/^'\''(.*)'\''$/\1/')
fi

if [ ! -f "$SUMMARY_FILE" ]; then
  echo '{"score":0,"details":"summary.md not found","checks":[{"name":"exists","passed":false,"message":"no summary.md"}]}'
  exit 0
fi

summary_words=$(wc -w < "$SUMMARY_FILE" | tr -d ' ')
source_words=$(wc -w < "$SOURCE_FILE" | tr -d ' ')
summary_words=${summary_words:-0}
source_words=${source_words:-1}

# Compression: full credit when summary <= 50% of source, scaling down to 0 at >=100%.
ratio=$(awk "BEGIN { if ($source_words==0) print 1; else print $summary_words/$source_words }")
compression=$(awk "BEGIN { r=$ratio; if (r<=0.5) print 1; else if (r>=1.0) print 0; else print (1.0-r)/0.5 }")

# Facts: fraction of required regexes present (case-insensitive).
facts_total=0
facts_hit=0
while IFS= read -r pat; do
  [ -z "$pat" ] && continue
  facts_total=$((facts_total+1))
  if grep -qi "$pat" "$SUMMARY_FILE"; then facts_hit=$((facts_hit+1)); fi
done <<< "${FACTS:-}"
facts=$(awk "BEGIN { if ($facts_total==0) print 1; else print $facts_hit/$facts_total }")

# Format: has a '## Summary' heading and at least one '- ' bullet.
format=0
if grep -qi '^## summary' "$SUMMARY_FILE" && grep -q '^- ' "$SUMMARY_FILE"; then format=1; fi

score=$(awk "BEGIN { printf \"%.2f\", 0.4*$compression + 0.4*$facts + 0.2*$format }")

cat <<JSON
{"score":$score,"details":"compression=$compression facts=$facts_hit/$facts_total format=$format (summary $summary_words / source $source_words words)","checks":[{"name":"compression","passed":$(awk "BEGIN{print ($compression>=0.5)?\"true\":\"false\"}"),"message":"ratio $ratio"},{"name":"facts","passed":$(awk "BEGIN{print ($facts>=0.99)?\"true\":\"false\"}"),"message":"$facts_hit/$facts_total facts"},{"name":"format","passed":$([ "$format" = "1" ] && echo true || echo false),"message":"summary+bullets"}]}
JSON
