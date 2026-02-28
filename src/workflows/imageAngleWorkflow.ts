import { proxyActivities } from "@temporalio/workflow";
import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult,
  GenerateDualAngleImageResult
} from "../shared/types.js";

const { generateFourOClockImage, generateEightOClockImage } = proxyActivities<{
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
 * It orchestrates parallel generation of 4 o'clock and 8 o'clock camera-angle
 * variants while keeping workflow logic deterministic.
 */
export async function imageAngleWorkflow(
  input: GenerateAngleImageInput
): Promise<GenerateDualAngleImageResult> {
  const [fourOClock, eightOClock] = await Promise.all([
    generateFourOClockImage({
      ...input,
      outputFileName: "four-oclock-view.png"
    }),
    generateEightOClockImage({
      ...input,
      outputFileName: "eight-oclock-view.png"
    })
  ]);

  return {
    fourOClock,
    eightOClock
  };
}
