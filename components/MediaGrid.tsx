import { GalleryBackground } from "./GalleryBackground";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  Alert,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect, useRouter, useNavigation } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLibrary } from "../context/LibraryContext";
import {
  durationLabel,
  getPage,
  messageFor,
  type Filter,
  type MediaItem,
  type MediaPage,
} from "../lib/media";
import { colors, fonts } from "../lib/theme";
import { Action, common, Dialog, PermissionGate } from "./Common";
import { MediaThumb } from "./MediaThumb";
import { Viewer } from "./Viewer";
import { SelectionActions } from "./SelectionActions";
import GalleryActions from "../modules/gallery-actions";

const cache = new Map<
  string,
  MediaPage & { revision: number; request: number }
>();
export function MediaGrid({
  albumId,
  title = "Fotos",
}: {
  albumId?: string;
  title?: string;
}) {
  const { access, revision, changed, chooseMore } = useLibrary();
  const router = useRouter();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const columns = width >= 650 ? 5 : 3;
  const cell = (width - 24 - (columns - 1) * 6) / columns;
  const [homeFilter, setFilter] = useState<Filter>("photos");
  const filter: Filter = albumId ? "all" : homeFilter;
  const [items, setItems] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState(false),
    [paging, setPaging] = useState(false);
  const [more, setMore] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [refreshId, setRefreshId] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (albumId) return;

      navigation.setOptions({
        tabBarStyle: {
          backgroundColor: "rgba(125, 155, 180, 0.30)",
          borderRadius: 22,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.35)",
          marginHorizontal: 12,
          marginBottom: 8,
          height: 66,
          paddingTop: 8,
          paddingBottom: 8,
          elevation: 0,
          shadowOpacity: 0,
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          display: selectionMode ? "none" : "flex",
        },
      });
    }, [navigation, selectionMode, albumId]),
  );
  const [selection, setSelection] = useState<Map<string, MediaItem>>(new Map());
  const [actionBusy, setActionBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const resetSelection = useCallback(() => {
    setSelection(new Map());
    setSelectionMode(false);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (actionBusy) return true;
        if (selectionMode) {
          resetSelection();
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [selectionMode, actionBusy, resetSelection]),
  );
  const offset = useRef(0),
    lock = useRef(false),
    generation = useRef(0);
  const key = `${albumId ?? "library"}:${filter}`;
  useFocusEffect(
    useCallback(() => {
      const ticket = ++generation.current;
      if (actionBusy)
        return () => {
          generation.current++;
        };
      lock.current = false;
      setPaging(false);
      if (!access?.granted) {
        setSelectedId(null);
        resetSelection();
        setItems([]);
        setBusy(false);
        return;
      }
      if (selectedId)
        return () => {
          generation.current++;
        };
      const saved = cache.get(key);
      if (saved && saved.revision === revision && saved.request === refreshId) {
        setItems(saved.items);
        offset.current = saved.nextOffset;
        setMore(saved.hasMore);
        setBusy(false);
        return () => {
          generation.current++;
        };
      }
      lock.current = true;
      setBusy(true);
      setItems([]);
      setMore(false);
      offset.current = 0;
      void getPage(filter, albumId)
        .then((page) => {
          if (ticket !== generation.current) return;
          setItems(page.items);
          offset.current = page.nextOffset;
          setMore(page.hasMore);
          cache.set(key, { ...page, revision, request: refreshId });
          if (cache.size > 12) cache.delete(cache.keys().next().value!);
        })
        .catch((e) => {
          if (ticket === generation.current) setError(messageFor(e));
        })
        .finally(() => {
          if (ticket === generation.current) {
            lock.current = false;
            setBusy(false);
          }
        });
      return () => {
        generation.current++;
      };
    }, [
      access?.granted,
      albumId,
      filter,
      key,
      revision,
      refreshId,
      selectedId,
      actionBusy,
      resetSelection,
    ]),
  );
  async function loadMore() {
    if (lock.current || !more || !access?.granted) return;
    lock.current = true;
    setPaging(true);
    const ticket = generation.current;
    try {
      const page = await getPage(filter, albumId, offset.current);
      if (ticket !== generation.current) return;
      const merged = [
        ...new Map(
          [...items, ...page.items].map((item) => [item.id, item]),
        ).values(),
      ];
      setItems(merged);
      offset.current = page.nextOffset;
      setMore(page.hasMore);
      cache.set(key, {
        items: merged,
        hasMore: page.hasMore,
        nextOffset: page.nextOffset,
        revision,
        request: refreshId,
      });
    } catch (e) {
      if (ticket === generation.current) setError(messageFor(e));
    } finally {
      if (ticket === generation.current) {
        lock.current = false;
        setPaging(false);
      }
    }
  }
  function startSelection(item?: MediaItem) {
    if (busy || paging || actionBusy) return;
    setSelectedId(null);
    setSelectionMode(true);
    if (item) setSelection((current) => new Map(current).set(item.id, item));
  }
  function pressItem(item: MediaItem) {
    if (actionBusy) return;

    if (GalleryActions?.modoSelecao?.()) {
      void GalleryActions.selecionarMidia(item.id).catch(() => {
        Alert.alert("Galeria", "Não foi possível selecionar o arquivo.");
      });
      return;
    }

    if (!selectionMode) {
      if (item.mediaType === "video" && GalleryActions?.abrirVideo) {
        void GalleryActions.abrirVideo(item.id).catch(() => {
          setSelectedId(item.id);
        });
        return;
      }

      setSelectedId(item.id);
      return;
    }

    setSelection((current) => {
      const next = new Map(current);
      if (next.has(item.id)) next.delete(item.id);
      else next.set(item.id, item);
      return next;
    });
  }
  const selectedIndex = items.findIndex((item) => item.id === selectedId);
  const selected = items[selectedIndex];
  return (
    <GalleryBackground albums={Boolean(albumId)}>
      <SafeAreaView
        style={[common.screen, { backgroundColor: "transparent" }]}
        edges={["top", "left", "right"]}
      >
        <View style={[common.header, !albumId && { paddingBottom: 9 }]}>
          {albumId && (
            <Pressable
              onPress={() => {
                if (!actionBusy) {
                  resetSelection();
                  router.back();
                }
              }}
              disabled={actionBusy}
              style={styles.back}
              accessibilityLabel="Voltar aos álbuns"
            >
              <Ionicons name="arrow-back" size={22} color={colors.accent} />
              <Text style={styles.backText}>Álbuns</Text>
            </Pressable>
          )}
          <Text style={common.eyebrow}>GALERIA</Text>
          <View
            style={[
              styles.heading,
              albumId && { flexDirection: "row", alignItems: "center" },
            ]}
          >
            <Text
              style={[
                common.title,
                {
                  flexShrink: 1,
                  fontSize: selectionMode ? 22 : 28,
                  flex: 1,
                },
              ]}
              numberOfLines={albumId ? undefined : 1}
            >
              {selectionMode
                ? `${selection.size} selecionado${selection.size === 1 ? "" : "s"}`
                : title}
            </Text>
            {access?.granted && !selectionMode && (
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "flex-end",
                  gap: 8,
                  width: undefined,
                  marginTop: 0,
                }}
              >
                <Pressable
                  style={styles.refresh}
                  onPress={() => {
                    cache.delete(key);
                    setRefreshId((value) => value + 1);
                  }}
                  disabled={busy || actionBusy}
                  accessibilityLabel="Atualizar fotos e vídeos"
                >
                  <Ionicons
                    name="refresh-outline"
                    color={colors.accent}
                    size={24}
                  />
                </Pressable>
                <Pressable
                  style={styles.refresh}
                  onPress={() => setMenuOpen(true)}
                  disabled={busy || actionBusy}
                  accessibilityLabel="Opções da galeria"
                >
                  <Ionicons
                    name="ellipsis-vertical"
                    color={colors.accent}
                    size={24}
                  />
                </Pressable>
              </View>
            )}
            {selectionMode && (
              <Pressable
                style={styles.refresh}
                onPress={resetSelection}
                disabled={actionBusy}
                accessibilityLabel="Cancelar seleção"
              >
                <Ionicons name="close" color={colors.accent} size={24} />
              </Pressable>
            )}
          </View>
          <Text style={common.subtitle}>
            {albumId
              ? "Momentos guardados nesta pasta."
              : "Seus momentos, do seu jeito."}
          </Text>
        </View>
        {!access?.granted ? (
          <PermissionGate />
        ) : (
          <>
            {access.accessPrivileges === "limited" && (
              <Pressable
                onPress={() => void chooseMore()}
                style={styles.limited}
              >
                <Text style={styles.limitedText}>
                  Acesso a itens selecionados · Escolher mais
                </Text>
              </Pressable>
            )}
            {!albumId && (
              <View style={[styles.filters, !albumId && styles.homeFilters]}>
                {(["photos", "videos"] as const).map((value) => {
                  const active = filter === value;
                  return (
                    <Pressable
                      key={value}
                      style={[
                        styles.chip,
                        !albumId && styles.homeChip,
                        active && styles.chipActive,
                      ]}
                      disabled={actionBusy}
                      onPress={() => setFilter(value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          !albumId && styles.homeChipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {value === "photos" ? "Fotos" : "Vídeos"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {selectionMode && (
              <View style={styles.selectionOptions}>
                <Text style={styles.selectionHint}>
                  Toque nas miniaturas para marcar.
                </Text>
                <Pressable
                  disabled={busy || actionBusy || !items.length}
                  onPress={() =>
                    setSelection((current) => {
                      const next = new Map(current);
                      for (const item of items) next.set(item.id, item);
                      return next;
                    })
                  }
                  style={styles.markAll}
                  accessibilityLabel="Marcar todos os itens carregados"
                >
                  <Text style={styles.markText}>Marcar carregados</Text>
                </Pressable>
              </View>
            )}
            {busy ? (
              <View style={common.empty}>
                <ActivityIndicator color={colors.accent} />
                <Text style={common.emptyText}>
                  Carregando seus momentos...
                </Text>
              </View>
            ) : (
              <FlatList
                style={{
                  flex: 1,
                  marginTop: 6,
                  marginBottom: albumId || selectionMode ? 0 : 74,
                }}
                key={columns}
                data={items}
                extraData={selection}
                numColumns={columns}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                  styles.grid,
                  selectionMode && { paddingTop: 17 },
                ]}
                columnWrapperStyle={{ gap: 6 }}
                initialNumToRender={12}
                maxToRenderPerBatch={12}
                windowSize={5}
                onEndReached={() => void loadMore()}
                onEndReachedThreshold={0.5}
                refreshing={false}
                onRefresh={
                  selectionMode
                    ? undefined
                    : () => {
                        cache.delete(key);
                        setRefreshId((value) => value + 1);
                      }
                }
                ListEmptyComponent={
                  <View style={common.empty}>
                    <Ionicons
                      name="images-outline"
                      size={42}
                      color={colors.accent}
                    />
                    <Text style={common.emptyText}>
                      {albumId
                        ? "Nenhuma foto ou vídeo nesta pasta."
                        : "Nenhum item encontrado. Fotos e vídeos novos aparecem aqui quando registrados pelo celular."}
                    </Text>
                  </View>
                }
                ListFooterComponent={
                  paging ? (
                    <ActivityIndicator
                      color={colors.accent}
                      style={{ padding: 20 }}
                    />
                  ) : more ? (
                    <Action
                      title="Carregar mais"
                      onPress={() => void loadMore()}
                    />
                  ) : undefined
                }
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir ${item.mediaType === "video" ? "vídeo" : "foto"} ${item.filename ?? ""}`}
                    onPress={() => pressItem(item)}
                    onLongPress={() => startSelection(item)}
                    delayLongPress={350}
                    disabled={actionBusy}
                    accessibilityState={{ selected: selection.has(item.id) }}
                    style={{
                      width: cell,
                      height: albumId
                        ? cell
                        : cell * (selectionMode ? 1.03 : 0.89),
                      borderRadius: 12,
                      overflow: "hidden",
                      marginBottom: 6,
                    }}
                  >
                    <MediaThumb item={item} />
                    {selectionMode && (
                      <View
                        pointerEvents="none"
                        style={[
                          StyleSheet.absoluteFill,
                          {
                            borderWidth: selection.has(item.id) ? 3 : 0,
                            borderColor: colors.accent,
                            borderRadius: 12,
                            backgroundColor: selection.has(item.id)
                              ? "rgba(120,185,235,0.16)"
                              : "transparent",
                          },
                        ]}
                      >
                        <View style={styles.check}>
                          <Ionicons
                            name={
                              selection.has(item.id)
                                ? "checkmark-circle"
                                : "ellipse-outline"
                            }
                            size={26}
                            color={
                              selection.has(item.id) ? colors.accent : "#FFFFFF"
                            }
                          />
                        </View>
                      </View>
                    )}
                    {item.mediaType === "video" && (
                      <View style={styles.badge}>
                        <Ionicons name="play" color="#FFFFFF" size={12} />
                        <Text style={styles.time}>
                          {durationLabel(item.duration)}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                )}
              />
            )}
          </>
        )}
        {selectionMode && access?.granted && (
          <SelectionActions
            items={[...selection.values()]}
            sourceAlbumId={albumId}
            onBusy={setActionBusy}
            onComplete={() => {
              resetSelection();
              cache.clear();
              changed();
            }}
            onError={(message) => setError(message)}
          />
        )}
        <Modal
          visible={menuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuOpen(false)}
        >
          <Pressable
            style={styles.menuOverlay}
            onPress={() => setMenuOpen(false)}
          >
            <View style={styles.menuCard}>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuOpen(false);
                  startSelection();
                }}
              >
                <Text style={styles.menuText}>Selecionar itens</Text>
              </Pressable>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuOpen(false);
                  router.push({
                    pathname: "/collection",
                    params: { kind: "favorites" },
                  });
                }}
              >
                <Text style={styles.menuText}>Favoritos</Text>
              </Pressable>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuOpen(false);
                  router.push({
                    pathname: "/collection",
                    params: { kind: "trash" },
                  });
                }}
              >
                <Text style={styles.menuText}>Lixeira</Text>
              </Pressable>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuOpen(false);
                  router.navigate("/(tabs)/settings");
                }}
              >
                <Text style={styles.menuText}>Configurações</Text>
              </Pressable>
            </View>
          </Pressable>
        </Modal>
        {selected && (
          <Viewer
            key={selected.id}
            item={selected}
            onClose={() => setSelectedId(null)}
            previous={selectedIndex > 0}
            next={selectedIndex < items.length - 1}
            onStep={(direction) => {
              const item = items[selectedIndex + direction];
              if (item) setSelectedId(item.id);
            }}
            onDeleted={() => {
              setSelectedId(null);
              cache.clear();
              changed();
            }}
          />
        )}
        {error && (
          <Dialog
            title="Galeria"
            message={error}
            onClose={() => setError(null)}
          />
        )}
      </SafeAreaView>
    </GalleryBackground>
  );
}
const styles = StyleSheet.create({
  selectionOptions: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 6,
    gap: 8,
  },
  selectionHint: {
    flex: 1,
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  markAll: {
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  markText: {
    fontFamily: fonts.medium,
    color: colors.accent,
    fontSize: 11,
  },
  check: {
    position: "absolute",
    right: 5,
    top: 5,
    borderRadius: 20,
    backgroundColor: "rgba(20,30,42,0.6)",
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: "rgba(16,22,30,0.30)",
    alignItems: "flex-end",
    paddingTop: 90,
    paddingRight: 18,
  },
  menuCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    minWidth: 200,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuItem: {
    paddingHorizontal: 20,
    paddingVertical: 17,
  },
  menuText: {
    fontFamily: fonts.regular,
    color: colors.text,
    fontSize: 14,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
  },
  refresh: {
    padding: 10,
    backgroundColor: "rgba(68, 78, 92, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(168, 183, 203, 0.60)",
    borderRadius: 14,
  },
  back: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    paddingVertical: 10,
    marginBottom: 8,
  },
  backText: {
    color: colors.accent,
    fontFamily: fonts.medium,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
  },
  chip: {
    maxWidth: "100%",
    minHeight: 40,
    justifyContent: "center",
    paddingVertical: 9,
    paddingHorizontal: 17,
    borderRadius: 20,
    backgroundColor: "rgba(68, 78, 92, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(168, 183, 203, 0.50)",
  },
  chipActive: {
    backgroundColor: "rgba(166, 213, 255, 0.70)",
  },
  homeFilters: {
    flexWrap: "nowrap",
    gap: 12,
    marginBottom: 0,
  },
  homeChip: {
    flexBasis: 0,
    flexGrow: 1,
    flexShrink: 1,
    width: 0,
    minWidth: 0,
    minHeight: 54,
    alignItems: "center",
    paddingHorizontal: 0,
    borderRadius: 16,
  },
  homeChipText: {
    fontSize: 15,
  },
  chipText: {
    fontFamily: fonts.medium,
    color: colors.muted,
    fontSize: 13,
  },
  chipTextActive: {
    color: "#243A50",
  },
  grid: {
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 0,
  },
  badge: {
    position: "absolute",
    right: 6,
    bottom: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(22,31,43,0.75)",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  time: {
    color: "#FFFFFF",
    fontFamily: fonts.medium,
    fontSize: 10,
  },
  limited: {
    backgroundColor: colors.card,
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 12,
    padding: 12,
  },
  limitedText: {
    color: colors.accent,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
});
