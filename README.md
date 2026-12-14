# Code Shark

Watch your AI coding agent swim through your codebase, live.

Folders are waters, files are reefs, and classes and functions are corals. A shark swims to every file the agent reads, searches or edits. Subagents are baby sharks, and MCP calls land on docks along the shore.

Works with **Claude Code**, **GitHub Copilot** (CLI and VS Code agent mode) and **OpenAI Codex** (CLI and IDE extension).
Runs on macOS, Linux and Windows.

![Claude kicking off a task while Code Shark follows it, ending with a treasure map](docs/demo.gif)

## Install

**VS Code (and Cursor, Windsurf):** install [Code Shark from the Marketplace](https://marketplace.visualstudio.com/items?itemName=dylanriley.code-shark) (or search "Code Shark" in Extensions), then run **Code Shark: Set Up** and **Code Shark: Open** from the Command Palette.

**Any editor or terminal:**

```
npm install -g @dmriley11/codeshark
codeshark init
codeshark start
```

Then open http://localhost:7777 and start an agent session in the project.

## Setting up a project

`codeshark init` (or **Code Shark: Set Up**) asks two things:

1. **Which folders to map.** It lists the top-level folders that hold code, with file counts. Nested git repos are picked by default. Each repo's `.gitignore` is respected.
2. **Which agents to watch.** It ticks the agents it finds installed.

It then adds a small hook to each agent:

| Agent | Where the hook goes |
|---|---|
| Claude Code | `.claude/settings.local.json` in the project |
| GitHub Copilot | `~/.copilot/hooks/codeshark.json` |
| OpenAI Codex | `~/.codex/hooks.json` (trust it once with `/hooks` in Codex) |

The Copilot and Codex hooks only record in projects where Code Shark is set up. Run `codeshark uninstall` to remove everything init added.

## Languages

PHP, TypeScript, JavaScript, Vue, Swift, Objective-C, Kotlin, Java, C#, Python, Go, Ruby and Rust, each with its own fish color.

## Workflows

Set Up also installs three skills for your agents:

- **shark-kickoff:** plans a task and draws a treasure map of the files to change.
- **shark-build:** builds the plan, ticking off the map as files change.
- **shark-review:** reviews the work and drops a jellyfish on each finding.

Run them as `/shark-kickoff <task>` in Claude Code and Copilot, or `$shark-kickoff <task>` in Codex. Check a map or review file with `codeshark check <slug>`.

## Configuration

`init` writes `.codeshark.json` when it needs to. Every key is optional.

```json
{
  "roots": ["web", "backend"],
  "skip": ["web/vendor"],
  "port": 7777,
  "plansFolder": "plans",
  "process": { "kickoff": "docs/kickoff.md", "review": "docs/review.md" }
}
```

- `roots`: folders to map. The default is the whole project.
- `skip`: folders to leave out, on top of dependencies and build output.
- `process`: your team's own kickoff and review steps, for the skills to follow.

## Privacy and security

- Nothing leaves your machine. Code Shark makes no network calls and has no telemetry.
- Recorded sessions hold your prompts and commands. They stay in `.codeshark/` in your project, which git ignores.
- The server only listens on `127.0.0.1` and refuses requests for any other host.

## Requirements

Node.js 20 or later on your PATH. Agent hooks run with `node`.

## Development

```
npm install
npm run validate
npm run bundle
npm run package:extension
```

`validate` runs lint, type checks and tests. `bundle` builds the CLI into `dist/`. `package:extension` builds the VS Code extension into `extension/`.

### Recording the demo GIF

1. Record a session in a demo project: clone this repo somewhere, run `codeshark init` there, and run `/shark-kickoff Add a light theme toggle to the ocean page` with Claude Code.
2. Serve it: `codeshark start --port 7800` in the demo project.
3. Here, once: `npx playwright install chromium`. Then `npm run record:demo`.

It replays the newest dive at 16x, zooms out at the end, and writes `docs/demo.gif`. `GIF_WIDTH`, `GIF_FPS` and `GIF_COLORS` tune the size.

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
