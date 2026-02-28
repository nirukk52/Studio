import { Client, Connection } from "@temporalio/client";
import path from "node:path";
import { imageAngleWorkflow } from "./workflows/imageAngleWorkflow.js";
import { videoShowcaseWorkflow } from "./workflows/videoShowcaseWorkflow.js";

/**
 * Why this exists:
 * It runs image generation first, then feeds that output into videoShowcaseWorkflow
 * to produce five camera-move apparel videos in one user-facing command.
 */
async function runVideoShowcaseWorkflow(): Promise<void> {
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
        inputImagePath: path.resolve(
          process.env.INPUT_IMAGE_PATH ?? "./base_input_image.PNG"
        ),
        outputDir: path.resolve(process.env.OUTPUT_DIR ?? "./outputs"),
        outputFileName: process.env.OUTPUT_FILE_NAME ?? "four-oclock-view.png",
        model: process.env.GEMINI_MODEL ?? "gemini-3-pro-image-preview"
      }
    ]
  });

  const videoResult = await client.workflow.execute(videoShowcaseWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `video-showcase-${Date.now()}`,
    args: [imageResult]
  });

  console.log("Generated showcase videos:");
  for (const video of videoResult.videos) {
    console.log(`- ${video.shotName}: ${video.outputVideoPath}`);
  }
}

runVideoShowcaseWorkflow().catch((error) => {
  console.error("Video showcase workflow execution failed:", error);
  process.exit(1);
});
