<div align="center">

# Memory Sprint — Nong Jam Geng

**A timed visual memory training game**

[![Memory Sprint product cover](assets/readme/cover.svg)](https://jamgeng.smart-th.com)

[Play the game](https://jamgeng.smart-th.com) · [Thai documentation](README.th.md)

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript) ![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite) ![Vitest](https://img.shields.io/badge/Vitest-3-729b1b?logo=vitest)

</div>

## Overview

A browser-based visual recall trainer designed for timed memory competitions. Practice with a configurable deck, memorize images, record answers by typing or drawing, review matches and track progress. The current deck contains 180 items and persists the no-repeat sequence across rounds, with previous-round recall hints.

## Features

- 180 visual items in seven categories; persistent deck with reduced repetition.
- Configurable round size (12, 16, 20 or 24), memorization time (10–45 seconds) and recall time (20–60 seconds).
- Accurate elapsed-time tracking using `performance.now()` and animation frames, with optional countdown sounds.
- Thai-friendly typed recall, free-form notes, and a pointer-enabled drawing canvas with undo and eraser.
- Exact and safe fuzzy matching, manual score correction, downloadable score cards and drawing exports.
- Local history for up to 30 rounds, averages and best scores.

## Product preview

[Open the live game](https://jamgeng.smart-th.com). The cover incorporates a live screenshot of the training setup screen. The game interface remains Thai by design; this README is English.





<!-- readme-gallery:start -->
## Live website screenshots

Captured from the public website by the repository screenshot workflow.

### Memory training setup

![Memory training setup](assets/readme/screenshots/home.png)

### Memorization round

![Memorization round](assets/readme/screenshots/memorize.png)

### Typed and drawn recall (sample input)

![Recall workspace](assets/readme/screenshots/recall.png)

### Answer review

![Answer review](assets/readme/screenshots/results.png)

<!-- readme-gallery:end -->

## Tech stack

TypeScript 5.8, Vite 6, Tailwind CSS 4, HTML Canvas, Web Audio API, browser localStorage and Vitest.

## Local development

```bash
npm ci
npm run dev
```

## Verification

```bash
npm run typecheck
npm test
npm run build
```

The repository's deployment workflow runs these checks before publishing to GitHub Pages. See [CI and deployment results](https://github.com/somkid-s5/memory-sprint/actions).

## Project structure

| Path | Purpose |
| --- | --- |
| `src/main.ts` | Application screens and round flow |
| `src/core/` | Timer, matching, shuffle, canvas, audio, sharing and storage |
| `src/data/items.ts` | Visual item catalog |
| `src/styles/` | Interface styling |
| `tests/` | Unit tests |

## Deployment and limitations

The production build is hosted on GitHub Pages with the custom domain `jamgeng.smart-th.com`. History and settings are browser-local; no account or cross-device synchronization is included. This is a practice tool, not a clinical cognitive assessment.

