# Synapse — Personal AI Memory Engine

A fully client-side, zero-dependency web application that builds an evolving
**digital model of a real human** — not another chatbot.

The brain remembers facts, ideas, thoughts, conversations, goals, habits,
projects, opinions and preferences, and — critically — **how those things change
over time**. It preserves every previous version of a belief, learns confidence
from evidence, spots trends, and answers *as you* rather than as a generic AI.

## Run it

No build step, no dependencies, no backend. Serve the folder with any static
server and open the page:

```bash
# from the project root
python3 -m http.server 8080
# then open http://localhost:8080
```

Or open `index.html` directly (a static server is recommended so ES modules load
cleanly). First launch walks through a short onboarding questionnaire that seeds
the personality model.

> **Note:** all data lives in your browser (localStorage, split into separate
> JSON "files"). Nothing is sent anywhere.

## Tech

- **HTML / CSS / vanilla JavaScript (ES6 modules)** only.
- No React, Vue, Angular, Node, Tailwind, Bootstrap, or any framework/build step.
- ES Modules are used throughout, so every screen and subsystem is its own file.

## Architecture

```
index.html                 — app shell (sidebar, topbar, views, overlays)
css/styles.css             — theme via CSS variables, glassmorphism, animations
js/
  main.js                  — boot, router, keyboard shortcuts, command palette
  storage.js               — persistence layer (separate JSON files + history)
  memory.js                — unified memory schema, versioning, confidence
  personality.js           — the evolving trait/preference/keyword model
  insights.js              — automatic trend & pattern detection
  timeline.js              — master chronological timeline
  search.js                — global intelligent search
  chat.js                  — the conversational brain (5 modes)
  graph.js                 — force-directed relationship graph renderer
  tasks.js                 — task priorities, progress, dependencies
  animations.js            — counters, sparklines, rings, reveal-on-scroll
  utils.js                 — DOM helpers, SVG icon sprite, event bus, time fns
  onboarding.js            — first-launch questionnaire
  views/                   — one module per screen
    dashboard.js  memory.js  timeline.js  ideas.js  thoughts.js
    tasks.js      personality.js  insights.js  chat.js  settings.js
    common.js     memory-detail.js
```

### Storage ("separate JSON files")

Data is kept in distinct namespaces — `facts`, `beliefs`, `goals`, `ideas`,
`thoughts`, `tasks`, `projects`, `conversations`, `lifestyle`, `habits`,
`relationships`, `personality`, `timeline`, `history`, `settings`, `meta` —
instead of one monolithic blob. The storage layer is a thin abstraction so it
can be swapped for IndexedDB, the File System Access API, or a sync backend
later without touching the rest of the code.

**Nothing is ever overwritten.** Updating a memory snapshots the previous value
into its own version list *and* into the global `history` file. Opinion changes
keep the old belief alongside the new one (see *Belief evolution*).

### Every memory carries

```
id, title, description, type, createdDate, updatedDate, confidence,
importance, tags, source, related[], timelinePosition, status, version, versions[]
```

### Chat modes

- **Assistant** — answers from your stored memories and naturally references
  them ("you mentioned something similar 7 months ago…").
- **Memory Search** — pulls the most relevant stored memories.
- **Respond As Me** — answers in your voice, using your vocabulary, traits and
  opinions instead of generic ChatGPT phrasing.
- **Advisor** — challenges your opinions when the evidence suggests another view.
- **Reflect** — asks reflective questions to deepen self-knowledge.

### Confidence system

Every fact/opinion/belief has a confidence (0–100). It drifts automatically as
new evidence arrives: supporting memories raise it, contradictions lower it, and
age dampens stale information.

### Belief evolution

If "I dislike Java" (82%) becomes "I enjoy Java now" (71%), the old belief is
kept, the new one is added, and the brain can explain the change, find which
conversations/events influenced it, and surface the trend.

### Insights

Insights are generated automatically from the data: rising interests, opinion
drift, optimism changes, productivity-by-time, weekend procrastination, topic
growth ("startups mentioned 400% more"), idea-after-coding patterns, and more.

## Keyboard-first

Almost everything works without the mouse:

| Shortcut | Action |
| -------- | ------ |
| `1`–`9`  | Jump to navigation item |
| `/`      | Global search palette |
| `N`      | Quick-add a memory |
| `Esc`    | Close any overlay |

## Future ready

The storage, search, graph and chat layers are designed so integrations can plug
in cleanly: Spotify, GitHub, Calendar, Browser extension, Email, Voice, Local
LLM, Speech recognition, Screen recording, and Meeting notes.
