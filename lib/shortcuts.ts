import type { AlbumItem } from "./media";
export type FolderShortcut = AlbumItem & { label: string };
const normalize = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
/** Real folders only; no inferred people, places or image recognition. */
export function folderShortcuts(albums: AlbumItem[]): FolderShortcut[] {
  const definitions = [
    {
      label: "Câmera",
      matches: (name: string) => /^(camera|dcim)$/.test(name),
    },
    {
      label: "Capturas",
      matches: (name: string) => /screenshot|captur.*tela/.test(name),
    },
    {
      label: "Downloads",
      matches: (name: string) => /^downloads?$/.test(name),
    },
    {
      label: "WhatsApp",
      matches: (name: string) =>
        /whatsapp/.test(name) && !/video|audio/.test(name),
    },
  ];
  const used = new Set<string>();
  const result: FolderShortcut[] = [];
  for (const definition of definitions) {
    const album = albums.find(
      (item) => !used.has(item.id) && definition.matches(normalize(item.title)),
    );
    if (album) {
      result.push({ ...album, label: definition.label });
      used.add(album.id);
    }
  }
  // A phone with different folder names still gets useful shortcuts, without fake empty buttons.
  for (const album of albums) {
    if (result.length >= 4) break;
    if (used.has(album.id)) continue;
    const name = normalize(album.title);
    if (definitions.some((entry) => entry.matches(name))) continue;
    result.push({ ...album, label: album.title });
    used.add(album.id);
  }
  return result;
}
