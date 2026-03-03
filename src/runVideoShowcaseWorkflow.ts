import { Client, Connection } from "@temporalio/client";
import path from "node:path";
import { imageAngleWorkflow } from "./workflows/imageAngleWorkflow.js";
import { showcaseEndFrameWorkflow } from "./workflows/showcaseEndFrameWorkflow.js";
import { resolveNextVersionOutputDir } from "./utils/versionedOutputPath.js";
import { videoShowcaseWorkflow } from "./workflows/videoShowcaseWorkflow.js";

/**
 * Why this exists:
 * It runs image generation, end-frame generation, and final video rendering in
 * sequence to produce five premium showcase videos in one user-facing command.
 */
async function runVideoShowcaseWorkflow(): Promise<void> {
  const inputImagePath = path.resolve(process.env.INPUT_IMAGE_PATH ?? "./base_input_image.PNG");
  const outputsRoot = path.resolve(process.env.OUTPUT_DIR ?? "./outputs");
  const versionedOutputDir = await resolveNextVersionOutputDir(outputsRoot, inputImagePath);
  const connection = await Connection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? "localhost:7233"
  });
  const client = new Client({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE ?? "default"
  });

  const imageResult = await client.workflow.execute(imageAngleWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `image-angle-for-videos-${Date.now()}`,
    args: [
      {
        inputImagePath,
        outputDir: versionedOutputDir,
        outputFileName: process.env.OUTPUT_FILE_NAME ?? "four-oclock-view.png",
        model: process.env.GEMINI_MODEL ?? "gemini-3-pro-image-preview"
      }
    ]
  });

  const endFrameResult = await client.workflow.execute(showcaseEndFrameWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `showcase-end-frames-${Date.now()}`,
    args: [imageResult]
  });

  const videoResult = await client.workflow.execute(videoShowcaseWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `video-showcase-${Date.now()}`,
    args: [
      {
        images: imageResult,
        endFrames: endFrameResult,
        promptConfig: {
          shopAdditionalContext: process.env.SHOP_ADDITIONAL_CONTEXT,
          baseRoomContext: process.env.VIDEO_BASE_ROOM_CONTEXT,
          enableApparelContext: (process.env.VIDEO_ENABLE_APPAREL_CONTEXT ?? "true") !== "false",
          apparelContext: process.env.VIDEO_APPAREL_CONTEXT
        }
      }
    ]
  });

  console.log(`Generated showcase videos in: ${versionedOutputDir}`);
  for (const video of videoResult.videos) {
    console.log(`- ${video.shotName}: ${video.outputVideoPath}`);
  }
}

runVideoShowcaseWorkflow().catch((error) => {
  console.error("Video showcase workflow execution failed:", error);
  process.exit(1);
});
