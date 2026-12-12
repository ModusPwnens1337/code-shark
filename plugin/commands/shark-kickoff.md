---
description: Kick off a ticket or idea while Code Shark watches, ending with a treasure map of the files to change
argument-hint: <task ID from your tracker, or a description of the work>
---

# Shark kickoff

Kick off: $ARGUMENTS

Code Shark (usually http://localhost:7777) draws every tool call you make. The project's code is the reefs in its ocean, so reading the real code is what people watch. Work the way you normally would.

## 1. Read the task

- If the argument looks like a task ID (such as `PROJ-123` or `#42`) and a task tracker tool is connected (Jira, Linear, GitHub, ClickUp or another), read the task, its comments and attachments with it.
- If it looks like a task ID but no tracker tool is connected, ask the user to paste the task details and stop.
- Otherwise the argument is the task. If it is empty, ask what to kick off and stop.

## 2. Kick off

- If the project documents its own kickoff process, follow it through the plan review.
- Otherwise: find the code that runs today and its callers; look for prior art; ask the questions that would change the plan and stop for answers; write the plan to `plans/<slug>.md`; then have a fresh subagent review it.
- `<slug>` is the task ID in lowercase (`proj-123`), or a short hyphenated name for the work (`pet-profile`).

## 3. Draw the treasure map

Once the plan is written and reviewed, write `.codeshark/maps/<slug>.json` with the Write tool. Code Shark shows it as the end of the dive: flags on files to change, treasure chests where new files will go, and buoys on risks.

```json
{
  "title": "Pet profile",
  "summary": "One or two plain sentences on what changes for the user.",
  "change": [{ "file": "src/pets/pets.service.ts", "why": "Adds the profile lookup" }],
  "create": [{ "file": "src/pets/PetProfile.vue", "why": "The new profile page" }],
  "risks": [{ "text": "Owner details must stay private", "file": "src/pets/pets.service.ts" }, "A risk with no single file"]
}
```

- Paths are relative to the project root. Files outside the folders Code Shark maps cannot be placed in the ocean.
- `change` lists files that exist today. `create` lists files the plan adds.
- Each `why` is one short line in plain words.
- Give a risk a `file` when it lives in one file, so its buoy sits next to it.
- Then check that Code Shark can read it: `curl -s http://localhost:7777/api/maps/<slug>`. An `error` in the reply says what to fix. Fix the file and check again.

## 4. Finish

Tell the user the treasure map is up in Code Shark and where the plan is. Do not write any code.
