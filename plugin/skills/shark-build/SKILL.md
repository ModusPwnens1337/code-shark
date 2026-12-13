---
name: shark-build
description: Build a kicked-off plan while Code Shark ticks off its treasure map. Use only when the user runs /shark-build or asks for a Code Shark build by name.
argument-hint: <slug> [which part of the plan to build]
---

# Shark build

Build the plan the user named after the skill name: a slug, then optionally which part to build.

Code Shark (usually http://localhost:7777) draws every tool call you make. Reading the treasure map opens it in map mode. Each file in the plan gets a green tick once you edit or create it. Any code edit the plan does not list gets an orange "unplanned" mark.

## 1. Load the plan and the map

- The first word is the slug. If it is missing, list `.codeshark/maps/*.json`, ask which one to build and stop.
- Read the plan at `<plans>/<slug>.md`, where `<plans>` is `plansFolder` from `.codeshark.json`, or `plans`.
- Read `.codeshark/maps/<slug>.json` with your file-reading tool. Reading it is what opens the map in Code Shark.
- If the plan or the map is missing, say which one and stop.
- If the user named a part of the plan (a subtask, a step or a PR), build only that part.

## 2. Check before writing code

- Read the agent instructions (AGENTS.md, CLAUDE.md, copilot-instructions.md or similar) for each repo you will change.
- Check each repo's branch. If it is on the default branch, ask the user before going on.
- If anything in the plan is marked as needing discussion, or the code no longer matches the plan, stop and ask.

## 3. Build

- Work through the plan in order, changing code with your file-editing tools, not shell commands. Code Shark only ticks off files changed that way.
- If a file outside the map needs to change, make the change and say why in your summary. Code Shark flags it as unplanned.
- If the plan turns out to be wrong, stop and say what changed. Do not quietly build something different.
- Run each repo's checks as you go.

## 4. Finish

- Tell the user what is done, which map files are still unticked and why, and anything unplanned.
- Do not review your own work here. Tell the user to run the shark-review skill with the slug in a new session when they are ready.
- Do not commit unless the user asks.
