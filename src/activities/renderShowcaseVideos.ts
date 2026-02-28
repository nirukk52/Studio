import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import type {
  RenderShowcaseVideoInput,
  ShowcaseVideoResult
} from "../shared/types.js";

const DEFAULT_VEO_MODEL = "veo-3.1-generate-preview";
const POLL_INTERVAL_MS = 10000;
const MAX_POLL_ATTEMPTS = 120;
const COMMON_GUARDRAILS = [
  "Strict guardrails:",
  "Only camera moves; mannequin, outfit, draping, folds, embroidery, jewelry, turban, stand, and background remain unchanged.",
  "No morphing, no garment flutter, no object deformation, no subject motion, no lighting flicker.",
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
 * It maps image file extensions to MIME types for Veo image-conditioned requests.
 */
function getMimeTypeForImagePath(imagePath: string): string {
  const extension = path.extname(imagePath).toLowerCase();
  if (extension === ".png") {
    return "image/png";
  }
  if (extension === ".jpg" || extension === ".jpeg") {
    return "image/jpeg";
  }
  if (extension === ".webp") {
    return "image/webp";
  }
  return "image/png";
}

/**
 * Why this exists:
 * It downloads a generated video from URI using API key auth fallback.
 */
async function downloadVideoFromUri(videoUri: string, apiKey: string, outputPath: string): Promise<void> {
  const url = new URL(videoUri);
  if (!url.searchParams.has("key")) {
    url.searchParams.set("key", apiKey);
  }
  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Failed to download generated video: ${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  await writeFile(outputPath, Buffer.from(arrayBuffer));
}

/**
 * Why this exists:
 * It polls Veo long-running generation until completion or timeout.
 */
async function waitForVideoOperation(
  ai: GoogleGenAI,
  initialOperation: Awaited<ReturnType<GoogleGenAI["models"]["generateVideos"]>>
): Promise<Awaited<ReturnType<GoogleGenAI["operations"]["getVideosOperation"]>>> {
  let operation = initialOperation;
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    if (operation.done) {
      return operation;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    operation = await ai.operations.getVideosOperation({ operation });
  }
  throw new Error("Timed out waiting for Veo video generation operation.");
}

/**
 * Why this exists:
 * It renders one Veo 3 video from an input frame with strict camera-only
 * motion guardrails and writes a local mp4 file.
 */
async function renderSingleShot(
  ai: GoogleGenAI,
  input: RenderShowcaseVideoInput,
  model: string,
  apiKey: string
): Promise<ShowcaseVideoResult> {
  const sourceImagePath = path.resolve(input.sourceImagePath);
  const outputDir = path.resolve(input.outputDir);
  await mkdir(outputDir, { recursive: true });
  const outputVideoPath = path.join(outputDir, input.outputFileName);
  const imageBytes = await readFile(sourceImagePath);
  await assertFileExists(sourceImagePath);

  const operation = await ai.models.generateVideos({
    model,
    prompt: [
      input.prompt,
      "Render a silent clip with no soundtrack, narration, ambient audio, or sound effects.",
      COMMON_GUARDRAILS
    ].join(" "),
    image: {
      imageBytes: imageBytes.toString("base64"),
      mimeType: getMimeTypeForImagePath(sourceImagePath)
    },
    config: {
      aspectRatio: "9:16",
      durationSeconds: 4,
      numberOfVideos: 1
    }
  });

  const completedOperation = await waitForVideoOperation(ai, operation);
  if (completedOperation.error) {
    throw new Error(`Veo operation failed: ${JSON.stringify(completedOperation.error)}`);
  }

  const generatedVideo = completedOperation.response?.generatedVideos?.[0]?.video;
  if (!generatedVideo) {
    throw new Error("Veo response missing generated video.");
  }

  if (generatedVideo.videoBytes) {
    await writeFile(outputVideoPath, Buffer.from(generatedVideo.videoBytes, "base64"));
  } else if (generatedVideo.uri) {
    await downloadVideoFromUri(generatedVideo.uri, apiKey, outputVideoPath);
  } else {
    throw new Error("Generated video has neither bytes nor URI.");
  }

  return {
    shotName: input.shotName,
    sourceImagePath,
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
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }
  const model = process.env.VEO_MODEL ?? DEFAULT_VEO_MODEL;
  const ai = new GoogleGenAI({ apiKey });
  return renderSingleShot(ai, input, model, apiKey);
}
