#!/usr/bin/env bash
# Draws N random constraint sets (default 3). Real randomness on purpose:
# a model asked to "pick something random" keeps picking the same few things.
cd "$(dirname "$0")/decks" || exit 1
n=${1:-3}
pick() { local c; c=$(wc -l < "$1"); sed -n "$(( RANDOM % c + 1 ))p" "$1"; }
for i in $(seq 1 "$n"); do
  echo "SET $i"
  echo "  medium: $(pick medium.txt)"
  echo "  ui lives in: $(pick ui.txt)"
  echo "  core verb: $(pick verb.txt)"
  echo "  twist: $(pick twist.txt)"
  echo "  mood source: $(pick mood.txt)"
done
