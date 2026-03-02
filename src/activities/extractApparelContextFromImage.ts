import { readFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";

const DEFAULT_DESCRIPTOR_MODEL = "gemini-2.5-flash";

/**
 * Why this exists:
 * It maps local image extensions to MIME types for Gemini inline upload.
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
 * It normalizes text parts from Gemini responses so workflows can consume one
 * compact apparel descriptor string for prompt-state generation.
 */
function readTextFromGeminiResponse(
  response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>
): string {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const joined = parts
    .map((part) => part.text?.trim())
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .trim();
  if (!joined) {
    throw new Error("Gemini apparel descriptor response was empty.");
  }
  return joined;
}

/**
 * Why this exists:
 * It generates one concise apparel descriptor from the base input image so all
 * video prompts can include auto-extracted garment context once per run.
 */
export async function extractApparelContextFromImage(inputImagePath: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }
  const model = process.env.APPAREL_DESCRIPTOR_MODEL ?? DEFAULT_DESCRIPTOR_MODEL;
  const resolvedImagePath = path.resolve(inputImagePath);
  const imageBuffer = await readFile(resolvedImagePath);
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          mimeType: getMimeTypeForImagePath(resolvedImagePath),
          data: imageBuffer.toString("base64")
        }
      },
      {
        text: [
          "You are extracting apparel details for premium ad-video prompt conditioning.",
          "Describe only garment-relevant visual attributes from this image in one compact paragraph.",
          "Include silhouette, textile, color palette, embroidery style, collar/cuff traits, layering, accessories, and premium weddingwear cues.",
          "Do not describe camera movement. Do not mention room/background. No markdown."
        ].join(" ")
      }
    ],
    config: {
      responseModalities: ["TEXT"]
    }
  });
  return readTextFromGeminiResponse(response);
}
