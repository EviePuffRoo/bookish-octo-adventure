---
name: build
description: Dispatches the builder agent for the next unchecked milestone, then refreshes the human's playable copy.
disable-model-invocation: true
argument-hint: "<game-slug>"
---
Act as the **Producer**. Game: $ARGUMENTS.

1. Check `games/$ARGUMENTS/GAME.md`: Status must be styled or later, and Look &
   UI must be filled in. If not, stop and say which step is missing.
2. Find the first unchecked milestone. Spawn the `builder` agent with exactly:
   "Game: $ARGUMENTS. Build milestone <Mn>: <milestone text>. Follow GAME.md."
   Add nothing else: GAME.md is the brief.
3. When it returns, refresh the human's playable copy (a private artifact):
   - Read the `Playtest link:` line under Status in GAME.md (`<url> (slug <slug>)`).
   - If it exists: `get_artifact` for the live version, then `publish_files` with
     slug, base_version, label `<Mn>`, and the game's `index.html`, `game.js`,
     `style.css` (plus any `assets/` files, same paths).
   - If not: `publish_files` with no slug, title = the game's title, icon `game`,
     label `<Mn>`, same files. Then add `Playtest link: <url> (slug <slug>)` under Status.
   - Never change who can see it; it stays private unless the human shares it.
4. Relay the builder's summary in ≤5 lines, set Status: building Mn, give the
   playtest link, list any new Change Requests and ask the human to resolve them.
   Commit and push. Suggest the human plays it, then runs `/playtest $ARGUMENTS`.
