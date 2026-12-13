import { requireOptionalNativeModule } from "expo-modules-core";
import type { MediaItem, MediaPage } from "../../lib/media";

export type PhotoShape = {
  type: "circle" | "rectangle" | "arrow" | "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  strokeWidth: number;
};

type GalleryActionsModule = {
  modoSelecao(): boolean;
  selecionarMidia(uri: string): Promise<void>;
  abrirVideo(uri: string): Promise<void>;
  podeGerenciarMidia(): Promise<boolean>;
  solicitarGerenciarMidia(): Promise<void>;

  drawShapes?: (
    uri: string,
    shapes: PhotoShape[],
  ) => Promise<{
    uri: string;
    width: number;
    height: number;
  }>;

  rename?: (uri: string, name: string) => Promise<string | null>;
  shareMany(uris: string[], mimeType: string): Promise<void>;
  deleteTrashed?: (uris: string[]) => Promise<boolean>;
  setTrashed?: (uris: string[], trashed: boolean) => Promise<boolean>;
  listTrashed?: (
    offset: number,
  ) => Promise<MediaPage & { items: (MediaItem & { expiresAt?: number })[] }>;
};

export default requireOptionalNativeModule<GalleryActionsModule>(
  "GalleryActions",
);
