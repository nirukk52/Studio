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
  "Produce a clear side-profile apparel view with framing from shoulder to waist only.",
  "Primary composition rule: include shoulder, chest, torso, and waist region in one clean frame; do not crop at chest level.",
  "Camera viewpoint must be angled from above (about 15 to 25 degrees downward), preserving a premium top-angle perspective.",
  "Keep the mannequin neck top visible but avoid excessive head/empty top space; visual priority is shoulder-to-waist garment detailing.",
  "Identity lock: keep exactly the same mannequin stand, outfit, jewelry, turban, embroidery, colors, and lighting.",
  "Background lock: keep the same carved wooden door/panels and the same floor design/material.",
  "You may use content-aware fill only where side reframing reveals missing store regions, keeping the same shop style.",
  "Fabric realism lock: preserve natural side-fall drape, subtle waviness, and physically plausible fold pressure around shoulder-to-waist contours.",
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
 * reference so it can be used in premium top-shoulder showcase sequences.
 */
export async function generateSideViewImage(
  input: GenerateAngleImageInput
): Promise<GenerateAngleImageResult> {
  const referenceImagePath = path.resolve(
    process.env.SIDE_VIEW_REFERENCE_IMAGE_PATH ??
      "./Screenshot 2026-02-27 at 10.31.06\u202fPM.png"
  );
  const result = await generateAngleImage(input, SIDE_VIEW_PROMPT, "side-view-top-shoulder.png", {
    referenceImagePaths: [referenceImagePath]
  });
  await enforceSideViewZoom(result.outputImagePath);
  return result;
}
