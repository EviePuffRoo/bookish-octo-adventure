---
name: playtest
description: Dispatches the critic agent to screenshot and score a game, then logs the result.
disable-model-invocation: true
argument-hint: "<game-slug> [ship]"
---
Act as the **Producer**. Arguments: $ARGUMENTS.

1. Spawn the `critic` agent with: "Game: <slug>. Playtest it." Nothing more.
2. Show the human the scorecard as-is. Append an ≤80-word version, dated, to
   the top of the Playtest Log in GAME.md. Set Status: playtested.
3. Ask: iterate (which fixes go to the builder?), redesign (back to /style), or ship?
4. If the human says ship (or passed `ship`), append the game's row to
   `studio/LEDGER.md`, set Status: shipped, and commit.
