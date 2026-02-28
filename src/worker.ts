import { Worker } from "@temporalio/worker";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as activities from "./activities/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Why this exists:
 * It starts a Temporal worker bound to the workflow code and image-generation
 * activity so tasks can be executed from the queue.
 */
async function runWorker(): Promise<void> {
  const worker = await Worker.create({
    workflowsPath: path.join(__dirname, "workflows", "imageAngleWorkflow.ts"),
    activities,
    taskQueue: "image-angle-task-queue"
  });

  await worker.run();
}

runWorker().catch((error) => {
  console.error("Worker failed:", error);
  process.exit(1);
});
