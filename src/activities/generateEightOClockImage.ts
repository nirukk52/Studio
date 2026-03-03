import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult
} from "../shared/types.js";
import { generateAngleImage } from "../utils/generateAngleImage.js";

const EIGHT_OCLOCK_PROMPT = [
  "Create a strict 9:16 photoreal output from the provided reference image.",
  "Identity lock: keep exactly the same subject, mannequin stand, outfit, jewelry, turban, embroidery, colors, and lighting.",
  "Background lock: keep the same carved wooden door/panels and the same floor design/material.",
  "You may use content-aware fill only for side store regions that become newly visible due to angle shift,",
  "but the filled store content must remain consistent with the same shop interior style and shelving logic.",
  "Only move the camera to a clear 8 o'clock viewpoint from frontal.",
  "8 o'clock geometry: reveal more of subject left side; left store side appears nearer/wider, right recedes naturally.",
  "Fabric realism lock: keep natural cloth fall, subtle waviness, and physically plausible crease continuity; do not over-straighten drape lines.",
  "No text, no style transfer, no extra objects, no identity changes."
].join(" ");

/**
 * Why this exists:
 * It converts an input image into an 8 o'clock camera-angle variant by calling
 * Gemini image generation as an external side effect (correctly placed in an activity).
 */
export async function generateEightOClockImage(
  input: GenerateAngleImageInput
): Promise<GenerateAngleImageResult> {
  return generateAngleImage(input, EIGHT_OCLOCK_PROMPT, "eight-oclock-view.png");
}
