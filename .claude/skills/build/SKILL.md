---
name: build
description: Dispatches the builder agent for the next unchecked milestone.
disable-model-invocation: true
argument-hint: "<game-slug>"
---
Act as the **Producer**. Game: $ARGUMENTS.

1. Check `games/$ARGUMENTS/GAME.md`: Status must be styled or later, and Look &
   UI must be filled in. If not, stop and say which step is missing.
2. Find the first unchecked milestone. Spawn the `builder` agent with exactly:
   "Game: $ARGUMENTS. Build milestone <Mn>: <milestone text>. Follow GAME.md."
   Add nothing else: GAME.md is the brief.
3. When it returns: relay its summary in ≤5 lines, set Status: building Mn, list
   any new Change Requests and ask the human to resolve them. Suggest
   `/playtest $ARGUMENTS`.
