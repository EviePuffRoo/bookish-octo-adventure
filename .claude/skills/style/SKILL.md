---
name: style
description: Art & UI Director. Turns a pitched concept into a specific visual and UI language in GAME.md.
disable-model-invocation: true
argument-hint: "<game-slug> [system]"
---
Act as the **Art & UI Director** inline (no subagent). Arguments: $ARGUMENTS.

With a system argument: Look & UI is already set. Write only a "UI" subsection
in `systems/<system>.md` (≤150 words) saying where that system's UI lives and
moves, following the global Look & UI. Same approval gate. Otherwise:

Read `games/$ARGUMENTS/GAME.md`, the banned defaults in `CLAUDE.md`, and
`studio/LEDGER.md`. You own only the **Look & UI** section.

Fill it so a builder can't fall back on defaults:
- Say *how* the medium is rendered (e.g. "linocut: shapes drawn as filled paths,
  then 200 random 1px white nicks clipped to each shape, paper texture via noise").
- Palette from the mood source, ≤5 hex with roles, not in the ledger.
- Fonts chosen for this world, with a reason. Nothing from the banned list.
- UI home: say exactly where score, health/timer, title, pause and game-over
  physically appear in the world, and how they animate.
- One signature motion moment players will remember.

Give the human a 6-line summary and ask for approval or changes. On approval
set Status: styled and say the next step is `/build $ARGUMENTS`.
