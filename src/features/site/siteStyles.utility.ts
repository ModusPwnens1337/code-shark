const STYLES = `
:root {
  --ink: #e4f4ff;
  --ink-dim: #9cc3da;
  --glass: rgba(6, 30, 50, 0.72);
  --glass-line: rgba(150, 215, 245, 0.22);
  --accent: #5fd3ff;
  color-scheme: dark;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  height: 100%;
  overflow: hidden;
  background: #03172a;
  color: var(--ink);
  font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
}
#ocean { position: fixed; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; }
#ocean.dragging { cursor: grabbing; }
.bar { position: fixed; z-index: 12; top: 12px; left: 12px; right: 12px; display: flex; align-items: center; gap: 12px; pointer-events: none; }
.bar > * { pointer-events: auto; }
.brand, .controls, #search, .legend, #tooltip {
  background: var(--glass);
  border: 1px solid var(--glass-line);
  border-radius: 10px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.brand { display: flex; align-items: center; gap: 8px; padding: 7px 12px; font-weight: 700; font-size: 15px; letter-spacing: 0.02em; white-space: nowrap; flex: none; }
.brand svg { width: 22px; height: 22px; fill: #8ea6ba; }
.brand svg .wave { fill: #3f93bb; }
#pin { position: relative; }
#pin[data-tip]:hover::after { content: attr(data-tip); position: absolute; top: calc(100% + 10px); right: 0; width: max-content; max-width: 320px; padding: 7px 10px; border: 1px solid var(--glass-line); border-radius: 8px; background: rgba(3, 18, 32, 0.95); color: var(--ink); font-size: 12px; font-weight: 400; line-height: 1.4; text-align: left; white-space: pre-line; z-index: 20; pointer-events: none; }
#search { flex: 0 1 380px; min-width: 0; padding: 8px 12px; color: var(--ink); font: inherit; outline: none; }
#search::placeholder { color: var(--ink-dim); }
#search:focus { border-color: var(--accent); }
.controls { display: flex; gap: 2px; padding: 3px; margin-left: auto; }
.controls button { border: 0; border-radius: 7px; padding: 6px 11px; background: transparent; color: var(--ink-dim); font: inherit; cursor: pointer; }
.controls button:hover { color: var(--ink); background: rgba(150, 215, 245, 0.1); }
.controls button[aria-pressed="true"] { color: #032033; background: var(--accent); }
.legend { position: fixed; left: 12px; bottom: 12px; width: 250px; padding: 10px 12px; color: var(--ink-dim); }
.legend .stats { color: var(--ink); font-weight: 600; margin-bottom: 6px; }
.legend ul { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0 0 6px; padding: 0; list-style: none; }
.legend li { display: flex; align-items: center; gap: 6px; }
.legend i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
.legend p { margin: 0; font-size: 12px; }
#key { margin-top: 8px; border-top: 1px solid var(--glass-line); padding-top: 6px; }
#key summary { cursor: pointer; color: var(--ink); font-weight: 600; font-size: 12px; }
#key ul { display: grid; gap: 0; margin: 4px 0 0; max-height: 46vh; overflow-y: auto; }
#key li { gap: 6px; font-size: 12px; line-height: 1.25; }
#key canvas { flex: none; }
#key li.key-heading { margin: 8px 0 2px; color: var(--ink); font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
#key li.key-heading:first-child { margin-top: 4px; }
#key li.map-only { display: none; }
body.has-treasure #key li.map-only { display: flex; }
#tooltip { position: fixed; top: 0; left: 0; max-width: 460px; padding: 7px 10px; pointer-events: none; z-index: 10; }
#tooltip .title { font-weight: 600; word-break: break-all; }
#tooltip .detail { color: var(--ink-dim); font-size: 12px; }
.status { display: flex; align-items: center; gap: 6px; padding: 6px 10px; margin-left: auto; border-radius: 999px; background: var(--glass); border: 1px solid var(--glass-line); color: var(--ink-dim); font-size: 12px; }
.status i { width: 8px; height: 8px; border-radius: 50%; background: #e0a85f; }
.status[data-state="live"] { color: var(--ink); }
.status[data-state="live"] i { background: #4fe0a4; box-shadow: 0 0 0 0 rgba(79, 224, 164, 0.6); animation: ping 2s infinite; }
.status + .controls { margin-left: 0; }
@keyframes ping { 70% { box-shadow: 0 0 0 7px rgba(79, 224, 164, 0); } 100% { box-shadow: 0 0 0 0 rgba(79, 224, 164, 0); } }
.caption {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  max-width: min(720px, calc(100vw - 560px));
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  background: var(--glass);
  border: 1px solid var(--glass-line);
  border-radius: 999px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-size: 14px;
  white-space: nowrap;
}
.caption[hidden] { display: none; }
.caption .who { color: #032033; background: var(--accent); border-radius: 999px; padding: 2px 8px; font-size: 11px; font-weight: 700; flex: none; }
.caption.baby .who { background: #ffd166; }
.caption .text { overflow: hidden; text-overflow: ellipsis; }
.caption.flash { animation: flash 0.6s ease-out; }
@keyframes flash { from { border-color: var(--accent); box-shadow: 0 0 18px rgba(95, 211, 255, 0.45); } }
.panel {
  position: fixed;
  top: 64px;
  right: 12px;
  bottom: 12px;
  width: 320px;
  display: none;
  flex-direction: column;
  padding: 10px 0 0;
  background: var(--glass);
  border: 1px solid var(--glass-line);
  border-radius: 10px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
body.log-open .log, body.dives-open .dives, body.map-open .map { display: flex; }
.map #map-body { overflow-y: auto; padding: 0 12px; flex: 1; }
.map h3 { margin: 0 0 6px; font-size: 16px; color: #fff4d6; }
.map .map-summary { margin: 0 0 10px; color: var(--ink); font-size: 13px; }
.map .map-error { color: #ffb4b0; font-size: 13px; }
.map h4 { margin: 12px 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ink-dim); }
.map-list { list-style: none; margin: 0; padding: 0; }
.map-list button { display: grid; gap: 2px; width: 100%; padding: 6px 8px 6px 32px; border: 0; border-radius: 8px; background: transparent; color: var(--ink); font: inherit; font-size: 12px; text-align: left; cursor: pointer; position: relative; }
.map-list button:hover:not(:disabled) { background: rgba(150, 215, 245, 0.12); }
.map-list button:disabled { cursor: default; }
.map-list .bullet { position: absolute; left: 6px; top: 5px; }
.legend li svg.fish { width: 16px; height: 10px; flex: none; }
.map-list.jelly li.done b, .map-list.jelly li.done span { text-decoration: line-through; opacity: 0.7; }
.map .review-title { margin-top: 4px; }
.map-list li.done b { color: #b8f2cf; }
.map-progress { display: grid; gap: 5px; margin: 0 0 12px; font-size: 12px; }
.map-progress i { display: block; height: 6px; border-radius: 3px; background: rgba(150, 215, 245, 0.15); overflow: hidden; }
.map-progress span { display: block; height: 100%; background: #5fd38d; transition: width 0.4s ease; }
.map-list b { font-weight: 600; word-break: break-all; }
.map-list span { color: var(--ink-dim); }
.map-list em { color: #ffd166; font-size: 11px; }
#map-hide { margin: 8px 12px 12px; padding: 7px; border: 1px solid var(--glass-line); border-radius: 8px; background: transparent; color: var(--ink-dim); font: inherit; cursor: pointer; }
#map-hide:hover { color: var(--ink); }
.panel h2 { margin: 0 12px 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ink-dim); }
.panel ol { list-style: none; margin: 0; padding: 0 6px 8px; overflow-y: auto; }
.dives li button {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 8px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dives li button:hover, .dives li button:focus-visible { background: rgba(150, 215, 245, 0.12); outline: none; }
.dives strong { font-weight: 600; font-size: 13px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.dives span { font-size: 12px; color: var(--ink-dim); }
.status[data-state="replay"] { color: var(--ink); }
.status[data-state="replay"] i { background: #ffd166; }
.player {
  position: fixed;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  width: min(640px, calc(100vw - 24px));
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  background: var(--glass);
  border: 1px solid var(--glass-line);
  border-radius: 12px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.player[hidden] { display: none; }
.player button { border: 0; border-radius: 7px; padding: 6px 10px; background: rgba(150, 215, 245, 0.12); color: var(--ink); font: inherit; cursor: pointer; flex: none; }
.player button:hover { background: rgba(150, 215, 245, 0.22); }
.player #play { background: var(--accent); color: #032033; font-weight: 700; min-width: 64px; }
.player .speeds { display: flex; gap: 2px; }
.player .speeds button { background: transparent; color: var(--ink-dim); padding: 6px 7px; }
.player .speeds button[aria-pressed="true"] { color: var(--ink); background: rgba(150, 215, 245, 0.18); }
.player input[type="range"] { flex: 1; min-width: 60px; accent-color: var(--accent); }
.player #replay-time { font-size: 12px; color: var(--ink-dim); font-variant-numeric: tabular-nums; flex: none; }
body.replaying .caption { bottom: 70px; }
body.replaying .legend { display: none; }
.log li { display: grid; grid-template-columns: 62px 1fr; gap: 6px; padding: 5px 6px; border-radius: 6px; font-size: 12px; color: var(--ink); }
.log li[tabindex] { cursor: pointer; }
.log li[tabindex]:hover, .log li:focus-visible { background: rgba(150, 215, 245, 0.12); outline: none; }
.log li time { color: var(--ink-dim); font-variant-numeric: tabular-nums; }
.log li.baby span { color: #ffd166; }
.log li.kind-prompt span { font-weight: 600; color: #fff; }
.log li.kind-toolEnd span { color: var(--ink-dim); }
#loading { position: fixed; inset: 0; display: grid; place-items: center; color: var(--ink-dim); font-size: 15px; }
body.ready #loading { display: none; }
@media (max-width: 1100px) {
  .caption { max-width: calc(100vw - 24px); bottom: 12px; }
  .legend { display: none; }
}
@media (max-width: 640px) {
  .brand span { display: none; }
  .status span { display: none; }
  .panel { left: 12px; width: auto; top: 110px; }
  .player .speeds, .player #replay-time { display: none; }
  .bar { flex-wrap: wrap; }
}
`

const CODE_STYLES = `
body.code-open .code { display: flex; }
.panel.code { width: min(50vw, 820px); padding: 0; }
.code-head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 8px 14px; border-bottom: 1px solid var(--glass-line); }
.code-title { display: grid; min-width: 0; flex: 1; }
.code-title b { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; }
.code-title span { font-size: 11px; color: var(--ink-dim); }
.code-head button { border: 0; border-radius: 7px; padding: 6px 10px; background: rgba(150, 215, 245, 0.12); color: var(--ink-dim); font: inherit; font-size: 12px; cursor: pointer; flex: none; }
.code-head button:hover { color: var(--ink); }
#code-follow[aria-pressed="true"] { background: var(--accent); color: #032033; font-weight: 600; }
.code-symbols { display: flex; gap: 4px; overflow-x: auto; padding: 8px 10px; border-bottom: 1px solid var(--glass-line); scrollbar-width: thin; }
.code-symbols[hidden] { display: none; }
.code-symbols .chip { flex: none; border: 1px solid var(--glass-line); border-radius: 999px; padding: 3px 9px; background: transparent; color: var(--ink); font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; cursor: pointer; }
.code-symbols .chip:hover { background: rgba(150, 215, 245, 0.14); }
.code-symbols .kind-c { border-color: rgba(195, 155, 255, 0.6); }
.code-symbols .kind-t, .code-symbols .kind-s { color: var(--ink-dim); }
.code-lines { flex: 1; overflow: auto; padding: 6px 0 24px; font: 12px/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: rgba(2, 14, 26, 0.55); }
.code-lines .ln { display: flex; padding-right: 12px; white-space: pre; tab-size: 4; }
body.log-open .caption, body.dives-open .caption, body.map-open .caption { left: calc(50% - 172px); max-width: calc(100vw - 380px); }
body.code-open .legend { display: none; }
body.code-open .caption { left: calc(50% - min(25vw, 410px) - 12px); max-width: calc(100vw - min(50vw, 820px) - 48px); }
.code-lines .no { flex: none; width: 52px; padding-right: 12px; text-align: right; color: rgba(156, 195, 218, 0.4); user-select: none; }
.code-lines code { font: inherit; color: #d6e8f5; }
.code-lines .hl { background: rgba(95, 211, 255, 0.10); box-shadow: inset 3px 0 0 var(--accent); }
.code-lines .hl-edit { background: rgba(255, 209, 102, 0.12); box-shadow: inset 3px 0 0 #ffd166; }
.code-lines .hl-look { background: rgba(255, 255, 255, 0.07); box-shadow: inset 3px 0 0 rgba(255, 255, 255, 0.6); }
.hljs-keyword, .hljs-built_in, .hljs-meta .hljs-keyword { color: #c39bff; }
.hljs-string, .hljs-regexp, .hljs-template-string { color: #9ee6a8; }
.hljs-number, .hljs-literal { color: #ffb38a; }
.hljs-comment, .hljs-doctag { color: #6f8ea3; font-style: italic; }
.hljs-title, .hljs-title.function_, .hljs-title.class_ { color: #7fd8ff; }
.hljs-variable, .hljs-params, .hljs-attr { color: #ffd166; }
.hljs-tag, .hljs-name { color: #4fe0a4; }
.hljs-attribute, .hljs-type { color: #ff9466; }
.hljs-meta { color: #9cc3da; }
@media (max-width: 640px) { .panel.code { width: auto; } }
`

export function siteStyles(): string {
    return STYLES + CODE_STYLES
}
