import type {
  GenerateShowcaseImagesResult,
  RenderShowcaseVideoInput,
  ShowcaseImageKey
} from "./types.js";

interface ShowcaseShotTemplate {
  shotName: string;
  imageKey: ShowcaseImageKey;
  outputFileName: string;
  prompt: string;
}

/**
 * Why this exists:
 * It centralizes all shot definitions in one place so both workflows and
 * activities can evolve without duplicating shot prompt/output metadata.
 */
const SHOT_TEMPLATES: ShowcaseShotTemplate[] = [
  {
    shotName: "dolly-in-front",
    imageKey: "front",
    outputFileName: "shot-01-dolly-in-front.mp4",
    prompt: [
      "A high-production-quality cinematic dolly-in on the front apparel frame.",
      "Camera starts at medium distance and gradually pushes in with premium stabilized dolly motion.",
      "Preserve exact drape silhouette, embroidery geometry, thread highlights, and fabric grain.",
      "No posture or cloth physics change; this is purely camera translation and mild optical push."
    ].join(" ")
  },
  {
    shotName: "gimbal-roll-four-oclock",
    imageKey: "fourOClock",
    outputFileName: "shot-02-gimbal-roll-four-oclock.mp4",
    prompt: [
      "A high-production-quality dolly arc around the 4 o'clock apparel angle.",
      "Use a subtle lateral dolly arc with micro parallax and premium cinematic stabilization.",
      "Keep embroidery crisp and realistic with unchanged cloth folds and trim contours.",
      "Motion is camera-only with no subject animation."
    ].join(" ")
  },
  {
    shotName: "gimbal-roll-eight-oclock",
    imageKey: "eightOClock",
    outputFileName: "shot-03-gimbal-roll-eight-oclock.mp4",
    prompt: [
      "A high-production-quality dolly arc around the 8 o'clock apparel angle.",
      "Camera performs a measured dolly arc with gentle depth movement and no sudden acceleration.",
      "Maintain exact garment structure, embroidery map, and drape position.",
      "Only viewpoint changes; subject remains fully static."
    ].join(" ")
  },
  {
    shotName: "dolly-bottom-focus",
    imageKey: "bottomFocus",
    outputFileName: "shot-04-dolly-bottom-focus.mp4",
    prompt: [
      "A high-production-quality dolly shot focused on the lower apparel region and hem details.",
      "Camera starts low near the hem and moves upward to the top in a smooth bottom-to-top dolly rise.",
      "Keep lower garment contours and fold placements exactly unchanged throughout.",
      "No movement except camera dolly motion."
    ].join(" ")
  },
  {
    shotName: "top-shoulder-roll-side",
    imageKey: "sideView",
    outputFileName: "shot-05-top-shoulder-roll-side.mp4",
    prompt: [
      "A high-production-quality top-shoulder dolly arc with slight above-shoulder perspective.",
      "Camera starts at the front of the apparel and performs a controlled 180-degree move toward the side, never showing the backside.",
      "Camera maintains high-end cinematic smoothness with natural perspective continuity.",
      "Apparel, draping, and all scene objects stay perfectly static while only camera rotates."
    ].join(" ")
  }
];

/**
 * Why this exists:
 * It validates and maps the first workflow image output into per-shot activity
 * payloads for parallel video rendering in the second workflow.
 */
export function buildShowcaseVideoInputs(
  input: GenerateShowcaseImagesResult,
  outputDir: string
): RenderShowcaseVideoInput[] {
  const imagePathByKey = new Map(input.images.map((image) => [image.key, image.imagePath]));

  return SHOT_TEMPLATES.map((template) => {
    const sourceImagePath = imagePathByKey.get(template.imageKey);
    if (!sourceImagePath) {
      throw new Error(`Missing required image for shot key: ${template.imageKey}`);
    }
    return {
      shotName: template.shotName,
      sourceImagePath,
      outputFileName: template.outputFileName,
      prompt: template.prompt,
      outputDir
    };
  });
}
