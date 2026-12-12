---
description: Run the pre-review process while Code Shark drops jellyfish on each finding
argument-hint: <slug> [which item or PR to review] [Copilot comments, pasted]
---

# Shark review

Review: $ARGUMENTS

Code Shark (usually http://localhost:7777) draws every tool call you make. When you write a review file, each finding shows as a jellyfish on its file: red for must-fix, amber for a nit. A jellyfish swims away once its file is edited. Playwright test runs show their result on the Playwright dock.

## 1. Load the work

- The first word of the argument is the slug. If it is missing, list `.codeshark/maps/*.json`, ask which one to review and stop.
- Read `plans/<slug>.md`, then read `.codeshark/maps/<slug>.json` with the Read tool. Reading the map opens it in Code Shark.
- If the rest of the argument names an item, subtask or PR, review only that part's diff. Otherwise review everything the plan built.
- If the rest of the argument holds Copilot comments, they are findings too, with `"source": "copilot"`.
- When reviewing one part, name the review file `<slug>-<part>` (for example `pet-profile-api`), so each part keeps its own jellyfish.

## 2. Run the pre-review process

If the project documents its own pre-review process, follow it. Otherwise run each changed repo's checks and have a fresh subagent review the diff.

- The independent review subagent gets the diff and the plan, never your reasoning or a list of findings to confirm.
- Run Playwright tests with Bash (for example `npx playwright test`), so Code Shark can read the pass and fail counts.

## 3. Write the review file

Before fixing anything, write `.codeshark/reviews/<slug>.json` with the Write tool:

```json
{
  "title": "Pet profile pre-review",
  "findings": [
    { "file": "src/pets/PetProfile.vue", "line": 42, "severity": "must", "text": "Password errors are never shown", "source": "review" },
    { "file": "src/pets/pets.service.ts", "severity": "nit", "text": "Rename p to pet", "source": "copilot" }
  ]
}
```

- Paths are relative to the project root.
- `severity` is `must` or `nit`. `source` is `review`, `copilot`, `checks` or `test`. `line` is optional.
- Each `text` is one short line in plain words.
- Check it: `curl -s http://localhost:7777/api/reviews/<slug>`. An `error` in the reply says what to fix.

## 4. Fix

- Show the user the findings and ask which to fix before changing code.
- Fix with Edit and Write, so Code Shark sees each jellyfish swim away.
- A finding you decide not to fix stays in the file. Say why in your summary.
- Rerun the checks and tests after the fixes.

## 5. Finish

- Tell the user what was found, what was fixed and what is left, with the reason for each.
- Give commit commands for the user to run. Do not commit or push.
