import { siteStyles } from '@/src/features/site/siteStyles.utility'
import { BROWSER_ASSET_SUFFIX, SitePath } from '@/src/features/site/site.types'

const FAVICON =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='16' fill='%230d4466'/%3E%3Cpath d='M25 23 C23 14 17 7 10 5 C13 11 13 17 7 23 Z' fill='%238ea6ba'/%3E%3C/svg%3E"

const REPLAY_MARKUP = `<aside class="panel dives" aria-label="Recorded dives"><h2>Recorded dives</h2><ol id="dive-list"></ol></aside>
<aside class="panel map" aria-label="Treasure map"><h2>Treasure map</h2><div id="map-body"></div><button id="map-hide" type="button">Hide map</button></aside>
<aside class="panel code" aria-label="Code">
  <div class="code-head">
    <div class="code-title"><b id="code-path"></b><span id="code-meta"></span></div>
    <button id="code-follow" type="button" aria-pressed="true" title="Show the lines the agent reads and edits">Follow agent</button>
    <button id="code-editor" type="button" hidden title="Open this file in the editor at these lines">Open in editor</button>
    <button id="code-close" type="button" aria-label="Close the code (Esc)">✕</button>
  </div>
  <div id="code-symbols" class="code-symbols" hidden></div>
  <div id="code-lines" class="code-lines"></div>
</aside>
<div id="player" class="player" hidden>
  <button id="play" type="button">Pause</button>
  <div class="speeds" role="group" aria-label="Replay speed">
    <button type="button" data-speed="1" aria-pressed="true">1×</button>
    <button type="button" data-speed="4" aria-pressed="false">4×</button>
    <button type="button" data-speed="16" aria-pressed="false">16×</button>
  </div>
  <input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Replay position">
  <span id="replay-time">0:00 / 0:00</span>
  <button id="exit-replay" type="button">Back to live</button>
</div>`

export function sitePage(): string {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Code Shark</title>
<link rel="icon" href="${FAVICON}">
<style>${siteStyles()}</style>
<script src="${SitePath.VendorPrefix}d3-hierarchy.min.js"></script>
<script src="${SitePath.VendorPrefix}highlight.min.js"></script>
<script type="module" src="${SitePath.AssetPrefix}main${BROWSER_ASSET_SUFFIX}"></script>
</head>
<body>
<canvas id="ocean" aria-label="Ocean map of the codebase"></canvas>
<header class="bar">
  <div class="brand">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M27 31 L27 25 C25 15 18 6 9 3 C13 10 13 18 6 25 L6 31 Z"/><path d="M0 26 Q8 23 16 26 T32 26 V32 H0 Z" class="wave"/></svg>
    <span>Code Shark</span>
  </div>
  <input id="search" type="search" list="files" placeholder="Find a file  /" autocomplete="off" spellcheck="false">
  <datalist id="files"></datalist>
  <div id="status" class="status" data-state="offline" role="status"><i></i><span>Connecting</span></div>
  <div class="controls">
    <button id="code-toggle" type="button" aria-pressed="false" title="Read the code of the chosen file or coral">Code</button>
    <button id="map-toggle" type="button" aria-pressed="false" title="The treasure map from the kickoff" hidden>Map</button>
    <button id="dives-toggle" type="button" aria-pressed="false" title="Replay a recorded session">Dives</button>
    <button id="log-toggle" type="button" aria-pressed="false" title="Show every event">Log</button>
    <button id="fit" type="button" aria-pressed="false" title="Show the whole ocean (0)">Fit</button>
    <button id="follow" type="button" aria-pressed="false" title="Camera follows the agent, or the shark while the agent is idle (F)">Follow</button>
    <button id="pin" type="button" aria-pressed="false">Pin</button>
  </div>
</header>
<aside class="legend" aria-label="Legend">
  <div class="stats" id="stats"></div>
  <ul id="languages"></ul>
  <p>Folders are waters, files are reefs. Scroll to dive, drag to swim, double-click to visit. Code shows what you visited.</p>
  <details id="key"><summary>Key</summary><ul></ul></details>
</aside>
<div id="caption" class="caption" hidden aria-live="polite"><span class="who"></span><span class="text"></span></div>
<aside class="panel log" aria-label="Event log"><h2>Dive log</h2><ol id="log-list"></ol></aside>
${REPLAY_MARKUP}
<div id="tooltip" hidden><div class="title"></div><div class="detail"></div></div>
<div id="loading">Filling the ocean…</div>
</body>
</html>`
}
