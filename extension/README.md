# Code Shark

Watch your AI coding agent swim through your codebase, live. Folders are waters, files are reefs, and functions are corals. The shark swims to every file the agent reads, searches or edits.

Works with Claude Code, GitHub Copilot (CLI and VS Code agent mode) and OpenAI Codex (CLI and IDE extension).
Runs on macOS, Linux and Windows.

## Get started

1. Open your project folder.
2. Run **Code Shark: Set Up** from the Command Palette (Cmd+Shift+P, or Ctrl+Shift+P on Windows and Linux). Choose the folders to map and the agents to watch.
3. Run **Code Shark: Open**, or click **Code Shark** in the status bar.
4. Start an agent session in the project. The shark follows it.

## Workflows

Set Up also installs three skills for your agents:

- **shark-kickoff:** plans a task and draws a treasure map of the files to change.
- **shark-build:** builds the plan and ticks off the map as files change.
- **shark-review:** reviews the work and drops a jellyfish on each finding.

## Requirements

- Node.js 20 or later on your PATH. Agent hooks run with `node`.

## Privacy

Recorded sessions hold your prompts and commands. They stay in `.codeshark/` in your project, which git ignores, and are never sent anywhere.
