export type AlbumCounts = { photos: number; videos: number };
// Only one asset is returned per query; totalCount is provided by the media index.
export async function getAlbumCounts(albumId: string): Promise<AlbumCounts> {
  const lib = await import("expo-media-library/legacy");
  const [photos, videos] = await Promise.all([
    lib.getAssetsAsync({ album: albumId, mediaType: ["photo"], first: 1 }),
    lib.getAssetsAsync({ album: albumId, mediaType: ["video"], first: 1 }),
  ]);
  return { photos: photos.totalCount, videos: videos.totalCount };
}
export function albumCountLabel({ photos, videos }: AlbumCounts) {
  const parts: string[] = [];
  if (photos > 0) parts.push(`${photos} ${photos === 1 ? "foto" : "fotos"}`);
  if (videos > 0) parts.push(`${videos} ${videos === 1 ? "vídeo" : "vídeos"}`);
  return parts.join(" · ") || "Sem fotos ou vídeos";
}
