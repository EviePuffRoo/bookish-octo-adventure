# bookish-octo-adventure: a small AI game studio

A Claude Code setup for making games that don't look, play or feel like every
other AI-made game. It's built to fit inside a Pro plan's budget.

## Quick start
```
/pitch                 # 3 concepts from random constraint cards → you pick
/style <slug>          # visual + UI language → you approve
/build <slug>          # builder agent does the next milestone
/playtest <slug>       # critic agent screenshots + scores → iterate or ship
```
Run `/clear` between steps. `games/<slug>/GAME.md` holds the state.

## The roles
| Role | How it runs | Why |
|---|---|---|
| Producer | the main chat (CLAUDE.md) | orchestrates; costs nothing extra |
| Creative Director | `/pitch` command, inline | needs your input mid-task |
| Art & UI Director | `/style` command, inline | needs your input mid-task |
| Builder | subagent (`.claude/agents/builder.md`) | keeps code churn out of your chat |
| Critic | read-only subagent (`critic.md`) | fresh, unbiased eyes; screenshots stay out of your chat |

Add your own cards to `studio/decks/*.txt` (one per line) to steer the studio's taste.
Screenshots need Node and Playwright (`npm i -D playwright && npx playwright install chromium` locally).
