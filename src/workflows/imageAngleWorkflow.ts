import { proxyActivities } from "@temporalio/workflow";
import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult,
  GenerateShowcaseImagesResult
} from "../shared/types.js";

const {
  generateFourOClockImage,
  generateEightOClockImage,
  generateBottomFocusImage,
  generateSideViewImage
} = proxyActivities<{
  /**
   * Why this exists:
   * It defines the workflow-safe activity interface so orchestration can call
   * the image transformation side effect with retries/timeouts.
   */
  generateFourOClockImage: (
    input: GenerateAngleImageInput
  ) => Promise<GenerateAngleImageResult>;
  /**
   * Why this exists:
   * It defines the second workflow-safe activity contract for 8 o'clock image
   * generation so both camera angles can execute in parallel.
   */
  generateEightOClockImage: (
    input: GenerateAngleImageInput
  ) => Promise<GenerateAngleImageResult>;
  /**
   * Why this exists:
   * It defines the workflow-safe activity contract for the zoomed bottom-focused
   * apparel framing output created from the same base image.
   */
  generateBottomFocusImage: (
    input: GenerateAngleImageInput
  ) => Promise<GenerateAngleImageResult>;
  /**
   * Why this exists:
   * It defines the workflow-safe activity contract for side-view apparel output
   * used in premium top-shoulder camera motion sequences.
   */
  generateSideViewImage: (
    input: GenerateAngleImageInput
  ) => Promise<GenerateAngleImageResult>;
}>({
  startToCloseTimeout: "2 minutes",
  retry: {
    initialInterval: "2s",
    backoffCoefficient: 2,
    maximumAttempts: 3
  }
});

/**
 * Why this exists:
 * It orchestrates parallel generation of angle variants and special apparel
 * frames while keeping workflow logic deterministic.
 */
export async function imageAngleWorkflow(
  input: GenerateAngleImageInput
): Promise<GenerateShowcaseImagesResult> {
  const [fourOClock, eightOClock, bottomFocus, sideView] = await Promise.all([
    generateFourOClockImage({
      ...input,
      outputFileName: "four-oclock-view.png"
    }),
    generateEightOClockImage({
      ...input,
      outputFileName: "eight-oclock-view.png"
    }),
    generateBottomFocusImage({
      ...input,
      outputFileName: "bottom-focus-view.png"
    }),
    generateSideViewImage({
      ...input,
      outputFileName: "side-view-top-shoulder.png"
    })
  ]);

  return {
    input,
    images: [
      { key: "front", imagePath: input.inputImagePath },
      { key: "fourOClock", imagePath: fourOClock.outputImagePath },
      { key: "eightOClock", imagePath: eightOClock.outputImagePath },
      { key: "bottomFocus", imagePath: bottomFocus.outputImagePath },
      { key: "sideView", imagePath: sideView.outputImagePath }
    ]
  };
}
