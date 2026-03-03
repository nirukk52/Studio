import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult,
  ShowcaseShotName
} from "../shared/types.js";
import { generateAngleImage } from "../utils/generateAngleImage.js";

const END_FRAME_PROMPT_PREFIX = [
  "Create a strict 9:16 photoreal ending frame from the provided shot reference image.",
  "Identity lock: keep exactly the same mannequin stand, outfit, jewelry, turban, embroidery, colors, and lighting.",
  "Background lock: keep the same carved wooden door/panels and same floor character.",
  "Fabric realism lock: preserve natural drape, subtle waviness, and physically plausible crease fall consistent with the garment cloth type.",
  "No text, no style transfer, no extra objects, no identity changes."
].join(" ");

/**
 * Why this exists:
 * It carries deterministic input for one end-frame activity so the end-frame
 * workflow can fan out five activities in parallel with one shared shape.
 */
export interface GenerateShowcaseEndFrameInput {
  sourceImagePath: string;
  baseInputImagePath: string;
  outputDir: string;
  model?: string;
}

/**
 * Why this exists:
 * It standardizes one end-frame activity result used by downstream video prompts.
 */
export interface GenerateShowcaseEndFrameResult {
  shotName: ShowcaseShotName;
  endFrameImagePath: string;
}

/**
 * Why this exists:
 * It routes generation through the shared Gemini utility while allowing each
 * shot to define its own destination filename and end-frame intent.
 */
async function generateEndFrameWithPrompt(
  input: GenerateShowcaseEndFrameInput,
  shotName: ShowcaseShotName,
  prompt: string,
  outputFileName: string
): Promise<GenerateShowcaseEndFrameResult> {
  const activityInput: GenerateAngleImageInput = {
    inputImagePath: input.sourceImagePath,
    outputDir: input.outputDir,
    outputFileName,
    model: input.model
  };
  const result: GenerateAngleImageResult = await generateAngleImage(
    activityInput,
    [END_FRAME_PROMPT_PREFIX, prompt].join(" "),
    outputFileName
  );
  return { shotName, endFrameImagePath: result.outputImagePath };
}

/**
 * Why this exists:
 * It creates the endpoint frame for the sweeping arc shot so the camera move
 * can resolve to a stable cinematic midpoint.
 */
export async function generateSweepingArcEndFrame(
  input: GenerateShowcaseEndFrameInput
): Promise<GenerateShowcaseEndFrameResult> {
  return generateEndFrameWithPrompt(
    input,
    "sweeping-arc",
    "Resolve toward a centered composition after a semi-circular movement with stable framing and premium ad-quality realism.",
    "end-frame-01-sweeping-arc.png"
  );
}

/**
 * Why this exists:
 * It creates the endpoint frame for the primary parallax shot where texture
 * detail remains hero while background drift settles naturally.
 */
export async function generateTextureParallaxEndFrame(
  input: GenerateShowcaseEndFrameInput
): Promise<GenerateShowcaseEndFrameResult> {
  return generateEndFrameWithPrompt(
    input,
    "texture-parallax",
    "Resolve at a tactile close-up hero composition with sharp embroidery and controlled horizontal parallax look.",
    "end-frame-02-texture-parallax.png"
  );
}

/**
 * Why this exists:
 * It creates the endpoint frame for the vertical track so the upward reveal
 * can finish at chest-detail priority without losing identity fidelity.
 */
export async function generateVerticalTrackEndFrame(
  input: GenerateShowcaseEndFrameInput
): Promise<GenerateShowcaseEndFrameResult> {
  return generateEndFrameWithPrompt(
    input,
    "vertical-track",
    "Resolve at an upper torso reveal with chest embroidery emphasis and elegant vertical movement continuity.",
    "end-frame-03-vertical-track.png"
  );
}

/**
 * Why this exists:
 * It creates the endpoint frame for the top-shoulder parallax variant so this
 * premium angle can close in a stable, ad-ready composition.
 */
export async function generateTextureParallaxTopShoulderEndFrame(
  input: GenerateShowcaseEndFrameInput
): Promise<GenerateShowcaseEndFrameResult> {
  return generateEndFrameWithPrompt(
    input,
    "texture-parallax-top-shoulder",
    "Resolve in a top-shoulder premium composition with strong depth texture and crisp upper garment contour detail.",
    "end-frame-04-texture-parallax-top-shoulder.png"
  );
}

/**
 * Why this exists:
 * It enforces the business requirement that the grand-finale endpoint is always
 * the original base input image, not a regenerated approximation.
 */
export async function generateGrandFinaleHeroCenterEndFrame(
  input: GenerateShowcaseEndFrameInput
): Promise<GenerateShowcaseEndFrameResult> {
  return {
    shotName: "grand-finale-hero-center",
    endFrameImagePath: input.baseInputImagePath
  };
}
