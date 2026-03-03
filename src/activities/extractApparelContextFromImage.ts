import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import type { ApparelContextDescriptor } from "../shared/types.js";

const DEFAULT_DESCRIPTOR_MODEL = "gemini-2.5-flash";
const APPAREL_CONTEXT_CACHE_FILE = "metadata/apparel-context.json";

/**
 * Why this exists:
 * It carries extraction inputs so this activity can cache descriptor output
 * inside the same versioned output directory as generated assets.
 */
export interface ExtractApparelContextInput {
  inputImagePath: string;
  outputDir: string;
}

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
 * It normalizes model output to one strict descriptor shape so downstream
 * prompt builders can consume cloth parameters safely.
 */
function parseDescriptorFromModelText(modelText: string): ApparelContextDescriptor {
  const parsed = JSON.parse(modelText) as Partial<ApparelContextDescriptor>;
  if (!parsed.clothType || !parsed.textureNotes || !parsed.drapeBehavior || !parsed.creaseBehavior) {
    throw new Error("Model apparel descriptor JSON is missing required fields.");
  }
  const promptContext =
    parsed.promptContext ??
    [
      `Cloth type: ${parsed.clothType}.`,
      `Texture notes: ${parsed.textureNotes}.`,
      `Drape behavior: ${parsed.drapeBehavior}.`,
      `Crease behavior: ${parsed.creaseBehavior}.`,
      "Preserve natural cloth gravity, soft waviness, and physically plausible fold fall."
    ].join(" ");
  return {
    clothType: parsed.clothType.trim(),
    textureNotes: parsed.textureNotes.trim(),
    drapeBehavior: parsed.drapeBehavior.trim(),
    creaseBehavior: parsed.creaseBehavior.trim(),
    promptContext: promptContext.trim()
  };
}

/**
 * Why this exists:
 * It generates one structured apparel descriptor from the base input image and
 * caches it in the versioned output folder for deterministic prompt reuse.
 */
export async function extractApparelContextFromImage(
  input: ExtractApparelContextInput
): Promise<ApparelContextDescriptor> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }
  const model = process.env.APPAREL_DESCRIPTOR_MODEL ?? DEFAULT_DESCRIPTOR_MODEL;
  const resolvedImagePath = path.resolve(input.inputImagePath);
  const resolvedOutputDir = path.resolve(input.outputDir);
  const cachePath = path.join(resolvedOutputDir, APPAREL_CONTEXT_CACHE_FILE);
  await mkdir(path.dirname(cachePath), { recursive: true });
  try {
    const existing = await readFile(cachePath, "utf8");
    return parseDescriptorFromModelText(existing);
  } catch {
    // Cache miss or invalid cache: generate a fresh descriptor below.
  }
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
          "You are extracting cloth physics and garment descriptors for premium image/video prompt conditioning.",
          "Return strict JSON only with keys: clothType, textureNotes, drapeBehavior, creaseBehavior, promptContext.",
          "clothType must name likely fabric family (for example linen blend, cotton-silk, jacquard, brocade, etc.) based on visual cues.",
          "drapeBehavior and creaseBehavior must describe realistic physical fall, subtle waviness, and natural fold behavior.",
          "promptContext must be one concise paragraph that can be inserted directly into generation prompts.",
          "Do not describe camera moves. Do not mention room/background. No markdown."
        ].join(" ")
      }
    ],
    config: {
      responseModalities: ["TEXT"]
    }
  });
  const descriptor = parseDescriptorFromModelText(readTextFromGeminiResponse(response));
  await writeFile(cachePath, JSON.stringify(descriptor, null, 2), "utf8");
  return descriptor;
}
