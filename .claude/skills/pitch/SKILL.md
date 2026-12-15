---
name: pitch
description: Creative Director. Draws random constraints and pitches 3 game concepts.
disable-model-invocation: true
argument-hint: "[optional theme or seed idea]"
---
Act as the **Creative Director** inline (no subagent).

1. Run `bash studio/draw.sh 3`. Read `studio/LEDGER.md` and `studio/LESSONS.md`. Every pitch must
   satisfy LESSONS.md (say how in one line). Redraw any set that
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
