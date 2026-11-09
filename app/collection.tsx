import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GalleryBackground } from "../components/GalleryBackground";
import { MediaThumb } from "../components/MediaThumb";
import { Viewer } from "../components/Viewer";
import { Action, common, Dialog, PermissionGate } from "../components/Common";
import {
  collectTrashItems,
  emptyTrashItems,
  deleteFromTrash,
  getFavoritePage,
  getTrash,
  setFavorites,
  trashItems,
} from "../lib/collections";
import { messageFor, type MediaItem } from "../lib/media";
import { useLibrary } from "../context/LibraryContext";
import { colors, fonts } from "../lib/theme";
export default function CollectionScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const trash = kind === "trash";
  const router = useRouter();
  const { access, revision, changed } = useLibrary();
  const [items, setItems] = useState<MediaItem[]>([]),
    [busy, setBusy] = useState(false),
    [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [target, setTarget] = useState<MediaItem | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null),
    [more, setMore] = useState(false);
  const [emptyTarget, setEmptyTarget] = useState<MediaItem[] | null>(null);
  const [progress, setProgress] = useState("");
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener(
        "hardwareBackPress",
        () => acting,
      );
      return () => sub.remove();
    }, [acting]),
  );
  const offset = useRef(0),
    lock = useRef(false),
    generation = useRef(0);
  useFocusEffect(
    useCallback(() => {
      const ticket = ++generation.current;
      void revision;
      if (!access?.granted) {
        setSelected(null);
        setTarget(null);
        setEmptyTarget(null);
        setItems([]);
        setBusy(false);
        return;
      }
      if (acting || selected)
        return () => {
          generation.current++;
        };
      setBusy(true);
      void (trash ? getTrash() : getFavoritePage())
        .then((page) => {
          if (ticket === generation.current) {
            setItems(page.items);
            setMore(page.hasMore);
            offset.current = page.nextOffset;
          }
        })
        .catch((e) => {
          if (ticket === generation.current) {
            setItems([]);
            setError(messageFor(e));
          }
        })
        .finally(() => {
          if (ticket === generation.current) setBusy(false);
        });
      return () => {
        generation.current++;
      };
    }, [trash, access?.granted, revision, acting, selected]),
  );
  async function loadMore() {
    if (!more || busy || acting || lock.current) return;
    lock.current = true;
    const ticket = generation.current;
    try {
      const page = await (trash
        ? getTrash(offset.current)
        : getFavoritePage(offset.current));
      if (ticket === generation.current) {
        setItems((current) => [
          ...new Map(
            [...current, ...page.items].map((item) => [item.id, item]),
          ).values(),
        ]);
        setMore(page.hasMore);
        offset.current = page.nextOffset;
      }
    } catch (e) {
      setError(messageFor(e));
    } finally {
      lock.current = false;
    }
  }
  async function act(
    item: MediaItem,
    operation: "restore" | "delete" | "unfavorite",
  ) {
    if (lock.current) return;
    lock.current = true;
    setActing(true);
    try {
      if (operation === "restore") {
        if (!(await trashItems([item], false))) return;
      } else if (operation === "delete") {
        if (!(await deleteFromTrash(item))) return;
      } else await setFavorites([item], false);
      setItems((current) => current.filter((row) => row.id !== item.id));
      changed();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setTarget(null);
      lock.current = false;
      setActing(false);
    }
  }
  async function prepareEmptyTrash() {
    if (lock.current || acting || !access?.granted) return;
    lock.current = true;
    setActing(true);
    setProgress("Conferindo todos os itens...");
    try {
      const all = await collectTrashItems();
      if (all.length) setEmptyTarget(all);
      else {
        changed();
        setError("A Lixeira já está vazia.");
      }
    } catch (e) {
      setError(messageFor(e));
    } finally {
      lock.current = false;
      setActing(false);
      setProgress("");
    }
  }
  async function confirmEmptyTrash() {
    if (lock.current || !emptyTarget || !access?.granted) return;
    lock.current = true;
    setActing(true);
    setProgress(`Excluindo 0 de ${emptyTarget.length}...`);
    try {
      const result = await emptyTrashItems(emptyTarget, (deleted) =>
        setProgress(`Excluindo ${deleted} de ${emptyTarget.length}...`),
      );
      setError(
        result.cancelled
          ? `Operação cancelada. ${result.deleted} itens foram excluídos.`
          : `${result.deleted} itens excluídos definitivamente.`,
      );
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setEmptyTarget(null);
      lock.current = false;
      setActing(false);
      setProgress("");
      changed();
    }
  }
  const index = items.findIndex((item) => item.id === selected?.id);
  return (
    <GalleryBackground albums={trash}>
      <SafeAreaView
        style={[common.screen, { backgroundColor: "transparent" }]}
        edges={["top", "left", "right"]}
      >
        <View style={common.header}>
          <Pressable
            disabled={acting}
            style={styles.back}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={23} color={colors.accent} />
            <Text style={styles.label}>Voltar</Text>
          </Pressable>
          <Text style={common.title}>{trash ? "Lixeira" : "Favoritos"}</Text>
          <Text style={common.subtitle}>
            {trash
              ? "Restaure seus arquivos ou exclua definitivamente. O Android controla o prazo de permanência."
              : "Suas fotos e vídeos marcados com o coração."}
          </Text>
          {trash && access?.granted && (
            <View style={{ marginTop: 14 }}>
              <Action
                title={acting && progress ? progress : "Esvaziar lixeira"}
                icon="trash-outline"
                disabled={busy || acting}
                onPress={() => void prepareEmptyTrash()}
              />
            </View>
          )}
        </View>
        {!access?.granted ? (
          <PermissionGate />
        ) : busy ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            onEndReached={() => void loadMore()}
            onEndReachedThreshold={0.3}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={common.emptyText}>
                {trash
                  ? "Nenhum item disponível na Lixeira."
                  : "Nenhum favorito ainda. Abra uma foto ou vídeo e toque no coração."}
              </Text>
            }
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Pressable
                  disabled={trash || acting}
                  onPress={() => setSelected(item)}
                  style={styles.preview}
                >
                  <MediaThumb item={item} />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label} numberOfLines={2}>
                    {item.filename ?? "Arquivo"}
                  </Text>
                  {trash ? (
                    <>
                      <Action
                        title="Restaurar"
                        icon="refresh-outline"
                        disabled={acting}
                        onPress={() => void act(item, "restore")}
                      />
                      <Action
                        title="Excluir definitivamente"
                        icon="trash-outline"
                        disabled={acting}
                        onPress={() => setTarget(item)}
                      />
                    </>
                  ) : (
                    <Pressable
                      disabled={acting}
                      style={styles.back}
                      onPress={() => void act(item, "unfavorite")}
                      accessibilityLabel="Remover dos favoritos"
                    >
                      <Ionicons name="heart" size={25} color={colors.accent} />
                      <Text style={styles.label}>Remover</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}
          />
        )}
        {selected && (
          <Viewer
            key={selected.id}
            item={selected}
            onClose={() => setSelected(null)}
            previous={index > 0}
            next={index < items.length - 1}
            onStep={(direction) =>
              setSelected(items[index + direction] ?? null)
            }
            onDeleted={() => {
              setSelected(null);
              changed();
            }}
          />
        )}
        {target && (
          <Dialog
            title="Excluir definitivamente?"
            message="Este arquivo será apagado do celular e não poderá ser restaurado pela Galeria."
            onClose={() => setTarget(null)}
            confirm={() => void act(target, "delete")}
            busy={acting}
          />
        )}
        {emptyTarget && (
          <Dialog
            title="Esvaziar lixeira?"
            message={`Excluir definitivamente os ${emptyTarget.length} itens encontrados na Lixeira? Eles não poderão ser restaurados. O Android também pedirá confirmação; acima de 200 itens, confirme cada lote.`}
            confirmLabel="Excluir tudo definitivamente"
            onClose={() => setEmptyTarget(null)}
            confirm={() => void confirmEmptyTrash()}
            busy={acting}
          />
        )}
        {error && (
          <Dialog
            title={trash ? "Lixeira" : "Favoritos"}
            message={error}
            onClose={() => setError(null)}
          />
        )}
      </SafeAreaView>
    </GalleryBackground>
  );
}
const styles = StyleSheet.create({
  list: {
    padding: 18,
    gap: 14,
    paddingBottom: 40,
  },
  card: {
    flexDirection: "row",
    gap: 14,
    padding: 14,
    borderRadius: 20,
    backgroundColor: "rgba(57,69,86,0.82)",
    borderWidth: 1,
    borderColor: "rgba(168,183,203,0.4)",
  },
  preview: {
    width: 85,
    height: 110,
    borderRadius: 12,
    overflow: "hidden",
  },
  label: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
});
