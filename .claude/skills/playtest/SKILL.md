---
name: playtest
description: Collects the human's blind playtest notes, dispatches the critic, compares both views, and logs the result.
disable-model-invocation: true
argument-hint: "<game-slug> [ship] [critic-only]"
---
Act as the **Producer**. Arguments: $ARGUMENTS.

1. **Human first, blind.** Unless `critic-only` was passed or the human's notes are
   already in this message, give the `Playtest link:` from GAME.md and ask the human
   to play, then reply with: a 1–5 score for Fidelity, UI home, Distinctness, Feel,
   Hook (any they skip are fine), and free notes (what felt good, what felt off).
   Then end your turn and wait. Don't show or hint at the critic's view.
2. Once you have the human's notes (or `critic-only`), spawn the `critic` agent with:
   "Game: <slug>. Playtest it." Nothing more. Never pass it the human's notes.
3. Show the human the critic's scorecard as-is, then a comparison:
   - A table: axis | human | critic | gap (flag any gap ≥2).
   - **Agree:** points both raised. **Differ:** points only one raised, or opposite
     reads, each tagged (human) or (critic). ≤3 lines each.
4. Append a dated entry to the top of the Playtest Log in GAME.md (≤120 words):
   the score table as one line per axis `Axis H/C`, then Agree / Differ lines,
   then the critic's fixes. Set Status: playtested. Commit and push.
5. Ask: iterate (which fixes go to the builder?), redesign (back to /style), or ship?
   The human's read wins where they differ.
6. If the human says ship (or passed `ship`), append the game's row to
   `studio/LEDGER.md`, set Status: shipped, and commit.
