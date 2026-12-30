---
name: shark-kickoff
description: Kick off a task while Code Shark watches, ending with a plan and a treasure map of the files to change. Use only when the user runs /shark-kickoff or asks for a Code Shark kickoff by name.
argument-hint: <task ID from your tracker, or a description of the work>
---

# Shark kickoff

Kick off the task the user named after the skill name: a task ID or a description of the work.

Code Shark (usually http://localhost:7777) draws every tool call you make. The project's code is the reefs in its ocean, so reading the real code is what people watch. Work the way you normally would.

## 1. Read the task

- First, look back over this session for earlier work: files you changed, or another treasure map you worked on. Go straight on if there is none, if it was for this same task, or if the user already said to carry on. Otherwise give the user this message and stop for an answer:

  > This session already has earlier work in it. The kickoff will run here, but Code Shark keeps the earlier trail and jellyfish, and the new map can show files changed earlier as done or unplanned. For a clean map, start a new session and run the kickoff there. Or tell me to carry on here.

- If it looks like a task ID (such as `PROJ-123` or `#42`) and a task tracker tool is connected (Jira, Linear, GitHub, ClickUp or another), read the task, its comments and attachments with it.
- If it looks like a task ID but no tracker tool is connected, ask the user to paste the task details and stop.
- If it is a description, that is the task. If it is too thin to plan from, ask for what is missing and stop.
- If nothing was given, ask what to kick off and stop.

## 2. Kick off

- Read `.codeshark.json` at the project root. If its `process.kickoff` names a file, follow that process through the plan review.
- Otherwise: find the code that runs today and its callers; look for prior art; ask the questions that would change the plan and stop for answers; write the plan to `<plans>/<slug>.md`; then have a fresh subagent review it if you can start one, or review it yourself in a separate pass.
- `<plans>` is `plansFolder` from `.codeshark.json`, or `plans`.
- `<slug>` is the task ID in lowercase (`proj-123`), or a short hyphenated name for the work (`pet-profile`).
- With no task ID, put the user's description at the top of the plan. No tracker holds it, and later sessions only see the plan.

## 3. Draw the treasure map

Once the plan is written and reviewed, create `.codeshark/maps/<slug>.json` with your file-writing tool. Code Shark shows it as the end of the dive: flags on files to change, treasure chests where new files will go, and buoys on risks.

```json
{
  "title": "Pet profile",
  "summary": "One or two plain sentences on what changes for the user.",
  "change": [{ "file": "src/pets/pets.service.ts", "why": "Adds the profile lookup" }],
  "create": [{ "file": "src/pets/PetProfile.vue", "why": "The new profile page" }],
  "risks": [{ "text": "Owner details must stay private", "file": "src/pets/pets.service.ts" }, "A risk with no single file"]
}
```

- Paths are relative to the project root.
- `change` lists files that exist today. `create` lists files the plan adds.
- Each `why` is one short line in plain words.
- Give a risk a `file` when it lives in one file, so its buoy sits next to it.
- Run `codeshark check <slug>` on its own, with no pipe or other commands. Fix anything it reports and check again. A map written from the shell does not show by itself: a passing check is what opens it.
- If that command is not available, use `curl -s http://localhost:7777/api/maps/<slug>`. That checks the map but does not open it, so the map must be saved with your file-writing tool.

## 4. Finish

Tell the user the treasure map is up in Code Shark and where the plan is. Do not write any code.
