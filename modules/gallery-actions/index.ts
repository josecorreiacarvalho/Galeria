import { requireOptionalNativeModule } from "expo-modules-core";
import type { MediaItem, MediaPage } from "../../lib/media";
type GalleryActionsModule = {
  modoSelecao(): boolean;
  selecionarMidia(uri: string): Promise<void>;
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
