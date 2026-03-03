import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { GoogleGenAI } from "@google/genai";
import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult
} from "../shared/types.js";

const DEFAULT_MODEL = "gemini-3-pro-image-preview";
const execFileAsync = promisify(execFile);
const BASE_CAMERA_SPEC_PROMPT =
  [
    "Shot on a full-frame Canon R5 camera at f/8, sharp focus on the textured apparel with a moderate depth of field to keep the background woodwork details visible, soft 45-degree directional lighting with a subtle rim light.",
    "Fabric realism lock: preserve physically plausible cloth behavior with gentle waviness, gravity-led drape fall, and natural micro-creases.",
    "Avoid unnaturally straight, flattened, or overly tensioned cloth surfaces."
  ].join(" ");

/**
 * Why this exists:
 * It allows activities to attach optional reference images that steer output
 * framing/angle while reusing the same shared generation utility.
 */
export interface GenerateAngleImageOptions {
  referenceImagePaths?: string[];
}

/**
 * Why this exists:
 * It maps common file extensions to image MIME types for Gemini inline uploads.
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
 * It enforces an exact 9:16 image aspect ratio so user-facing output stays
 * compliant even when the model returns a near-9:16 size.
 */
async function enforceExactNineBySixteen(imagePath: string): Promise<void> {
  const script = `
from PIL import Image
p = r"""${imagePath}"""
img = Image.open(p)
w, h = img.size
# Largest exact 9:16 integer crop that fits current image.
k = min(w // 9, h // 16)
target_w = 9 * k
target_h = 16 * k
left = (w - target_w) // 2
top = (h - target_h) // 2
img = img.crop((left, top, left + target_w, top + target_h))
img.save(p)
`;

  try {
    await execFileAsync("python3", ["-c", script]);
  } catch (error) {
    throw new Error(`Failed to enforce exact 9:16 output: ${String(error)}`);
  }
}

/**
 * Why this exists:
 * It centralizes shared Gemini image-generation flow so activities only specify
 * angle-specific prompt and default output filename.
 */
export async function generateAngleImage(
  input: GenerateAngleImageInput,
  prompt: string,
  defaultOutputFileName: string,
  options?: GenerateAngleImageOptions
): Promise<GenerateAngleImageResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }

  const inputImagePath = path.resolve(input.inputImagePath);
  const outputDir = path.resolve(input.outputDir);
  const outputFileName = input.outputFileName ?? defaultOutputFileName;
  const model = input.model ?? DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  const imageBuffer = await readFile(inputImagePath);
  const contents: Array<
    { inlineData: { mimeType: string; data: string } } | { text: string }
  > = [{ inlineData: { mimeType: "image/png", data: imageBuffer.toString("base64") } }];

  const referenceImagePaths = options?.referenceImagePaths ?? [];
  for (const referenceImagePath of referenceImagePaths) {
    const resolvedReferenceImagePath = path.resolve(referenceImagePath);
    const referenceBuffer = await readFile(resolvedReferenceImagePath);
    contents.push({
      inlineData: {
        mimeType: getMimeTypeForImagePath(resolvedReferenceImagePath),
        data: referenceBuffer.toString("base64")
      }
    });
  }
  const promptWithCameraSpecs = `${BASE_CAMERA_SPEC_PROMPT} ${prompt}`;
  contents.push({ text: promptWithCameraSpecs });

  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: {
        aspectRatio: "9:16"
      }
    }
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((part) => {
    const mimeType = part.inlineData?.mimeType;
    const data = part.inlineData?.data;
    return Boolean(data) && typeof mimeType === "string" && mimeType.startsWith("image/");
  });

  if (!imagePart) {
    throw new Error("Gemini response did not include an image payload.");
  }

  const imageData = imagePart.inlineData?.data;
  if (!imageData) {
    throw new Error("Gemini image payload is empty.");
  }

  await mkdir(outputDir, { recursive: true });
  const outputImagePath = path.join(outputDir, outputFileName);
  await writeFile(outputImagePath, Buffer.from(imageData, "base64"));
  await enforceExactNineBySixteen(outputImagePath);

  return {
    outputImagePath,
    model,
    promptUsed: promptWithCameraSpecs
  };
}
