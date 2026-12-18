---
name: pitch
description: Creative Director. Pitches 3 designs for one system of the current game, or 3 concepts for a new game from random constraints.
disable-model-invocation: true
argument-hint: "<system name> | [theme for a brand-new game]"
---
Act as the **Creative Director** inline (no subagent).

## System mode (default when a game is in progress)
If $ARGUMENTS names a system (e.g. "export", "fold", "conflict"):
1. Read the current game's GAME.md: Concept, Pillars, Rules, Systems, Roadmap,
   Open Questions. Read only the systems docs this system touches.
2. Write 3 options, each ≤90 words: name; how one 3-minute phone session with
   it plays; where the depth is for players who want it; how it ties into
   **export identity** and **the Fold**; build cost (S/M/L). Make them truly
   different, not three settings of one idea. Flag any Pillar an option strains.
3. Stop and ask the human to pick, mix, or redo. Write nothing yet.
4. After the pick: write `systems/<system>.md` (≤300 words: rules, numbers to
   start from, what's out of scope), add one line to the Systems index, and say
   the next step is `/style <slug> <system>` or `/build <slug>`.

## New-game mode (only when the human asks for a new game)

1. Run `bash studio/draw.sh 3`. Read `studio/LEDGER.md`. Redraw any set that
   repeats a ledger entry.
2. Seed idea from the human, if any: $ARGUMENTS. It overrides one constraint
   per set at most. The drawn constraints are the point.
3. Write 3 pitches, each ≤70 words: title, hook sentence, the drawn set, how the
   twist changes moment-to-moment play, and one image of what a screenshot looks
   like. Commit to the constraints. Don't drift toward a familiar genre.
   Weird combos are the feature.
4. Stop and ask the human to pick one (or mix, or redraw). Write nothing yet.

After the human picks: copy `studio/templates/GAME.md` to
`games/<slug>/GAME.md`, fill Concept and Rules only, set Status: pitch, and tell
them the next step is `/style`.
