import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import type { GenerateVideoRequest, VideoGenerationProvider } from "./videoGenerationProvider.js";

const POLL_INTERVAL_MS = 10000;
const MAX_POLL_ATTEMPTS = 120;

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
 * It implements Veo generation behind the shared provider interface.
 */
export class VeoVideoProvider implements VideoGenerationProvider {
  private readonly ai: GoogleGenAI;

  constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  /**
   * Why this exists:
   * It creates one Veo video from a reference image and saves mp4 output.
   */
  async generateVideo(request: GenerateVideoRequest): Promise<void> {
    const sourceImagePath = path.resolve(request.sourceImagePath);
    const imageBytes = await readFile(sourceImagePath);
    const operation = await this.ai.models.generateVideos({
      model: this.model,
      prompt: request.prompt,
      image: {
        imageBytes: imageBytes.toString("base64"),
        mimeType: getMimeTypeForImagePath(sourceImagePath)
      },
      config: {
        aspectRatio: request.size === "1280x720" ? "16:9" : "9:16",
        durationSeconds: Number(request.seconds),
        numberOfVideos: 1
      }
    });
    const completedOperation = await waitForVideoOperation(this.ai, operation);
    if (completedOperation.error) {
      throw new Error(`Veo operation failed: ${JSON.stringify(completedOperation.error)}`);
    }

    const generatedVideo = completedOperation.response?.generatedVideos?.[0]?.video;
    if (!generatedVideo) {
      throw new Error("Veo response missing generated video.");
    }
    if (generatedVideo.videoBytes) {
      await writeFile(request.outputVideoPath, Buffer.from(generatedVideo.videoBytes, "base64"));
      return;
    }
    if (generatedVideo.uri) {
      await downloadVideoFromUri(generatedVideo.uri, this.apiKey, request.outputVideoPath);
      return;
    }
    throw new Error("Generated video has neither bytes nor URI.");
  }
}
