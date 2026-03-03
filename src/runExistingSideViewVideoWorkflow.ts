import { Client, Connection } from "@temporalio/client";
import path from "node:path";
import type { BuildShowcaseVideosInput } from "./shared/types.js";
import { resolveNextVersionOutputDir } from "./utils/versionedOutputPath.js";
import { videoShowcaseWorkflow } from "./workflows/videoShowcaseWorkflow.js";

const DEFAULT_OUTPUT_SUBDIR = "custom-existing-image-videos";

/**
 * Why this exists:
 * It runs a dedicated side-view-only video path from one existing image, with
 * front-arc parallax motion that avoids any back-side reveal.
 */
async function runExistingSideViewVideoWorkflow(): Promise<void> {
  const sideViewImagePath = path.resolve(
    process.env.SIDE_VIEW_IMAGE_PATH ?? "./outputs/side-view-top-shoulder.png"
  );
  const outputsRoot = path.resolve(process.env.OUTPUT_DIR ?? "./outputs");
  const versionedOutputDir = await resolveNextVersionOutputDir(outputsRoot, sideViewImagePath);
  const outputDir = path.join(versionedOutputDir, DEFAULT_OUTPUT_SUBDIR);

  const connection = await Connection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? "localhost:7233"
  });
  const client = new Client({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE ?? "default"
  });

  const input: BuildShowcaseVideosInput = {
    images: {
      input: {
        inputImagePath: sideViewImagePath,
        outputDir,
        outputFileName: "unused.png",
        model: process.env.GEMINI_MODEL ?? "gemini-3-pro-image-preview"
      },
      images: [
        { key: "front", imagePath: sideViewImagePath },
        { key: "fourOClock", imagePath: sideViewImagePath },
        { key: "eightOClock", imagePath: sideViewImagePath },
        { key: "bottomFocus", imagePath: sideViewImagePath },
        { key: "sideView", imagePath: sideViewImagePath }
      ]
    },
    endFrames: {
      input: {
        inputImagePath: sideViewImagePath,
        outputDir,
        outputFileName: "unused.png",
        model: process.env.GEMINI_MODEL ?? "gemini-3-pro-image-preview"
      },
      endFrames: []
    },
    promptConfig: {
      shopAdditionalContext: process.env.SHOP_ADDITIONAL_CONTEXT,
      baseRoomContext:
        process.env.VIDEO_BASE_ROOM_CONTEXT ??
        "Base room context is mandatory: use the original input room as spatial truth with the carved wooden door backdrop, existing store depth, and unchanged lighting continuity.",
      enableApparelContext: true,
      apparelContext: process.env.VIDEO_APPAREL_CONTEXT,
      cinematographyContext:
        "All videos are captured with a Canon EOS R5 Mark II production cinema aesthetic. Use premium cinematic depth separation, natural bokeh, smooth motion cadence, luxury ad-grade realism, and strict camera-only movement."
    },
    customShotPlan: [
      {
        shotName: "side-view-shoulder-to-shoulder-dolly-roll",
        sourceImagePath: sideViewImagePath,
        endFrameImagePath: sideViewImagePath,
        outputFileName: "shot-01-side-view-shoulder-to-shoulder-dolly-roll.mp4",
        shotPrompt: [
          "Execute a slow cinematic dolly-roll from one shoulder to the other shoulder across the front side of the mannequin.",
          "Maintain elegant parallax depth while the camera glides in a smooth front-arc path with subtle synchronized mannequin turn.",
          "Prioritize premium fabric quality showcase: preserve weave texture, fold transitions, stitch definition, and Holi color marks in crisp focus.",
          "Hard constraint: never reveal back side, rear profile, or any posterior garment view at any frame.",
          "Maintain stable premium pacing, preserve shirt structure and Holi color marks, and keep room geometry locked."
        ].join(" ")
      }
    ]
  };

  const result = await client.workflow.execute(videoShowcaseWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `existing-side-view-video-showcase-${Date.now()}`,
    args: [input]
  });

  console.log(`Generated side-view custom videos in: ${outputDir}`);
  for (const video of result.videos) {
    console.log(`- ${video.shotName}: ${video.outputVideoPath}`);
  }
}

runExistingSideViewVideoWorkflow().catch((error) => {
  console.error("Existing side-view video workflow execution failed:", error);
  process.exit(1);
});
