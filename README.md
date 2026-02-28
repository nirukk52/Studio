# Temporal Gemini 4 O'clock Camera Workflow

This project defines:
- one Temporal workflow: `imageAngleWorkflow`
- one Temporal activity: `generateFourOClockImage`

The activity takes an input image and asks Gemini to generate the same scene from a 4 o'clock camera angle, with all visual details preserved.

## Prerequisites

- Node.js 20+
- A running Temporal server (default: `localhost:7233`)
- `GEMINI_API_KEY` set in your environment

## Install

```bash
npm install
```

## Run

Terminal 1 (worker):

```bash
npm run worker
```

Terminal 2 (start workflow):

```bash
GEMINI_API_KEY=your_key npm run run
```

## Optional Environment Variables

- `GEMINI_MODEL` (default: `gemini-3-pro-image-preview`)
- `INPUT_IMAGE_PATH` (default: `./base_input_image.PNG`)
- `OUTPUT_DIR` (default: `./outputs`)
- `OUTPUT_FILE_NAME` (default: `four-oclock-view.png`)
- `TEMPORAL_ADDRESS` (default: `localhost:7233`)
- `TEMPORAL_NAMESPACE` (default: `default`)
