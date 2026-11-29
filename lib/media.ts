
import { Platform } from "react-native";
import type {
  AssetMetadata,
  PermissionResponse,
} from "expo-media-library";

export type MediaItem = AssetMetadata & { uri: string };
export type Filter = "all" | "photos" | "videos";
export type AlbumItem = { id: string; title: string };

const ALBUM_GROUP_PREFIX = "grupo:";
const PAGE_SIZE = 60;

export function getAlbumIds(albumId: string): string[] {
  if (!albumId.startsWith(ALBUM_GROUP_PREFIX)) {
    return [albumId];
  }

  return JSON.parse(
    albumId.slice(ALBUM_GROUP_PREFIX.length)
  ) as string[];
}

export type MediaPage = {
  items: MediaItem[];
  nextOffset: number;
  hasMore: boolean;
};

export type { PermissionResponse };

export async function mediaLibrary() {
  return import("expo-media-library");
}

export function messageFor(error: unknown) {
  const message =
    error instanceof Error ? error.message : String(error);

  if (
    /native module|cannot find|not available|undefined|ExpoMediaLibrary/i.test(
      message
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
  offset = 0
): Promise<MediaPage> {
  const lib = await mediaLibrary();

  const types =
    filter === "photos"
      ? [lib.MediaType.IMAGE]
      : filter === "videos"
        ? [lib.MediaType.VIDEO]
        : [lib.MediaType.IMAGE, lib.MediaType.VIDEO];

  const ids = albumId ? getAlbumIds(albumId) : [];

  function criarConsulta() {
    return new lib.Query()
      .within(lib.AssetField.MEDIA_TYPE, types)
      .orderBy({
        key: lib.AssetField.MODIFICATION_TIME,
        ascending: false,
      });
  }

  const results =
    ids.length > 1
      ? (
          await Promise.all(
            ids.map((id) =>
              criarConsulta()
                .album(new lib.Album(id))
                .limit(offset + PAGE_SIZE + 1)
                .exeForMetadata()
            )
          )
        )
          .flat()
          .sort(
            (a, b) =>
              (b.modificationTime ?? 0) -
              (a.modificationTime ?? 0)
          )
          .slice(offset, offset + PAGE_SIZE + 1)
      : await (() => {
          const query = criarConsulta()
            .offset(offset)
            .limit(PAGE_SIZE + 1);

          if (ids.length === 1) {
            query.album(new lib.Album(ids[0]));
          }

          return query.exeForMetadata();
        })();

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
          ? (await new lib.Asset(item.id).getDuration()) ??
            item.duration
          : item.duration,
      uri:
        Platform.OS === "android"
          ? item.id
          : await new lib.Asset(item.id).getUri(),
    }))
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

  const unique = new Map<string, AlbumItem>();

  for (const row of rows) {
    if (!row.id || unique.has(row.id)) continue;

    unique.set(row.id, {
      id: row.id,
      title: row.title.trim() || "Sem nome",
    });
  }

  const albums = [...unique.values()];

  const inshot = albums.filter(
    (album) => album.title.toLowerCase() === "inshot"
  );

  if (inshot.length > 1) {
    const ids = inshot.map((album) => album.id).sort();

    const outros = albums.filter(
      (album) => album.title.toLowerCase() !== "inshot"
    );

    outros.push({
      id: ALBUM_GROUP_PREFIX + JSON.stringify(ids),
      title: "InShot",
    });

    return outros.sort((a, b) =>
      a.title.localeCompare(b.title, "pt-BR")
    );
  }

  return albums.sort((a, b) =>
    a.title.localeCompare(b.title, "pt-BR")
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
  const total = Math.max(
    0,
    Math.floor((milliseconds ?? 0) / 1000)
  );

  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;

  if (horas > 0) {
    return `${horas}:${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
  }

  return `${minutos}:${String(segundos).padStart(2, "0")}`;
}
