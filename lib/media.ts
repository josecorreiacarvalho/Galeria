import { Platform } from "react-native";
import type { AssetMetadata, PermissionResponse } from "expo-media-library";
export type MediaItem = AssetMetadata & { uri: string };
export type Filter = "all" | "photos" | "videos";
export type AlbumItem = { id: string; title: string };
export type MediaPage = {
  items: MediaItem[];
  nextOffset: number;
  hasMore: boolean;
};
export type { PermissionResponse };
const PAGE_SIZE = 60;
export async function mediaLibrary() {
  // Lazy loading keeps the UI available even when the installed client lacks the module.
  return import("expo-media-library");
}
export function messageFor(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (
    /native module|cannot find|not available|undefined|ExpoMediaLibrary/i.test(
      message,
    )
  ) {
    return "Este aplicativo precisa do APK de desenvolvimento da Galeria com os módulos instalados. Feche o Expo Go e abra a Galeria.";
  }
  return message;
}
export async function permission(request = false) {
  const lib = await mediaLibrary();
  return request
    ? lib.requestPermissionsAsync(false, ["photo", "video"])
    : lib.getPermissionsAsync(false, ["photo", "video"]);
}
export async function getPage(
  filter: Filter,
  albumId: string | undefined,
  offset = 0,
): Promise<MediaPage> {
  const lib = await mediaLibrary();
  const types =
    filter === "photos"
      ? [lib.MediaType.IMAGE]
      : filter === "videos"
        ? [lib.MediaType.VIDEO]
        : [lib.MediaType.IMAGE, lib.MediaType.VIDEO];
  const query = new lib.Query()
    .within(lib.AssetField.MEDIA_TYPE, types)
    .orderBy({ key: lib.AssetField.MODIFICATION_TIME, ascending: false })
    .offset(offset)
    .limit(PAGE_SIZE + 1);
  if (albumId) query.album(new lib.Album(albumId));
  const results = await query.exeForMetadata();

  const videos = results.filter(
    (item) => item.mediaType === "video"
  );

  console.log(
    "DURACOES ORIGINAIS",
    videos.slice(0, 5).map((item) => ({
      arquivo: item.filename,
      duracao: item.duration,
    }))
  );
  const page = results.slice(0, PAGE_SIZE);
  const items = await Promise.all(
    page.map(async (item) => ({
      ...item,
      duration:
        item.mediaType === "video"
          ? (await new lib.Asset(item.id).getDuration()) ?? item.duration
          : item.duration,
      uri:
        Platform.OS === "android"
          ? item.id
          : await new lib.Asset(item.id).getUri(),
    })),
  );
  return {
    items,
    nextOffset: offset + page.length,
    hasMore: results.length > PAGE_SIZE,
  };
}
export async function getAlbums(): Promise<AlbumItem[]> {
  const lib = await mediaLibrary();
  const rows = await lib.Album.getAlbumsMetadata();
  console.log(
  "ALBUNS INSHOT",
  JSON.stringify(
    rows.filter((row) =>
      row.title.trim().toLowerCase() === "inshot"
    ),
    null,
    2
  )
);
  // SDK 58 on Android can return the bucket once for each asset in it.
  // Folder IDs, not titles, identify albums: two distinct folders can share a name.
  const unique = new Map<string, AlbumItem>();
  for (const row of rows) {
    if (!row.id || unique.has(row.id)) continue;
    unique.set(row.id, { id: row.id, title: row.title.trim() || "Sem nome" });
  }
  return [...unique.values()].sort((a, b) =>
    a.title.localeCompare(b.title, "pt-BR"),
  );
}
export async function deleteItem(id: string) {
  const lib = await mediaLibrary();
  await new lib.Asset(id).delete();
}
export async function shareUri(id: string) {
  const lib = await mediaLibrary();
  return new lib.Asset(id).getUri();
}
export function durationLabel(milliseconds: number | null) {
  const total = Math.max(0, Math.floor((milliseconds ?? 0) / 1000));

  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;

  if (horas > 0) {
    return `${horas}:${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
  }

  return `${minutos}:${String(segundos).padStart(2, "0")}`;
}