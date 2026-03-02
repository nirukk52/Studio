import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import type { GenerateVideoRequest, VideoGenerationProvider } from "./videoGenerationProvider.js";

const OPENAI_API_BASE_URL = "https://api.openai.com/v1";
const POLL_INTERVAL_MS = 10000;
const MAX_POLL_ATTEMPTS = 120;
const execFileAsync = promisify(execFile);

interface OpenAiVideoJob {
  id: string;
  status: "queued" | "in_progress" | "completed" | "failed";
  error?: { code?: string; message?: string };
}

/**
 * Why this exists:
 * It maps local image extensions to MIME types for OpenAI multipart uploads.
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
 * It centralizes OpenAI HTTP error handling for Sora requests.
 */
async function throwIfNotOk(response: Response, fallbackMessage: string): Promise<void> {
  if (response.ok) {
    return;
  }
  let errorMessage = fallbackMessage;
  try {
    const errorPayload = (await response.json()) as { error?: { message?: string } };
    if (errorPayload.error?.message) {
      errorMessage = errorPayload.error.message;
    }
  } catch {
    // Keep fallback when body is not JSON.
  }
  throw new Error(`${fallbackMessage}: ${response.status} ${response.statusText} - ${errorMessage}`);
}

/**
 * Why this exists:
 * It implements Sora 2 generation using OpenAI's video job API and polling.
 */
export class OpenAiSoraVideoProvider implements VideoGenerationProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string
  ) {}

  /**
   * Why this exists:
   * It creates one video job, waits for completion, and saves mp4 output.
   */
  async generateVideo(request: GenerateVideoRequest): Promise<void> {
    const sourceImagePath = path.resolve(request.sourceImagePath);
    const resizedReferenceImagePath = await this.resizeReferenceImageToSoraSize(
      sourceImagePath,
      request.size
    );
    const imageBytes = await readFile(resizedReferenceImagePath);
    const form = new FormData();
    form.set("model", this.model);
    form.set("prompt", request.prompt);
    form.set("seconds", request.seconds);
    form.set("size", request.size);
    form.set(
      "input_reference",
      new Blob([imageBytes], { type: getMimeTypeForImagePath(resizedReferenceImagePath) }),
      path.basename(resizedReferenceImagePath)
    );

    try {
      const createResponse = await fetch(`${OPENAI_API_BASE_URL}/videos`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`
        },
        body: form
      });
      await throwIfNotOk(createResponse, "OpenAI Sora video creation failed");
      const createdJob = (await createResponse.json()) as OpenAiVideoJob;
      const completedJob = await this.waitForCompletion(createdJob.id);
      if (completedJob.status !== "completed") {
        const detail = completedJob.error?.message ?? "Unknown video generation error.";
        throw new Error(`OpenAI Sora video generation failed: ${detail}`);
      }
      await this.downloadVideoContent(completedJob.id, request.outputVideoPath);
    } finally {
      if (resizedReferenceImagePath !== sourceImagePath) {
        await rm(path.dirname(resizedReferenceImagePath), { recursive: true, force: true });
      }
    }
  }

  /**
   * Why this exists:
   * Sora requires reference image dimensions to match requested output size.
   */
  private async resizeReferenceImageToSoraSize(
    sourceImagePath: string,
    size: GenerateVideoRequest["size"]
  ): Promise<string> {
    const [width, height] = size.split("x");
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "sora-ref-"));
    const resizedPath = path.join(tempDir, "input-reference.png");
    await execFileAsync("sips", [
      "-s",
      "format",
      "png",
      "-z",
      height,
      width,
      sourceImagePath,
      "--out",
      resizedPath
    ]);
    return resizedPath;
  }

  /**
   * Why this exists:
   * It polls OpenAI until the video job exits queued/in-progress states.
   */
  private async waitForCompletion(videoId: string): Promise<OpenAiVideoJob> {
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
      const response = await fetch(`${OPENAI_API_BASE_URL}/videos/${videoId}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`
        }
      });
      await throwIfNotOk(response, "Failed to retrieve OpenAI video job");
      const job = (await response.json()) as OpenAiVideoJob;
      if (job.status === "completed" || job.status === "failed") {
        return job;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
    throw new Error("Timed out waiting for OpenAI Sora video generation.");
  }

  /**
   * Why this exists:
   * It fetches generated mp4 bytes from OpenAI and writes local output file.
   */
  private async downloadVideoContent(videoId: string, outputVideoPath: string): Promise<void> {
    const response = await fetch(`${OPENAI_API_BASE_URL}/videos/${videoId}/content`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.apiKey}`
      }
    });
    await throwIfNotOk(response, "Failed to download OpenAI generated video");
    const arrayBuffer = await response.arrayBuffer();
    await writeFile(outputVideoPath, Buffer.from(arrayBuffer));
  }
}
