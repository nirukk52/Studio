import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import type {
  GenerateAngleImageInput,
  GenerateAngleImageResult
} from "../shared/types.js";
import { generateAngleImage } from "../utils/generateAngleImage.js";

const execFileAsync = promisify(execFile);

const SIDE_VIEW_PROMPT = [
  "Create a strict 9:16 photoreal side-view output from the provided apparel reference image.",
  "Use the attached angle reference image only for camera/framing guidance.",
  "Produce a clear side profile apparel view suitable for a 180-degree roll sequence.",
  "Emphasize the top shoulder roll and upper garment contour while preserving full apparel identity.",
  "Camera should be slightly above shoulder height and looking a little downward, matching the reference style.",
  "Use a tighter zoomed framing around shoulder/chest details; avoid full-length composition.",
  "Identity lock: keep exactly the same mannequin stand, outfit, jewelry, turban, embroidery, colors, and lighting.",
  "Background lock: keep the same carved wooden door/panels and the same floor design/material.",
  "You may use content-aware fill only where side reframing reveals missing store regions, keeping the same shop style.",
  "Use one single continuous frame with one subject only. No collage, overlays, logo, or text."
].join(" ");

/**
 * Why this exists:
 * It enforces a tighter, top-biased crop so the side-view output visually reads
 * as a zoomed and slightly above-shoulder framing.
 */
async function enforceSideViewZoom(imagePath: string): Promise<void> {
  const script = `
from PIL import Image
p = r"""${imagePath}"""
img = Image.open(p)
w, h = img.size

# Strong zoom with upper-body priority while preserving 9:16 output size.
zoom = 1.95
crop_w = int(w / zoom)
crop_h = int(h / zoom)
center_x = w * 0.52
center_y = h * 0.34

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
    throw new Error(`Failed to enforce side-view zoom: ${String(error)}`);
  }
}

/**
 * Why this exists:
 * It generates a side-view apparel frame guided by a user-provided angle
 * reference so it can be used in a 180-degree roll sequence.
 */
export async function generateSideViewImage(
  input: GenerateAngleImageInput
): Promise<GenerateAngleImageResult> {
  const referenceImagePath = path.resolve(
    process.env.SIDE_VIEW_REFERENCE_IMAGE_PATH ??
      "./Screenshot 2026-02-27 at 10.31.06\u202fPM.png"
  );
  const result = await generateAngleImage(input, SIDE_VIEW_PROMPT, "side-view-roll.png", {
    referenceImagePaths: [referenceImagePath]
  });
  await enforceSideViewZoom(result.outputImagePath);
  return result;
}
