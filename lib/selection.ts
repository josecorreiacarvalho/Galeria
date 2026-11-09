import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import GalleryActions from "../modules/gallery-actions";
import { mediaLibrary, shareUri, type MediaItem } from "./media";
export function selectedMime(items: MediaItem[]) {
  return items.every((item) => item.mediaType === "image")
    ? "image/*"
    : items.every((item) => item.mediaType === "video")
      ? "video/*"
      : "*/*";
}
export async function deleteSelectedItems(items: MediaItem[]) {
  if (!items.length) return;
  const lib = await mediaLibrary();
  await lib.Asset.delete(items.map((item) => new lib.Asset(item.id)));
}
export async function moveSelectedItems(items: MediaItem[], albumId: string) {
  if (!items.length) return;
  const lib = await mediaLibrary();
  if (Platform.OS !== "android")
    throw new Error(
      "Mover entre pastas está disponível nesta versão para Android.",
    );
  await new lib.Album(albumId).add(items.map((item) => new lib.Asset(item.id)));
}
export async function createAlbumWithSelected(
  items: MediaItem[],
  title: string,
) {
  const name = title.trim();
  if (
    !name ||
    name === "." ||
    name === ".." ||
    /[\\/<>:"|?*\u0000-\u001f]/.test(name)
  )
    throw new Error(
      "Digite um nome de álbum válido, sem barras ou caracteres especiais.",
    );
  const lib = await mediaLibrary();
  if (await lib.Album.get(name))
    throw new Error(
      "Já existe um álbum com esse nome. Escolha-o na lista ou use outro nome.",
    );
  await lib.Album.create(
    name,
    items.map((item) => new lib.Asset(item.id)),
    true,
  );
}
async function shareOne(item: MediaItem) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Compartilhamento indisponível neste aparelho.");
  const directory = new Directory(Paths.cache, `galeria-share-${Date.now()}`);
  await directory.create();
  const file = new File(
    directory,
    (item.filename ?? "arquivo").replace(/[\\/]/g, "_"),
  );
  await new File(await shareUri(item.id)).copy(file);
  await Sharing.shareAsync(file.uri, {
    dialogTitle: "Compartilhar pela Galeria",
  });
}
export async function shareSelectedItems(items: MediaItem[]) {
  if (!items.length) return;
  if (Platform.OS === "android" && GalleryActions) {
    await GalleryActions.shareMany(
      items.map((item) => item.id),
      selectedMime(items),
    );
    return;
  }
  if (items.length === 1) {
    await shareOne(items[0]);
    return;
  }
  throw new Error(
    "Para compartilhar vários itens em um único envio, instale a atualização do APK de desenvolvimento com o módulo de compartilhamento múltiplo. A seleção, exclusão e movimentação já funcionam no APK atual.",
  );
}
