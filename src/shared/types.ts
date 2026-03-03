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
 * It provides a stable key for each showcase frame so workflows can map
 * generated images to the right camera-move video shot deterministically.
 */
export type ShowcaseImageKey =
  | "front"
  | "fourOClock"
  | "eightOClock"
  | "bottomFocus"
  | "sideView";

/**
 * Why this exists:
 * It standardizes one image entry in the first workflow output so downstream
 * workflows consume a single list shape rather than multiple ad-hoc fields.
 */
export interface ShowcaseImageResult {
  key: ShowcaseImageKey;
  imagePath: string;
}

/**
 * Why this exists:
 * It captures the first workflow output as the exact five images needed by
 * the video workflow, including the original front image.
 */
export interface GenerateShowcaseImagesResult {
  input: GenerateAngleImageInput;
  images: ShowcaseImageResult[];
}

/**
 * Why this exists:
 * It standardizes canonical shot identifiers so image, end-frame, and video
 * stages can stay aligned without fragile string literals.
 */
export type ShowcaseShotName =
  | "sweeping-arc"
  | "texture-parallax"
  | "vertical-track"
  | "texture-parallax-top-shoulder"
  | "grand-finale-hero-center";

/**
 * Why this exists:
 * It captures one generated end-frame image tied to a specific shot.
 */
export interface ShowcaseEndFrameResult {
  shotName: ShowcaseShotName;
  endFrameImagePath: string;
}

/**
 * Why this exists:
 * It carries all shot end-frame outputs generated in parallel before rendering
 * so providers can be guided toward a deterministic visual endpoint.
 */
export interface GenerateShowcaseEndFramesResult {
  input: GenerateAngleImageInput;
  endFrames: ShowcaseEndFrameResult[];
}

/**
 * Why this exists:
 * It carries structured fabric-behavior descriptors extracted from the base
 * image so all prompts can respect cloth type, fall, and crease realism.
 */
export interface ApparelContextDescriptor {
  clothType: string;
  textureNotes: string;
  drapeBehavior: string;
  creaseBehavior: string;
  promptContext: string;
}

/**
 * Why this exists:
 * It captures the full image + end-frame state consumed by video orchestration.
 */
export interface BuildShowcaseVideosInput {
  images: GenerateShowcaseImagesResult;
  endFrames: GenerateShowcaseEndFramesResult;
  apparelContextFromInput?: ApparelContextDescriptor;
  promptConfig?: {
    shopAdditionalContext?: string;
    baseRoomContext?: string;
    enableApparelContext?: boolean;
    apparelContext?: string;
    cinematographyContext?: string;
  };
  customShotPlan?: {
    shotName: string;
    sourceImagePath: string;
    endFrameImagePath: string;
    outputFileName: string;
    shotPrompt: string;
  }[];
}

/**
 * Why this exists:
 * It standardizes one rendered camera-move video entry so callers can map
 * output files to specific showcase shot styles.
 */
export interface ShowcaseVideoResult {
  shotName: string;
  sourceImagePath: string;
  baseImagePath: string;
  endFrameImagePath: string;
  outputVideoPath: string;
}

/**
 * Why this exists:
 * It captures the full result from the apparel video showcase workflow,
 * including the original image-generation input for downstream chaining.
 */
export interface ShowcaseVideosResult {
  input: GenerateAngleImageInput;
  videos: ShowcaseVideoResult[];
}

/**
 * Why this exists:
 * It defines one reusable activity payload so every video shot is rendered by
 * the same activity implementation without code duplication.
 */
export interface RenderShowcaseVideoInput {
  shotName: string;
  sourceImagePath: string;
  baseImagePath: string;
  endFrameImagePath: string;
  outputFileName: string;
  prompt: string;
  outputDir: string;
}
