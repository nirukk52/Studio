# AGENTS

## Purpose

This repository generates apparel showcase assets using Temporal:

- Workflow 1 creates five image variants from one base image.
- Workflow 2 consumes those five images and generates five showcase videos.

## Temporal-First Architecture Contract (Hard Rules)

These rules are non-negotiable. New code must map to one of these primitives:

- **Goals**: @goals describes business intent and output contract (what success means) -> tied to workflows.
- **Workflows**: deterministic orchestration and decisions only -> tied to activities.
- **Activities**: all side effects (AI model calls, file I/O, network, rendering, uploads). -> signals, messages, external world
- **Prompts**: @prompts versioned prompt templates and model instructions consumed by activities -> tied to goals.
- **Workers**: process that hosts workflows and activities on named task queues. -> tied to workflows

If logic does not clearly fit one primitive, redesign before implementation.

## Working Rules

- Keep exactly two workflows: `imageAngleWorkflow` and `videoShowcaseWorkflow`.
- Keep video generation fan-out/fan-in parallel in `videoShowcaseWorkflow`.
- Keep video generation as one reusable activity per shot (no duplicated rendering code).
- Keep all videos at 4 seconds and silent (no audio or sound effects).
- Keep all source code under `src/`; do not hand-edit `dist/` files.
- Keep orchestration logic in `src/workflows/`, side effects in `src/activities/`, worker bootstrapping in `src/workers/` (or `src/worker.ts` until refactored), shared contracts in `src/shared/`, and pure helpers in `src/utils/`.

## Temporal + AI Best Practices (Context7-Aligned)

- Workflow code must be deterministic:
  - no direct API calls, no filesystem access, no random/system clock usage, no non-deterministic libraries.
  - use Temporal workflow APIs and activity calls only.
- All AI/LLM/video generation interactions must be activities.
- Activity calls must be configured with explicit timeouts and retry policies via `proxyActivities`.
- Long-running generation activities must heartbeat progress.
- Activities must be idempotent so retries are safe.
- Human review/approval steps must use signals/conditions in workflows, not polling loops.
- Prompts must be versioned and stored as explicit inputs (for replay safety and auditability).
- Model identifiers and prompt versions must be passed as data, not hidden globals.
- Workflow changes that can impact replay must use Temporal-safe versioning strategy.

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

## Definition of Done (Per Change)

- A clear goal exists for the change.
- Workflow code remains deterministic and orchestration-only.
- External interactions are implemented as activities with retry/timeout policy.
- Worker registration includes all referenced workflows and activities.
- Prompt and model choices are explicit and versioned.
- User-facing output contract is verified end-to-end via the workflow run path.
