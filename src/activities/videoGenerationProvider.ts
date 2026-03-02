/**
 * Why this exists:
 * It provides a stable contract for video generation providers so activities
 * can swap vendor implementations without changing workflow orchestration.
 */
export interface GenerateVideoRequest {
  prompt: string;
  sourceImagePath: string;
  endFrameImagePath?: string;
  outputVideoPath: string;
  seconds: "4" | "8" | "12";
  size: "720x1280" | "1280x720" | "1024x1792" | "1792x1024";
}

/**
 * Why this exists:
 * It abstracts provider-specific APIs behind one method the Temporal activity
 * can call for deterministic orchestration boundaries and easier migrations.
 */
export interface VideoGenerationProvider {
  generateVideo(request: GenerateVideoRequest): Promise<void>;
}
