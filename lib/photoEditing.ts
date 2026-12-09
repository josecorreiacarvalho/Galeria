import type { ImageResult } from "expo-image-manipulator";
import GalleryActions, {
  type PhotoShape,
} from "../modules/gallery-actions";

export type { PhotoShape };

export type CropRect = {
  originX: number;
  originY: number;
  width: number;
  height: number;
};

export type PhotoEdit =
  | { type: "rotate" }
  | { type: "flip" }
  | { type: "crop"; rect: CropRect }
  | { type: "shapes"; shapes: PhotoShape[] };

export function cropFromDisplay(
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  },
  display: { width: number; height: number },
  image: { width: number; height: number },
): CropRect {
  const originX = Math.max(
    0,
    Math.min(
      image.width - 1,
      Math.round((rect.x / display.width) * image.width),
    ),
  );

  const originY = Math.max(
    0,
    Math.min(
      image.height - 1,
      Math.round((rect.y / display.height) * image.height),
    ),
  );

  return {
    originX,
    originY,
    width: Math.max(
      1,
      Math.min(
        image.width - originX,
        Math.round((rect.width / display.width) * image.width),
      ),
    ),
    height: Math.max(
      1,
      Math.min(
        image.height - originY,
        Math.round((rect.height / display.height) * image.height),
      ),
    ),
  };
}

export async function renderPhoto(
  uri: string,
  edit?: PhotoEdit,
): Promise<ImageResult> {
  if (edit?.type === "shapes") {
    if (!GalleryActions?.drawShapes) {
      throw new Error("Ferramenta de formas indisponível nesta versão.");
    }

    return await GalleryActions.drawShapes(uri, edit.shapes);
  }

  const { ImageManipulator, SaveFormat } =
    await import("expo-image-manipulator");

  const context = ImageManipulator.manipulate(uri);

  let image:
    | Awaited<ReturnType<typeof context.renderAsync>>
    | undefined;

  try {
    if (edit?.type === "rotate") {
      context.rotate(90);
    }

    if (edit?.type === "flip") {
      context.flip("horizontal");
    }

    if (edit?.type === "crop") {
      context.crop(edit.rect);
    }

    image = await context.renderAsync();

    return await image.saveAsync({
      format: SaveFormat.PNG,
    });
  } finally {
    image?.release();
    context.release();
  }
}