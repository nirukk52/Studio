import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fal } from "@fal-ai/client";
import type { GenerateVideoRequest, VideoGenerationProvider } from "./videoGenerationProvider.js";

interface FalSubscribeResponse {
  data?: {
    video?: {
      url?: string;
    };
  };
}

/**
 * Why this exists:
 * It maps local image extensions to MIME types for Fal data URI uploads.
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
 * It maps local output dimensions to Fal Veo aspect ratio input.
 */
function getAspectRatioForSize(size: GenerateVideoRequest["size"]): "16:9" | "9:16" {
  if (size === "1280x720" || size === "1792x1024") {
    return "16:9";
  }
  return "9:16";
}

/**
 * Why this exists:
 * It downloads generated Fal video bytes and saves the local mp4 output.
 */
async function downloadVideoFromUrl(videoUrl: string, outputPath: string): Promise<void> {
  const response = await fetch(videoUrl);
  if (!response.ok) {
    throw new Error(`Failed to download Fal generated video: ${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  await writeFile(outputPath, Buffer.from(arrayBuffer));
}

/**
 * Why this exists:
 * It converts a local image into a Fal-compatible base64 data URI.
 */
async function buildImageDataUri(imagePath: string): Promise<string> {
  const resolvedPath = path.resolve(imagePath);
  const imageBytes = await readFile(resolvedPath);
  return `data:${getMimeTypeForImagePath(resolvedPath)};base64,${imageBytes.toString("base64")}`;
}

/**
 * Why this exists:
 * It implements Fal-based Veo image-to-video generation behind the shared
 * provider interface used by the rendering activity.
 */
export class FalVideoProvider implements VideoGenerationProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {
    fal.config({ credentials: apiKey });
  }

  /**
   * Why this exists:
   * It runs one Fal Veo generation from one reference image and writes output.
   */
  async generateVideo(request: GenerateVideoRequest): Promise<void> {
    const firstFrameDataUri = await buildImageDataUri(request.sourceImagePath);
    const lastFrameDataUri = request.endFrameImagePath
      ? await buildImageDataUri(request.endFrameImagePath)
      : firstFrameDataUri;
    const usesFirstLastEndpoint = this.model.includes("first-last-frame-to-video");
    const result = (await fal.subscribe(this.model, {
      input: usesFirstLastEndpoint
        ? {
            prompt: request.prompt,
            first_frame_url: firstFrameDataUri,
            last_frame_url: lastFrameDataUri,
            aspect_ratio: getAspectRatioForSize(request.size),
            duration: `${request.seconds}s`,
            generate_audio: false,
            resolution: "720p"
          }
        : {
            prompt: request.prompt,
            image_url: firstFrameDataUri,
            aspect_ratio: getAspectRatioForSize(request.size),
            duration: `${request.seconds}s`,
            generate_audio: false,
            resolution: "720p"
          },
      logs: true
    })) as FalSubscribeResponse;

    const videoUrl = result.data?.video?.url;
    if (!videoUrl) {
      throw new Error("Fal response missing generated video URL.");
    }
    await downloadVideoFromUrl(videoUrl, request.outputVideoPath);
  }
}
