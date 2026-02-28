import { proxyActivities } from "@temporalio/workflow";
import type {
  GenerateShowcaseImagesResult,
  RenderShowcaseVideoInput,
  ShowcaseVideoResult,
  ShowcaseVideosResult
} from "../shared/types.js";
import { buildShowcaseVideoInputs } from "../shared/showcaseShots.js";

const { renderShowcaseVideo } = proxyActivities<{
  /**
   * Why this exists:
   * It defines the reusable per-shot video rendering activity so the workflow
   * can fan out all shot generations in parallel.
   */
  renderShowcaseVideo: (input: RenderShowcaseVideoInput) => Promise<ShowcaseVideoResult>;
}>({
  startToCloseTimeout: "10 minutes",
  retry: {
    initialInterval: "3s",
    backoffCoefficient: 2,
    maximumAttempts: 2
  }
});

/**
 * Why this exists:
 * It orchestrates generation of five apparel showcase videos using the output
 * from imageAngleWorkflow as direct input.
 */
export async function videoShowcaseWorkflow(
  input: GenerateShowcaseImagesResult
): Promise<ShowcaseVideosResult> {
  const normalizedOutputDir = input.input.outputDir.replace(/\/+$/, "");
  const outputDir = `${normalizedOutputDir}/videos`;
  const shotInputs = buildShowcaseVideoInputs(input, outputDir);
  const videos = await Promise.all(shotInputs.map((shotInput) => renderShowcaseVideo(shotInput)));
  return { input: input.input, videos };
}
