import { Client, Connection } from "@temporalio/client";
import path from "node:path";
import { imageAngleWorkflow } from "./workflows/imageAngleWorkflow.js";

/**
 * Why this exists:
 * It starts one workflow execution for the provided source image and prints
 * all generated output paths for direct user-facing verification.
 */
async function runWorkflow(): Promise<void> {
  const connection = await Connection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? "localhost:7233"
  });

  const client = new Client({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE ?? "default"
  });

  const result = await client.workflow.execute(imageAngleWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `image-angle-${Date.now()}`,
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

  console.log("Generated 4 o'clock image:", result.fourOClock.outputImagePath);
  console.log("Generated 8 o'clock image:", result.eightOClock.outputImagePath);
  console.log("Generated bottom-focus image:", result.bottomFocus.outputImagePath);
  console.log("Generated side-view image:", result.sideView.outputImagePath);
  console.log("Model used (4 o'clock):", result.fourOClock.model);
  console.log("Model used (8 o'clock):", result.eightOClock.model);
  console.log("Model used (bottom-focus):", result.bottomFocus.model);
  console.log("Model used (side-view):", result.sideView.model);
}

runWorkflow().catch((error) => {
  console.error("Workflow execution failed:", error);
  process.exit(1);
});
