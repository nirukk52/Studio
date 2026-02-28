# AGENTS

## Purpose

This repository generates apparel showcase assets using Temporal:

- Workflow 1 creates five image variants from one base image.
- Workflow 2 consumes those five images and generates five showcase videos.

## Working Rules

- Keep exactly two workflows: `imageAngleWorkflow` and `videoShowcaseWorkflow`.
- Keep video generation as one reusable activity per shot (no duplicated rendering code).
- Keep video generation fan-out/fan-in parallel in the video workflow.
- Keep videos at 4 seconds and silent (no audio or sound effects).
- Edit `src/` only; do not hand-edit `dist/` files.

## Runbook

Install:

```bash
npm install
```

Start worker:

```bash
npm run worker
```

Run image workflow only:

```bash
npm run run
```

Run full image + video flow:

```bash
npm run run:videos
```

Build:

```bash
npm run build
```

Typecheck:

```bash
npm run typecheck
```

## Required Environment

- `GEMINI_API_KEY`
- Optional overrides: `GEMINI_MODEL`, `VEO_MODEL`, `INPUT_IMAGE_PATH`, `OUTPUT_DIR`, `OUTPUT_FILE_NAME`, `SIDE_VIEW_REFERENCE_IMAGE_PATH`, `TEMPORAL_ADDRESS`, `TEMPORAL_NAMESPACE`
