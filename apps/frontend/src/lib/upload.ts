import type { DraftPhotoInput } from "@/lib/store";
import type { PhotoCategory } from "@/lib/types";

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
];

export const ACCEPTED_EXTENSIONS = ".jpg,.jpeg,.png,.heic,.heif,.webp";

/**
 * Guesses a room from the file name.
 *
 * Photographers name files far more usefully than people expect
 * ("kitchen-02.jpg", "rear-garden.jpg"), so this quietly pre-fills the
 * category and lets the user correct it. Anything unrecognised stays "Other".
 */
export function suggestCategory(fileName: string): PhotoCategory {
  const n = fileName.toLowerCase();
  const match: Array<[RegExp, PhotoCategory]> = [
    [/(kitchen|galley)/, "kitchen"],
    [/(bath|ensuite|en-suite|shower|wc)/, "bathroom"],
    [/(bed|master|principal)/, "bedroom"],
    [/(living|lounge|reception|sitting|snug|family)/, "living-room"],
    [/(garden|yard|terrace|patio|courtyard|lawn)/, "garden"],
    [/(exterior|front|rear|facade|street|elevation|outside)/, "exterior"],
    [/(view|balcony|vista|outlook)/, "view"],
    [/(floor ?plan|plan|layout)/, "floor-plan"],
  ];
  for (const [re, category] of match) {
    if (re.test(n)) return category;
  }
  return "other";
}

export class UnsupportedFileError extends Error {
  constructor(public fileName: string) {
    super(`${fileName} is not a supported image format.`);
    this.name = "UnsupportedFileError";
  }
}

/**
 * Reads a picked file into something the store can hold.
 *
 * The prototype has no upload endpoint, so the image becomes a data URL and
 * lives in localStorage with everything else. That is also why a reload does
 * not wipe the photos the user just added.
 */
export function readImageFile(file: File): Promise<DraftPhotoInput> {
  return new Promise((resolve, reject) => {
    const looksLikeImage =
      file.type.startsWith("image/") ||
      /\.(jpe?g|png|heic|heif|webp)$/i.test(file.name);

    if (!looksLikeImage) {
      reject(new UnsupportedFileError(file.name));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();

      img.onload = () =>
        resolve({
          file,
          dataUrl,
          category: suggestCategory(file.name),
          width: img.naturalWidth,
          height: img.naturalHeight,
          name: file.name,
        });

      // HEIC will not decode in most browsers. Rather than dropping the file,
      // keep it with unknown dimensions so the user still sees it listed.
      img.onerror = () =>
        resolve({
          file,
          dataUrl,
          category: suggestCategory(file.name),
          width: 0,
          height: 0,
          name: file.name,
        });

      img.src = dataUrl;
    };

    reader.readAsDataURL(file);
  });
}

export async function readImageFiles(
  files: FileList | File[],
): Promise<{ photos: DraftPhotoInput[]; errors: string[] }> {
  const list = Array.from(files);
  const photos: DraftPhotoInput[] = [];
  const errors: string[] = [];

  for (const file of list) {
    try {
      photos.push(await readImageFile(file));
    } catch (error) {
      errors.push(
        error instanceof Error ? error.message : `Could not read ${file.name}.`,
      );
    }
  }

  return { photos, errors };
}
