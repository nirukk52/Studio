import { Client, Connection } from "@temporalio/client";
import path from "node:path";
import type { BuildShowcaseVideosInput } from "./shared/types.js";
import {
  resolveLatestVersionOutputDir,
  resolveNextVersionOutputDir
} from "./utils/versionedOutputPath.js";
import { videoShowcaseWorkflow } from "./workflows/videoShowcaseWorkflow.js";

const DEFAULT_OUTPUT_SUBDIR = "custom-existing-image-videos";
const CAMERA_MOTION_GUARDRAILS = [
  "Camera-motion lock:",
  "Use only cinematic dolly or slider movement with steady roll-off and physically stabilized motion.",
  "Absolutely no handheld feel, no gimbal-style drift, no micro-jitter, no wobble, and no shake."
].join(" ");

/**
 * Why this exists:
 * It runs a focused 4-shot video-only pipeline from existing pre-generated
 * start images, without re-running image-angle generation.
 */
async function runExistingImageVideoWorkflow(): Promise<void> {
  const baseImagePath = path.resolve(process.env.BASE_IMAGE_PATH ?? "./input/base_input_2.PNG");
  const outputsRoot = path.resolve(process.env.OUTPUT_DIR ?? "./outputs");
  const onlyShotName = process.env.ONLY_SHOT_NAME?.trim().toLowerCase();
  const latestVersionOutputDir = await resolveLatestVersionOutputDir(outputsRoot, baseImagePath);
  const versionedOutputDir = await resolveNextVersionOutputDir(outputsRoot, baseImagePath);
  const outputDir = path.join(versionedOutputDir, DEFAULT_OUTPUT_SUBDIR);
  const fourOClockImagePath = path.resolve(
    process.env.FOUR_OCLOCK_IMAGE_PATH ??
      path.join(latestVersionOutputDir ?? outputsRoot, "four-oclock-view.png")
  );
  const eightOClockImagePath = path.resolve(
    process.env.EIGHT_OCLOCK_IMAGE_PATH ??
      path.join(latestVersionOutputDir ?? outputsRoot, "eight-oclock-view.png")
  );
  const bottomFocusImagePath = path.resolve(
    process.env.BOTTOM_FOCUS_IMAGE_PATH ??
      path.join(latestVersionOutputDir ?? outputsRoot, "bottom-focus-view.png")
  );

  const connection = await Connection.connect({
    address: process.env.TEMPORAL_ADDRESS ?? "localhost:7233"
  });
  const client = new Client({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE ?? "default"
  });

  const input: BuildShowcaseVideosInput = {
    images: {
      input: {
        inputImagePath: baseImagePath,
        outputDir,
        outputFileName: "unused.png",
        model: process.env.GEMINI_MODEL ?? "gemini-3-pro-image-preview"
      },
      images: [
        { key: "front", imagePath: baseImagePath },
        { key: "fourOClock", imagePath: fourOClockImagePath },
        { key: "eightOClock", imagePath: eightOClockImagePath },
        { key: "bottomFocus", imagePath: bottomFocusImagePath },
        { key: "sideView", imagePath: fourOClockImagePath }
      ]
    },
    endFrames: {
      input: {
        inputImagePath: baseImagePath,
        outputDir,
        outputFileName: "unused.png",
        model: process.env.GEMINI_MODEL ?? "gemini-3-pro-image-preview"
      },
      endFrames: []
    },
    promptConfig: {
      shopAdditionalContext: process.env.SHOP_ADDITIONAL_CONTEXT,
      baseRoomContext:
        process.env.VIDEO_BASE_ROOM_CONTEXT ??
        "Base room context is mandatory: use the original input room as spatial truth with the carved wooden door backdrop, existing store depth, and unchanged lighting continuity.",
      enableApparelContext: true,
      apparelContext: process.env.VIDEO_APPAREL_CONTEXT,
      cinematographyContext:
        [
          "All videos are captured with a Canon EOS R5 Mark II production cinema aesthetic.",
          "Use premium cinematic depth separation, natural bokeh, smooth motion cadence, luxury ad-grade realism, and strict camera-only movement.",
          CAMERA_MOTION_GUARDRAILS
        ].join(" ")
    },
    customShotPlan: [
      {
        shotName: "parallax-right-four-oclock",
        sourceImagePath: fourOClockImagePath,
        endFrameImagePath: fourOClockImagePath,
        outputFileName: "shot-01-parallax-right-four-oclock.mp4",
        shotPrompt:
          [
            "Slider-right dolly shot with steady cinematic roll-off and stabilized pacing.",
            "Keep subject stable while depth separation reads naturally, but keep the room background structurally locked to the base scene.",
            "The carved wooden door must stay closed, static, and unchanged with no sliding/opening motion or background object drift.",
            CAMERA_MOTION_GUARDRAILS
          ].join(" ")
      },
      {
        shotName: "parallax-left-eight-oclock",
        sourceImagePath: eightOClockImagePath,
        endFrameImagePath: eightOClockImagePath,
        outputFileName: "shot-02-parallax-left-eight-oclock.mp4",
        shotPrompt:
          [
            "Slider-left dolly shot with smooth stabilized lateral travel and steady cinematic roll behavior.",
            "Preserve garment identity and rich texture while background layers move with clear lateral depth separation.",
            CAMERA_MOTION_GUARDRAILS
          ].join(" ")
      },
      {
        shotName: "arc-four-to-eight",
        sourceImagePath: fourOClockImagePath,
        endFrameImagePath: eightOClockImagePath,
        outputFileName: "shot-03-arc-four-to-eight.mp4",
        shotPrompt:
          [
            "Dolly-slider arc move transitioning from a four-o-clock viewpoint to an eight-o-clock endpoint.",
            "Keep movement elegant, physically stabilized, and constant-speed with no abrupt acceleration.",
            CAMERA_MOTION_GUARDRAILS
          ].join(" ")
      },
      {
        shotName: "dolly-back-bottom-to-base",
        sourceImagePath: bottomFocusImagePath,
        endFrameImagePath: baseImagePath,
        outputFileName: "shot-04-dolly-back-bottom-to-base.mp4",
        shotPrompt:
          [
            "Very slow dolly backward movement starting from bottom-focus framing and resolving into the base-image composition.",
            "Maintain premium stabilized cinematic roll-off and continuous steady motion.",
            CAMERA_MOTION_GUARDRAILS
          ].join(" ")
      }
    ]
  };
  if (onlyShotName) {
    input.customShotPlan = input.customShotPlan?.filter(
      (shot) => shot.shotName.toLowerCase() === onlyShotName
    );
    if (!input.customShotPlan || input.customShotPlan.length === 0) {
      throw new Error(`No custom shot matched ONLY_SHOT_NAME="${onlyShotName}".`);
    }
  }

  const result = await client.workflow.execute(videoShowcaseWorkflow, {
    taskQueue: "image-angle-task-queue",
    workflowId: `existing-image-video-showcase-${Date.now()}`,
    args: [input]
  });

  console.log(`Generated custom videos in: ${outputDir}`);
  for (const video of result.videos) {
    console.log(`- ${video.shotName}: ${video.outputVideoPath}`);
  }
}

runExistingImageVideoWorkflow().catch((error) => {
  console.error("Existing-image video workflow execution failed:", error);
  process.exit(1);
});
