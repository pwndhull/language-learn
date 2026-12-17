#!/usr/bin/env bash
# Downloads and unpacks the Tatoeba files that scripts/import-tatoeba.mjs needs.
#
# Usage: scripts/download-tatoeba.sh <data-dir> <learn3> <native3> [<native3> ...] [--via <bridge3>]
#
# Examples:
#   scripts/download-tatoeba.sh data ita eng spa fra
#   scripts/download-tatoeba.sh data ita hin --via eng
#
# Codes are Tatoeba's three-letter codes (see "tatoeba" in src/course/languages.json).
# --via also fetches the bridge language's sentences and the learn->bridge and
# bridge->native links, for the importer's --via option. With --via, a missing
# direct learn-native links file is skipped with a note instead of failing.
set -euo pipefail

usage() { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

via=""
args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --via) [ $# -ge 2 ] || usage; via="$2"; shift 2 ;;
    --via=*) via="${1#--via=}"; shift ;;
    -h|--help) usage ;;
    *) args+=("$1"); shift ;;
  esac
done
[ "${#args[@]}" -ge 3 ] || usage
dir="${args[0]}"; learn="${args[1]}"; natives=("${args[@]:2}")

base="https://downloads.tatoeba.org/exports/per_language"
mkdir -p "$dir"

get() { # url, output file
  [ -f "$dir/$2" ] && return 0
  if curl -sSfL "$1" | bunzip2 2>/dev/null > "$dir/$2.tmp"; then
    mv "$dir/$2.tmp" "$dir/$2"
    echo "downloaded $2"
  else
    rm -f "$dir/$2.tmp"
    echo "could not download $1" >&2
    return 1
  fi
}

get "$base/$learn/${learn}_sentences_detailed.tsv.bz2" "${learn}_sentences_detailed.tsv"
if [ -n "$via" ]; then
  get "$base/$via/${via}_sentences_detailed.tsv.bz2" "${via}_sentences_detailed.tsv"
  get "$base/$learn/${learn}-${via}_links.tsv.bz2" "${learn}-${via}_links.tsv"
fi
for native in "${natives[@]}"; do
  get "$base/$native/${native}_sentences_detailed.tsv.bz2" "${native}_sentences_detailed.tsv"
  if [ -z "$via" ]; then
    get "$base/$learn/${learn}-${native}_links.tsv.bz2" "${learn}-${native}_links.tsv"
    continue
  fi
  get "$base/$learn/${learn}-${native}_links.tsv.bz2" "${learn}-${native}_links.tsv" ||
    echo "note: no direct ${learn}-${native} links; using ${via} only"
  [ "$native" = "$via" ] && continue
  get "$base/$via/${via}-${native}_links.tsv.bz2" "${via}-${native}_links.tsv"
done
