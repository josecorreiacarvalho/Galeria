import { File, Paths } from "expo-file-system";
import GalleryActions from "../modules/gallery-actions";
import { mediaLibrary, type MediaItem, type MediaPage } from "./media";
const favoritesFile = () =>
  new File(Paths.document, "galeria-favorites-v1.json");
async function readStored() {
  const file = favoritesFile();
  return file.exists ? await file.text() : null;
}
let queue: Promise<unknown> = Promise.resolve();
export async function getFavorites(): Promise<MediaItem[]> {
  await queue;
  const raw = await readStored();
  if (!raw) return [];
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows))
    throw new Error("Não foi possível ler os favoritos salvos.");
  return rows.filter(
    (row): row is MediaItem =>
      !!row && typeof row.id === "string" && typeof row.uri === "string",
  );
}
export function setFavorites(
  items: MediaItem[],
  favorite: boolean,
): Promise<void> {
  const operation = queue.then(async () => {
    const raw = await readStored();
    const rows: MediaItem[] = raw ? JSON.parse(raw) : [];
    const map = new Map(rows.map((item) => [item.id, item]));
    for (const item of items) {
      if (favorite) map.set(item.id, item);
      else map.delete(item.id);
    }
    favoritesFile().write(JSON.stringify([...map.values()]));
  });
  queue = operation.catch(() => {});
  return operation;
}
function requireTrash() {
  if (!GalleryActions?.setTrashed || !GalleryActions?.listTrashed)
    throw new Error(
      "A Lixeira precisa da nova atualização do APK da Galeria. Favoritos já funciona no APK atual.",
    );
  return GalleryActions;
}
export async function trashItems(items: MediaItem[], trashed = true) {
  const module = requireTrash();
  if (!items.length) return false;
  return module.setTrashed!(
    items.map((item) => item.id),
    trashed,
  );
}
export async function getTrash(offset = 0) {
  return requireTrash().listTrashed!(offset);
}

export async function getFavoritePage(offset = 0): Promise<MediaPage> {
  const stored = await getFavorites();
  const batch = stored.slice(offset, offset + 60);
  const lib = await mediaLibrary();
  const result = await Promise.all(
    batch.map(async (item) => {
      try {
        const info = await new lib.Asset(item.id).getInfo();
        return { ...info, id: item.id, uri: item.uri, isFavorite: true };
      } catch {
        return null;
      } // Missing or no longer authorized items stay out of the view.
    }),
  );
  return {
    items: result.filter(
      (item): item is NonNullable<typeof item> => item !== null,
    ),
    nextOffset: offset + batch.length,
    hasMore: offset + batch.length < stored.length,
  };
}

export async function deleteFromTrash(item: MediaItem) {
  const module = requireTrash();
  if (!module.deleteTrashed)
    throw new Error(
      "Atualize o APK para excluir definitivamente os itens da Lixeira.",
    );
  return module.deleteTrashed([item.id]);
}

// Enumerate before deleting: offset pagination during deletion would skip rows.
export async function collectTrashItems(): Promise<MediaItem[]> {
  const result = new Map<string, MediaItem>();
  let offset = 0;
  for (;;) {
    const page = await getTrash(offset);
    const before = result.size;
    for (const item of page.items) result.set(item.id, item);
    if (!page.hasMore) return [...result.values()];
    if (page.nextOffset <= offset || result.size === before)
      throw new Error(
        "Não foi possível carregar toda a Lixeira. Atualize e tente novamente.",
      );
    offset = page.nextOffset;
  }
}
export async function emptyTrashItems(
  snapshot: MediaItem[],
  onProgress?: (deleted: number) => void,
) {
  const module = requireTrash();
  if (!module.deleteTrashed)
    throw new Error(
      "Atualize o APK para excluir definitivamente os itens da Lixeira.",
    );
  const ids = [...new Set(snapshot.map((item) => item.id))];
  let deleted = 0;
  try {
    for (let start = 0; start < ids.length; start += 200) {
      const batch = ids.slice(start, start + 200);
      if (!(await module.deleteTrashed(batch)))
        return { deleted, cancelled: true };
      deleted += batch.length;
      onProgress?.(deleted);
    }
    return { deleted, cancelled: false };
  } catch (e) {
    throw new Error(
      `${deleted} itens excluídos antes da interrupção. ${e instanceof Error ? e.message : String(e)}`,
    );
  }
}
