import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";

const VERSION_DIRECTORY_NAME = "versions";
const VERSION_PREFIX = "v";

/**
 * Why this exists:
 * It converts a base image filename into a filesystem-safe output folder name
 * so each apparel input gets its own deterministic output namespace.
 */
function toSafeBaseImageName(inputImagePath: string): string {
  const parsed = path.parse(inputImagePath);
  const fallbackName = "unnamed-base-image";
  const rawName = parsed.name.trim().toLowerCase();
  const normalized = rawName.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return normalized.length > 0 ? normalized : fallbackName;
}

/**
 * Why this exists:
 * It discovers the latest numeric version folder under one base-image namespace
 * so follow-up runs can reference the newest generated assets.
 */
export async function resolveLatestVersionOutputDir(
  outputsRoot: string,
  inputImagePath: string
): Promise<string | undefined> {
  const baseImageName = toSafeBaseImageName(inputImagePath);
  const versionsRoot = path.join(path.resolve(outputsRoot), baseImageName, VERSION_DIRECTORY_NAME);
  await mkdir(versionsRoot, { recursive: true });
  const entries = await readdir(versionsRoot, { withFileTypes: true });
  const versionNumbers = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const match = entry.name.match(/^v(\d+)$/);
      return match ? Number.parseInt(match[1], 10) : Number.NaN;
    })
    .filter((value) => Number.isFinite(value));
  if (versionNumbers.length === 0) {
    return undefined;
  }
  const latest = Math.max(...versionNumbers);
  return path.join(versionsRoot, `${VERSION_PREFIX}${String(latest).padStart(3, "0")}`);
}

/**
 * Why this exists:
 * It allocates the next versioned output directory path following the contract
 * `outputs/<base-image-name>/versions/vNNN`.
 */
export async function resolveNextVersionOutputDir(
  outputsRoot: string,
  inputImagePath: string
): Promise<string> {
  const latestDir = await resolveLatestVersionOutputDir(outputsRoot, inputImagePath);
  if (!latestDir) {
    return path.join(
      path.resolve(outputsRoot),
      toSafeBaseImageName(inputImagePath),
      VERSION_DIRECTORY_NAME,
      `${VERSION_PREFIX}001`
    );
  }
  const latestFolder = path.basename(latestDir);
  const latestNumber = Number.parseInt(latestFolder.slice(1), 10);
  const nextNumber = Number.isFinite(latestNumber) ? latestNumber + 1 : 1;
  return path.join(path.dirname(latestDir), `${VERSION_PREFIX}${String(nextNumber).padStart(3, "0")}`);
}
