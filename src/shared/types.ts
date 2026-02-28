/**
 * Why this exists:
 * It provides a single shared contract so workflow, activity, worker, and client
 * all serialize/deserialize the same payload shape safely.
 */
export interface GenerateAngleImageInput {
  inputImagePath: string;
  outputDir: string;
  outputFileName?: string;
  model?: string;
}

/**
 * Why this exists:
 * It standardizes the activity/workflow result so callers can reliably locate
 * the generated file and inspect generation metadata.
 */
export interface GenerateAngleImageResult {
  outputImagePath: string;
  model: string;
  promptUsed: string;
}

/**
 * Why this exists:
 * It captures both parallel angle outputs from the same workflow execution so
 * callers can consume 4 o'clock and 8 o'clock images together.
 */
export interface GenerateDualAngleImageResult {
  fourOClock: GenerateAngleImageResult;
  eightOClock: GenerateAngleImageResult;
}
