---
name: shark-review
description: Review built work while Code Shark drops a jellyfish on each finding. Use only when the user runs /shark-review or asks for a Code Shark review by name.
argument-hint: <slug> [which part or PR to review] [review comments to include, pasted]
---

# Shark review

Review the work the user named after the skill name: a slug, then optionally which part or PR, and any review comments they pasted.

Code Shark (usually http://localhost:7777) draws every tool call you make. When you create a review file, each finding shows as a jellyfish on its file: red for must-fix, amber for a nit. A jellyfish swims away once its file is edited. Playwright test runs show their result on the Playwright dock.

## 1. Load the work

- The first word is the slug. If it is missing, list `.codeshark/maps/*.json`, ask which one to review and stop.
- Read the plan at `<plans>/<slug>.md` (`plansFolder` from `.codeshark.json`, or `plans`), then read `.codeshark/maps/<slug>.json` with your file-reading tool. Reading the map opens it in Code Shark.
- If the user named a part, subtask or PR, review only that part's diff. Otherwise review everything the plan built.
- Pasted review comments (from Copilot or a person) are findings too, with `"source": "copilot"` or `"source": "person"`.
- When reviewing one part, name the review `<slug>-<part>` (for example `pet-profile-api`), so each part keeps its own jellyfish.

## 2. Review

- Read `.codeshark.json` at the project root. If its `process.review` names a file, follow that process.
- Otherwise run each changed repo's checks, and have a fresh subagent review the diff if you can start one. It gets the diff and the plan, never your reasoning or a list of findings to confirm. Without subagents, review the diff yourself in a separate pass.
- Run Playwright tests with a shell command (for example `npx playwright test`), so Code Shark can read the pass and fail counts.

## 3. Write the review file

Before fixing anything, create `.codeshark/reviews/<slug>.json` with your file-writing tool:

```json
{
  "title": "Pet profile review",
  "findings": [
    { "file": "src/pets/PetProfile.vue", "line": 42, "severity": "must", "text": "Errors from the save are never shown", "source": "review" },
    { "file": "src/pets/pets.service.ts", "severity": "nit", "text": "Rename p to pet", "source": "copilot" }
  ]
}
```

- Paths are relative to the project root.
- `severity` is `must` or `nit`. `source` is `review`, `copilot`, `person`, `checks` or `test`. `line` is optional.
- Each `text` is one short line in plain words.
- Run `codeshark check <slug>` on its own, with no pipe or other commands. Fix anything it reports and check again. A review written from the shell does not show by itself: a passing check is what opens it.
- If that command is not available, use `curl -s http://localhost:7777/api/reviews/<slug>`. That checks the review but does not open it, so the review must be saved with your file-writing tool.

## 4. Fix

- Show the user the findings and ask which to fix before changing code.
- Fix with your file-editing tools, so Code Shark sees each jellyfish swim away.
- A finding you decide not to fix stays in the file. Say why in your summary.
- Rerun the checks and tests after the fixes.

## 5. Finish

- Tell the user what was found, what was fixed and what is left, with the reason for each.
- Do not commit unless the user asks.
