import { proxyActivities } from "@temporalio/workflow";
import type {
  ApparelContextDescriptor,
  BuildShowcaseVideosInput,
  RenderShowcaseVideoInput,
  ShowcaseVideoResult,
  ShowcaseVideosResult
} from "../shared/types.js";
import type { ExtractApparelContextInput } from "../activities/extractApparelContextFromImage.js";
import { buildShowcaseVideoInputs } from "../shared/showcaseShots.js";

const { renderShowcaseVideo, extractApparelContextFromImage } = proxyActivities<{
  /**
   * Why this exists:
   * It defines the reusable per-shot video rendering activity so the workflow
   * can fan out all shot generations in parallel.
   */
  renderShowcaseVideo: (input: RenderShowcaseVideoInput) => Promise<ShowcaseVideoResult>;
  /**
   * Why this exists:
   * It extracts one apparel descriptor from the base image so all five video
   * prompts can share consistent garment language in a single workflow run.
   */
  extractApparelContextFromImage: (
    input: ExtractApparelContextInput
  ) => Promise<ApparelContextDescriptor>;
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
 * It orchestrates generation of five apparel showcase videos using both
 * generated source-angle images and generated per-shot end frames.
 */
export async function videoShowcaseWorkflow(
  input: BuildShowcaseVideosInput
): Promise<ShowcaseVideosResult> {
  const normalizedOutputDir = input.images.input.outputDir.replace(/\/+$/, "");
  const outputDir = `${normalizedOutputDir}/videos`;
  const apparelContextFromInput = await extractApparelContextFromImage({
    inputImagePath: input.images.input.inputImagePath,
    outputDir: input.images.input.outputDir
  });
  const shotInputs = buildShowcaseVideoInputs(
    {
      ...input,
      apparelContextFromInput
    },
    outputDir
  );
  const videos = await Promise.all(shotInputs.map((shotInput) => renderShowcaseVideo(shotInput)));
  return { input: input.images.input, videos };
}
