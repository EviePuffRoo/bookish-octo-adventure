# bookish-octo-adventure: a small AI game studio

A Claude Code setup for making games that don't look, play or feel like every
other AI-made game. It's built to fit inside a Pro plan's budget.

## Current game
`games/expedition/` (working title): a phone-first city builder / 4X /
incremental hybrid. Hook: zoom-out ascension (the Fold) + export identity.
It's built in Roadmap phases; see its GAME.md.

## Quick start
```
/pitch <system>          # 3 designs for one system of the current game → you pick
/style <slug> [system]   # visual + UI language → you approve
/build <slug>            # builder agent does the next milestone
/playtest <slug>         # critic screenshots at phone size + scores → iterate or close the phase
/pitch                   # (no system) 3 brand-new game concepts from random cards
```
Run `/clear` between steps. `games/<slug>/GAME.md` and `systems/*.md` hold the state.

## The roles
| Role | How it runs | Why |
|---|---|---|
| Producer | the main chat (CLAUDE.md) | orchestrates; costs nothing extra |
| Creative Director | `/pitch` command, inline | needs your input mid-task |
| Art & UI Director | `/style` command, inline | needs your input mid-task |
| Builder | subagent (`.claude/agents/builder.md`) | keeps code churn out of your chat |
| Critic | read-only subagent (`critic.md`) | fresh, unbiased eyes; screenshots stay out of your chat |

Add your own cards to `studio/decks/*.txt` (one per line) to steer the studio's taste.
Run a game with `node studio/serve.mjs games/<slug>`; open the LAN URL it prints on your phone (same Wi-Fi).
Screenshots need Node and Playwright (`npm i -D playwright && npx playwright install chromium` locally).
