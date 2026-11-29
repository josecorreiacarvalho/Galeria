import { getAlbumIds } from "./media";

export type AlbumCounts = {
  photos: number;
  videos: number;
};

export async function getAlbumCounts(albumId: string): Promise<AlbumCounts> {
  const lib = await import("expo-media-library/legacy");

  const ids = getAlbumIds(albumId);

  const resultados = await Promise.all(
    ids.map(async (id) => {
      const [photos, videos] = await Promise.all([
        lib.getAssetsAsync({
          album: id,
          mediaType: ["photo"],
          first: 1,
        }),
        lib.getAssetsAsync({
          album: id,
          mediaType: ["video"],
          first: 1,
        }),
      ]);

      return {
        photos: photos.totalCount,
        videos: videos.totalCount,
      };
    }),
  );

  return resultados.reduce(
    (total, item) => ({
      photos: total.photos + item.photos,
      videos: total.videos + item.videos,
    }),
    { photos: 0, videos: 0 },
  );
}

export function albumCountLabel({ photos, videos }: AlbumCounts) {
  const parts: string[] = [];

  if (photos > 0) parts.push(`${photos} ${photos === 1 ? "foto" : "fotos"}`);

  if (videos > 0) parts.push(`${videos} ${videos === 1 ? "vídeo" : "vídeos"}`);

  return parts.join(" · ") || "Sem fotos ou vídeos";
}
