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
  defaultOutputFileName: string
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
  const response = await ai.models.generateContent({
    model,
    contents: [
      { inlineData: { mimeType: "image/png", data: imageBuffer.toString("base64") } },
      { text: prompt }
    ],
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
    promptUsed: prompt
  };
}
