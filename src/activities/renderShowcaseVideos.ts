import { access, mkdir } from "node:fs/promises";
import path from "node:path";
import type {
  RenderShowcaseVideoInput,
  ShowcaseVideoResult
} from "../shared/types.js";
import { FalVideoProvider } from "./falVideoProvider.js";
import { OpenAiSoraVideoProvider } from "./openAiSoraVideoProvider.js";
import type { VideoGenerationProvider } from "./videoGenerationProvider.js";
import { VeoVideoProvider } from "./veoVideoProvider.js";

const DEFAULT_SORA_MODEL = "sora-2";
const DEFAULT_VEO_MODEL = "veo-3.1-generate-preview";
const DEFAULT_FAL_MODEL = "fal-ai/veo3.1/fast/first-last-frame-to-video";
const DEFAULT_VIDEO_PROVIDER = "fal";
const ENFORCED_VIDEO_SIZE = "720x1280";
const COMMON_GUARDRAILS = [
  "Strict guardrails:",
  "Only camera moves; mannequin, outfit, draping, folds, embroidery, jewelry, turban, stand, and background remain unchanged.",
  "No morphing, no non-physical garment flutter, no object deformation, no subject motion, no lighting flicker.",
  "Preserve cloth realism with subtle gravity-led fall, soft waviness, and natural crease continuity consistent with the extracted cloth type.",
  "No text, logos, overlays, titles, captions, watermarks, or UI.",
  "No cuts or scene transitions.",
  "Hyper-realistic texture and stitch fidelity throughout the clip."
].join(" ");

/**
 * Why this exists:
 * It verifies required input images exist before expensive rendering starts.
 */
async function assertFileExists(filePath: string): Promise<void> {
  try {
    await access(filePath);
  } catch {
    throw new Error(`Required image not found: ${filePath}`);
  }
}

/**
 * Why this exists:
 * It renders one Sora 2 video from an input frame with strict camera-only
 * motion guardrails and writes a local mp4 file through a provider interface.
 */
async function renderSingleShot(
  provider: VideoGenerationProvider,
  input: RenderShowcaseVideoInput,
  size: "720x1280" | "1280x720" | "1024x1792" | "1792x1024"
): Promise<ShowcaseVideoResult> {
  const sourceImagePath = path.resolve(input.sourceImagePath);
  const baseImagePath = path.resolve(input.baseImagePath);
  const endFrameImagePath = path.resolve(input.endFrameImagePath);
  const outputDir = path.resolve(input.outputDir);
  await mkdir(outputDir, { recursive: true });
  const outputVideoPath = path.join(outputDir, input.outputFileName);
  await assertFileExists(sourceImagePath);
  await assertFileExists(baseImagePath);
  await assertFileExists(endFrameImagePath);
  await provider.generateVideo({
    prompt: [
      input.prompt,
      "Source image is the start frame. Keep room geometry faithful to the original base input image context at all times.",
      "Target endpoint should visually settle on the provided end-frame composition.",
      "Render a silent clip with no soundtrack, narration, ambient audio, or sound effects.",
      COMMON_GUARDRAILS
    ].join(" "),
    sourceImagePath,
    endFrameImagePath,
    outputVideoPath,
    seconds: "4",
    size
  });

  return {
    shotName: input.shotName,
    sourceImagePath,
    baseImagePath,
    endFrameImagePath,
    outputVideoPath
  };
}

/**
 * Why this exists:
 * It renders one showcase clip from one image so workflows can fan out to
 * parallel activities for all shots without duplicating rendering code.
 */
export async function renderShowcaseVideo(
  input: RenderShowcaseVideoInput
): Promise<ShowcaseVideoResult> {
  const providerName = (process.env.VIDEO_PROVIDER ?? DEFAULT_VIDEO_PROVIDER).toLowerCase();
  const soraModel = process.env.SORA_MODEL ?? DEFAULT_SORA_MODEL;
  let provider: VideoGenerationProvider;
  if (providerName === "fal") {
    const apiKey = process.env.FAL_KEY;
    if (!apiKey) {
      throw new Error("Missing FAL_KEY environment variable for VIDEO_PROVIDER=fal.");
    }
    provider = new FalVideoProvider(apiKey, process.env.FAL_MODEL ?? DEFAULT_FAL_MODEL);
  } else if (providerName === "veo") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Missing GEMINI_API_KEY environment variable for VIDEO_PROVIDER=veo.");
    }
    provider = new VeoVideoProvider(apiKey, process.env.VEO_MODEL ?? DEFAULT_VEO_MODEL);
  } else if (providerName === "sora") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("Missing OPENAI_API_KEY environment variable for VIDEO_PROVIDER=sora.");
    }
    provider = new OpenAiSoraVideoProvider(apiKey, soraModel);
  } else {
    throw new Error(`Unsupported VIDEO_PROVIDER: ${providerName}. Use "fal", "sora", or "veo".`);
  }
  return renderSingleShot(provider, input, ENFORCED_VIDEO_SIZE);
}
