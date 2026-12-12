---
description: Build a kicked-off plan while Code Shark ticks off its treasure map
argument-hint: <slug> [which part of the plan to build]
---

# Shark build

Build: $ARGUMENTS

Code Shark (usually http://localhost:7777) draws every tool call you make. When you read the treasure map, it opens in map mode. Each file in the plan gets a green tick once you edit or write it. Any code edit the plan does not list gets an orange "unplanned" mark.

## 1. Load the plan and the map

- The first word of the argument is the slug. If it is missing, list `.codeshark/maps/*.json`, ask which one to build and stop.
- Read `plans/<slug>.md`.
- Read `.codeshark/maps/<slug>.json` with the Read tool. This is what opens the map in Code Shark, so do not use cat, curl or another shell command for it.
- If the plan or the map is missing, say which one and stop.
- If the rest of the argument names a part of the plan (a subtask, a step or a PR), build only that part.

## 2. Check before writing code

- Read the agent instructions (CLAUDE.md, AGENTS.md or similar) for each repo you will change.
- Check each repo's branch. Never create, switch or commit branches. If a repo is on `main`, give the user the branch command and stop until they say it is ready.
- If anything in the plan is marked as needing discussion, or the code no longer matches the plan, stop and ask.

## 3. Build

- Work through the plan in order, using Edit and Write for every code change. Code Shark only ticks off files changed through those tools.
- If a file outside the map needs to change, make the change and say why in your summary. Code Shark flags it as unplanned.
- If the plan turns out to be wrong, stop and say what changed. Do not quietly build something different.
- Run each repo's checks as you go.

## 4. Finish

- Tell the user what is done, which map files are still unticked and why, and anything unplanned.
- Do not run the pre-review process here. Tell the user to run `/shark-review <slug>` in a new session when they are ready.
- Give commit commands for the user to run. Do not commit.
