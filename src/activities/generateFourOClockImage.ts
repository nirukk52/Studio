import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult
} from "../shared/types.js";
import { generateAngleImage } from "../utils/generateAngleImage.js";

const FOUR_OCLOCK_PROMPT = [
  "Create a strict 9:16 photoreal output from the provided reference image.",
  "Identity lock: keep exactly the same subject, mannequin stand, outfit, jewelry, turban, embroidery, colors, and lighting.",
  "Background lock: keep the same carved wooden door/panels and the same floor design/material.",
  "You may use content-aware fill only for side store regions that become newly visible due to angle shift,",
  "but the filled store content must remain consistent with the same shop interior style and shelving logic.",
  "Only move the camera to a clear 4 o'clock viewpoint from frontal.",
  "4 o'clock geometry: reveal more of subject right side; right store side appears nearer/wider, left recedes naturally.",
  "Fabric realism lock: keep natural cloth fall, subtle waviness, and physically plausible crease continuity; do not over-straighten drape lines.",
  "No text, no style transfer, no extra objects, no identity changes."
].join(" ");

/**
 * Why this exists:
 * It converts an input image into a 4 o'clock camera-angle variant by calling
 * Gemini image generation as an external side effect (correctly placed in an activity).
 */
export async function generateFourOClockImage(
  input: GenerateAngleImageInput
): Promise<GenerateAngleImageResult> {
  return generateAngleImage(input, FOUR_OCLOCK_PROMPT, "four-oclock-view.png");
}
