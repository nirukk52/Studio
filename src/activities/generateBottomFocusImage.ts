import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult
} from "../shared/types.js";
import { generateAngleImage } from "../utils/generateAngleImage.js";

const execFileAsync = promisify(execFile);

const BOTTOM_FOCUS_PROMPT = [
  "Create a strict 9:16 photoreal output from the provided reference image.",
  "This must be the first frame of a center-apparel-focused shot.",
  "Use one single continuous camera frame with exactly one mannequin subject.",
  "No collage, no split frame, no duplicate subject, no picture-in-picture, no overlay fragments.",
  "Frame a close zoom that emphasizes the central portion of the apparel and garment detailing.",
  "Keep the composition clearly tighter than full length, with visual priority on center outfit regions.",
  "Identity lock: keep exactly the same mannequin stand, outfit, jewelry, turban, embroidery, colors, and lighting.",
  "Background lock: keep the same carved wooden door/panels and the same floor design/material.",
  "You may use content-aware fill only where reframing reveals missing side store regions, keeping the same shop style.",
  "Fabric realism lock: maintain gravity-led cloth fall with soft waviness and realistic crease clusters in the emphasized center garment region.",
  "No text, no style transfer, no extra objects, no identity changes."
].join(" ");

/**
 * Why this exists:
 * It enforces a stronger center-apparel zoom composition so the output is a
 * tight middle framing rather than a full-length view.
 */
async function enforceBottomFocusZoom(imagePath: string): Promise<void> {
  const script = `
from PIL import Image
p = r"""${imagePath}"""
img = Image.open(p)
w, h = img.size

# Strong center-biased zoom while preserving 9:16 output size.
zoom = 1.75
crop_w = int(w / zoom)
crop_h = int(h / zoom)
center_x = w * 0.50
center_y = h * 0.50

left = int(center_x - crop_w / 2)
top = int(center_y - crop_h / 2)
left = max(0, min(left, w - crop_w))
top = max(0, min(top, h - crop_h))

crop = img.crop((left, top, left + crop_w, top + crop_h))
out = crop.resize((w, h), Image.Resampling.LANCZOS)
out.save(p)
`;

  try {
    await execFileAsync("python3", ["-c", script]);
  } catch (error) {
    throw new Error(`Failed to enforce bottom-focus zoom: ${String(error)}`);
  }
}

/**
 * Why this exists:
 * It generates a zoomed center-apparel framing from the base image as
 * the opening frame for that shot style.
 */
export async function generateBottomFocusImage(
  input: GenerateAngleImageInput
): Promise<GenerateAngleImageResult> {
  const result = await generateAngleImage(input, BOTTOM_FOCUS_PROMPT, "bottom-focus-view.png");
  await enforceBottomFocusZoom(result.outputImagePath);
  return result;
}
