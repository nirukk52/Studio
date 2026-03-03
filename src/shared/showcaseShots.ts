import type {
  ApparelContextDescriptor,
  BuildShowcaseVideosInput,
  RenderShowcaseVideoInput,
  ShowcaseImageKey,
  ShowcaseShotName
} from "./types.js";

interface ShowcaseShotTemplate {
  shotName: ShowcaseShotName;
  imageKey: ShowcaseImageKey;
  outputFileName: string;
  shotPrompt: string;
}

const DEFAULT_SHOP_CONTEXT =
  "Ganpati Collection For Mens is a Pune-based menswear store focused on wedding and ethnic outfits, with Instagram-led lead generation (DM/comments) and walk-in conversion.";

const DEFAULT_BASE_ROOM_CONTEXT =
  "Base room context is mandatory: use the original input room as spatial truth with the carved wooden door backdrop, existing store depth, and unchanged lighting continuity.";

const DEFAULT_APPAREL_CONTEXT = [
  "Apparel context lock:",
  "Preserve sherwani silhouette, embroidery geometry, stitch density, trim edges, folds, drape behavior, jewelry, and mannequin styling exactly.",
  "Prioritize tactile textile fidelity with premium wedding-fashion realism.",
  "Fabric realism rule: avoid unnaturally straight cloth planes; preserve subtle waviness, gravity-led fall lines, and natural physical creasing."
].join(" ");

const COMMON_CINEMATOGRAPHY_CONTEXT = [
  "Cinematic capture intent: Fujifilm GFX100 II medium-format look.",
  "Primary lens intent: Fujinon GF 110mm f/2; fallback wider framing intent: GF 80mm f/1.7 when space is constrained.",
  "Aperture intent: wide open at f/2 or f/1.7; optionally f/2.8 only if focus plane becomes too thin.",
  "Color science intent: Eterna cinematic tonality by default; preserve grade latitude as if captured in F-Log2.",
  "Motion intent: premium, stable, ad-quality movement; no jitter, no acceleration spikes.",
  "Focus intent: chest embroidery and premium fabric detail remain tack-sharp while background falls into rich bokeh."
].join(" ");

/**
 * Why this exists:
 * It builds workflow-safe prompt config values without relying on runtime env
 * access inside the Temporal workflow sandbox.
 */
function buildPromptConfigState(
  input: BuildShowcaseVideosInput,
  extractedApparelContext?: ApparelContextDescriptor
): string {
  const cinematographyContext =
    input.promptConfig?.cinematographyContext ?? COMMON_CINEMATOGRAPHY_CONTEXT;
  const sections = [
    input.promptConfig?.shopAdditionalContext ?? DEFAULT_SHOP_CONTEXT,
    input.promptConfig?.baseRoomContext ?? DEFAULT_BASE_ROOM_CONTEXT,
    cinematographyContext
  ];
  const apparelContextEnabled = input.promptConfig?.enableApparelContext ?? true;
  if (apparelContextEnabled) {
    sections.push(input.promptConfig?.apparelContext ?? DEFAULT_APPAREL_CONTEXT);
    if (extractedApparelContext) {
      sections.push(
        [
          `Auto-extracted cloth type: ${extractedApparelContext.clothType}.`,
          `Auto-extracted texture notes: ${extractedApparelContext.textureNotes}.`,
          `Auto-extracted drape behavior: ${extractedApparelContext.drapeBehavior}.`,
          `Auto-extracted crease behavior: ${extractedApparelContext.creaseBehavior}.`,
          `Prompt context: ${extractedApparelContext.promptContext}`
        ].join(" ")
      );
    }
  }
  return sections.join(" ");
}

/**
 * Why this exists:
 * It centralizes all shot definitions in one place so both workflows and
 * activities can evolve without duplicating shot prompt/output metadata.
 */
const SHOT_TEMPLATES: ShowcaseShotTemplate[] = [
  {
    shotName: "sweeping-arc",
    imageKey: "fourOClock",
    outputFileName: "shot-01-sweeping-arc.mp4",
    shotPrompt: [
      "The Sweeping Arc shot.",
      "Execute a smooth semi-circular camera orbit from side to center to amplify depth and reveal environment with controlled tension.",
      "Keep movement stable, elegant, and premium with no abrupt speed changes.",
      "Background door geometry should sweep by in creamy bokeh while subject remains fully grounded."
    ].join(" ")
  },
  {
    shotName: "texture-parallax",
    imageKey: "eightOClock",
    outputFileName: "shot-02-texture-parallax.mp4",
    shotPrompt: [
      "The Texture Parallax Slider shot.",
      "Execute a smooth horizontal left-right slider move with strong foreground-background parallax separation.",
      "Keep embroidery and fabric texture razor-sharp while the wooden backdrop shifts faster to create layered premium depth.",
      "Prioritize tactile textile detail and rich cinematic separation."
    ].join(" ")
  },
  {
    shotName: "vertical-track",
    imageKey: "bottomFocus",
    outputFileName: "shot-03-vertical-track.mp4",
    shotPrompt: [
      "The Vertical Track shot.",
      "Execute a straight vertical pedestal move from lower hem up toward chest without tilting.",
      "Movement must feel elevator-smooth and emphasize stature, craftsmanship scale, and elegant reveal.",
      "Background remains deeply defocused with rich bokeh continuity."
    ].join(" ")
  },
  {
    shotName: "texture-parallax-top-shoulder",
    imageKey: "sideView",
    outputFileName: "shot-04-texture-parallax-top-shoulder.mp4",
    shotPrompt: [
      "The Texture Parallax Top-Shoulder variant shot.",
      "Execute a controlled horizontal parallax slider from a premium top-shoulder-biased perspective.",
      "Foreground upper garment contour and shoulder detailing stay tack-sharp while background drifts with pronounced depth texture.",
      "Maintain luxury-fashion ad rhythm with flawless stabilization."
    ].join(" ")
  },
  {
    shotName: "grand-finale-hero-center",
    imageKey: "front",
    outputFileName: "shot-05-grand-finale-hero-center.mp4",
    shotPrompt: [
      "The Grand Finale Hero Center shot.",
      "Execute a very slow, physically stable dolly-in toward a perfectly centered subject with shallow depth of field isolation.",
      "Frame should resolve in a clean dead-center hero composition suitable for final ad climax.",
      "This final shot must visually settle onto the original base-input composition."
    ].join(" ")
  }
];

/**
 * Why this exists:
 * It validates and maps image + end-frame workflow outputs into per-shot
 * activity payloads for parallel video rendering.
 */
export function buildShowcaseVideoInputs(
  input: BuildShowcaseVideosInput,
  outputDir: string
): RenderShowcaseVideoInput[] {
  const sharedPromptState = buildPromptConfigState(input, input.apparelContextFromInput);
  if (input.customShotPlan && input.customShotPlan.length > 0) {
    return input.customShotPlan.map((shot) => ({
      shotName: shot.shotName,
      sourceImagePath: shot.sourceImagePath,
      baseImagePath: input.images.input.inputImagePath,
      endFrameImagePath: shot.endFrameImagePath,
      outputFileName: shot.outputFileName,
      prompt: [sharedPromptState, shot.shotPrompt].join(" "),
      outputDir
    }));
  }

  const imagePathByKey = new Map(input.images.images.map((image) => [image.key, image.imagePath]));
  const endFramePathByShot = new Map(
    input.endFrames.endFrames.map((endFrame) => [endFrame.shotName, endFrame.endFrameImagePath])
  );
  const baseImagePath = input.images.input.inputImagePath;

  return SHOT_TEMPLATES.map((template) => {
    const sourceImagePath = imagePathByKey.get(template.imageKey);
    if (!sourceImagePath) {
      throw new Error(`Missing required image for shot key: ${template.imageKey}`);
    }
    const endFrameImagePath = endFramePathByShot.get(template.shotName);
    if (!endFrameImagePath) {
      throw new Error(`Missing required end frame for shot: ${template.shotName}`);
    }
    return {
      shotName: template.shotName,
      sourceImagePath,
      baseImagePath,
      endFrameImagePath,
      outputFileName: template.outputFileName,
      prompt: [sharedPromptState, template.shotPrompt].join(" "),
      outputDir
    };
  });
}
