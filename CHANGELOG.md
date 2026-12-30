# Changelog

## 0.1.4 (2026-12-30)

- A treasure map or review written from the shell now opens once your agent runs `codeshark check` and it passes.
- Fixed jellyfish stay fixed when a review is reopened or checked again.
- Follows Claude Code when `CLAUDE_CONFIG_DIR` is set.
- `codeshark --version` prints the version.
- A kickoff in a session with earlier work suggests starting a new one for a clean map.
- Session titles in the pin tooltip and dives list no longer start with the editor's opened-file note.
- A kickoff from a pasted description, with no task tracker, keeps that description in the plan for the build and review.
- Run `codeshark init`, or Set Up in VS Code, again to get the new skill text.

## 0.1.3 (2026-12-17)

- When the shark moves to a new session, the old session's pings and shore shells are cleared, so the ocean only shows the session it is following.
- The build skill no longer asks you to start a new session for the review.
- The READMEs give the Command Palette shortcut, and the demo GIF plays smoothly.
- This changelog now ships with the extension and the npm package.

## 0.1.2 (2026-12-14)

- Follows Claude Code sessions again. Recent Claude Code versions send a `model` field in hook payloads, which Code Shark mistook for Codex, so tool calls were not recorded. Update and the shark follows Claude with no need to run setup again.

## 0.1.1 (2026-12-14)

- Runs on Windows. Hook commands work in `cmd.exe`, PowerShell and bash, and Windows paths land on the right reefs and shores.
- Every change is now tested on Windows, macOS and Linux.

## 0.1.0 (2026-12-13)

First public release.

- Watches Claude Code, GitHub Copilot (CLI and VS Code agent mode) and OpenAI Codex (CLI and IDE extension).
- `codeshark init` picks the folders to map and the agents to watch, and adds a hook to each agent.
- VS Code extension: **Code Shark: Set Up**, **Open**, **Stop** and **Uninstall**. The ocean opens in a VS Code panel, and **Open in editor** jumps to the file.
- Workflow skills: **shark-kickoff** draws a treasure map, **shark-build** ticks it off, and **shark-review** drops a jellyfish on each finding. `codeshark check` validates maps and reviews.
- The server only listens on localhost and refuses requests from other sites. Session logs stay in the project.
