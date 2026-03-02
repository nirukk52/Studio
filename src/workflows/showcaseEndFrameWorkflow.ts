import { proxyActivities } from "@temporalio/workflow";
import type {
  GenerateShowcaseEndFramesResult,
  GenerateShowcaseImagesResult
} from "../shared/types.js";
import type {
  GenerateShowcaseEndFrameInput,
  GenerateShowcaseEndFrameResult
} from "../activities/generateShowcaseEndFrames.js";

const {
  generateSweepingArcEndFrame,
  generateTextureParallaxEndFrame,
  generateVerticalTrackEndFrame,
  generateTextureParallaxTopShoulderEndFrame,
  generateGrandFinaleHeroCenterEndFrame
} = proxyActivities<{
  /**
   * Why this exists:
   * It defines the sweeping-arc end-frame activity contract for workflow-safe
   * orchestration with timeout/retry policy.
   */
  generateSweepingArcEndFrame: (
    input: GenerateShowcaseEndFrameInput
  ) => Promise<GenerateShowcaseEndFrameResult>;
  /**
   * Why this exists:
   * It defines the texture-parallax end-frame activity contract.
   */
  generateTextureParallaxEndFrame: (
    input: GenerateShowcaseEndFrameInput
  ) => Promise<GenerateShowcaseEndFrameResult>;
  /**
   * Why this exists:
   * It defines the vertical-track end-frame activity contract.
   */
  generateVerticalTrackEndFrame: (
    input: GenerateShowcaseEndFrameInput
  ) => Promise<GenerateShowcaseEndFrameResult>;
  /**
   * Why this exists:
   * It defines the top-shoulder parallax end-frame activity contract.
   */
  generateTextureParallaxTopShoulderEndFrame: (
    input: GenerateShowcaseEndFrameInput
  ) => Promise<GenerateShowcaseEndFrameResult>;
  /**
   * Why this exists:
   * It defines the grand-finale end-frame activity contract where the endpoint
   * must map to the original base input image.
   */
  generateGrandFinaleHeroCenterEndFrame: (
    input: GenerateShowcaseEndFrameInput
  ) => Promise<GenerateShowcaseEndFrameResult>;
}>({
  startToCloseTimeout: "4 minutes",
  retry: {
    initialInterval: "3s",
    backoffCoefficient: 2,
    maximumAttempts: 2
  }
});

/**
 * Why this exists:
 * It builds five end-frame images in parallel from image-workflow outputs so
 * each video shot has a deterministic target endpoint before rendering.
 */
export async function showcaseEndFrameWorkflow(
  input: GenerateShowcaseImagesResult
): Promise<GenerateShowcaseEndFramesResult> {
  const normalizedOutputDir = input.input.outputDir.replace(/\/+$/, "");
  const outputDir = `${normalizedOutputDir}/end-frames`;
  const imagePathByKey = new Map(input.images.map((image) => [image.key, image.imagePath]));
  const model = input.input.model;
  const baseInputImagePath = input.input.inputImagePath;

  const sweepingArcInput: GenerateShowcaseEndFrameInput = {
    sourceImagePath: imagePathByKey.get("fourOClock") ?? baseInputImagePath,
    baseInputImagePath,
    outputDir,
    model
  };
  const textureParallaxInput: GenerateShowcaseEndFrameInput = {
    sourceImagePath: imagePathByKey.get("eightOClock") ?? baseInputImagePath,
    baseInputImagePath,
    outputDir,
    model
  };
  const verticalTrackInput: GenerateShowcaseEndFrameInput = {
    sourceImagePath: imagePathByKey.get("bottomFocus") ?? baseInputImagePath,
    baseInputImagePath,
    outputDir,
    model
  };
  const textureParallaxTopShoulderInput: GenerateShowcaseEndFrameInput = {
    sourceImagePath: imagePathByKey.get("sideView") ?? baseInputImagePath,
    baseInputImagePath,
    outputDir,
    model
  };
  const grandFinaleInput: GenerateShowcaseEndFrameInput = {
    sourceImagePath: baseInputImagePath,
    baseInputImagePath,
    outputDir,
    model
  };

  const endFrames = await Promise.all([
    generateSweepingArcEndFrame(sweepingArcInput),
    generateTextureParallaxEndFrame(textureParallaxInput),
    generateVerticalTrackEndFrame(verticalTrackInput),
    generateTextureParallaxTopShoulderEndFrame(textureParallaxTopShoulderInput),
    generateGrandFinaleHeroCenterEndFrame(grandFinaleInput)
  ]);

  return {
    input: input.input,
    endFrames
  };
}
