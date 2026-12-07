import { GalleryBackground } from "../../components/GalleryBackground";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLibrary } from "../../context/LibraryContext";
import {
  getAlbums,
  getAlbumIds,
  mediaLibrary,
  messageFor,
  type AlbumItem,
  type MediaItem,
} from "../../lib/media";
import { colors, fonts } from "../../lib/theme";
import {
  albumCountLabel,
  getAlbumCounts,
  type AlbumCounts,
} from "../../lib/albumCounts";
import { common, Dialog, PermissionGate } from "../../components/Common";
import { MediaThumb } from "../../components/MediaThumb";
const covers = new Map<string, MediaItem | null>();
const countsCache = new Map<string, Promise<AlbumCounts>>();
function AlbumCard({
  item,
  width,
  revision,
  onPress,
}: {
  item: AlbumItem;
  width: number;
  revision: string;
  onPress: () => void;
}) {
  const [cover, setCover] = useState<MediaItem | null>(null);
  const [countResult, setCountResult] = useState<{
    key: string;
    counts: AlbumCounts | null;
  } | null>(null);
  const countKey = `${item.id}:${revision}`;
  useEffect(() => {
    let active = true;
    let task = countsCache.get(countKey);
    if (!task) {
      task = getAlbumCounts(item.id);
      countsCache.set(countKey, task);
      if (countsCache.size > 100)
        countsCache.delete(countsCache.keys().next().value!);
    }
    void task
      .then((counts) => {
        if (active) setCountResult({ key: countKey, counts });
      })
      .catch(() => {
        countsCache.delete(countKey);
        if (active) setCountResult({ key: countKey, counts: null });
      });
    return () => {
      active = false;
    };
  }, [countKey, item.id]);
  const countLabel =
    countResult?.key === countKey
      ? countResult.counts
        ? albumCountLabel(countResult.counts)
        : "Contagem indisponível"
      : "Contando...";
  useEffect(() => {
    let active = true;
    const key = `${item.id}:${revision}`;
    if (covers.has(key)) {
      void Promise.resolve(covers.get(key) ?? null).then((image) => {
        if (active) setCover(image);
      });
      return () => {
        active = false;
      };
    }
    void mediaLibrary()
      .then(async (lib) => {
        const ids = getAlbumIds(item.id);

        const resultados = await Promise.all(
          ids.map((id) =>
            new lib.Query()
              .album(new lib.Album(id))
              .within(lib.AssetField.MEDIA_TYPE, [
                lib.MediaType.IMAGE,
                lib.MediaType.VIDEO,
              ])
              .orderBy({
                key: lib.AssetField.MODIFICATION_TIME,
                ascending: false,
              })
              .limit(1)
              .exeForMetadata(),
          ),
        );

        const [first] = resultados
          .flat()
          .sort(
            (a, b) => (b.modificationTime ?? 0) - (a.modificationTime ?? 0),
          );
        const result = first
          ? {
              ...first,
              uri:
                Platform.OS === "android"
                  ? first.id
                  : await new lib.Asset(first.id).getUri(),
            }
          : null;
        covers.set(key, result);
        if (covers.size > 100) covers.delete(covers.keys().next().value!);
        if (active) setCover(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [item.id, revision]);
  return (
    <Pressable
      style={[styles.card, { width }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Abrir álbum ${item.title}`}
    >
      <View
        style={{
          height: width - 52,
          borderRadius: 15,
          overflow: "hidden",
          backgroundColor: colors.raised,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {cover ? (
          <View style={StyleSheet.absoluteFill}>
            <MediaThumb item={cover} />
          </View>
        ) : (
          <Ionicons name="albums-outline" size={42} color={colors.accent} />
        )}
      </View>
      <Text style={styles.albumName} numberOfLines={2}>
        {item.title}
      </Text>
      <Text style={styles.caption}>{countLabel}</Text>
    </Pressable>
  );
}
export default function AlbumsScreen() {
  const { access, revision } = useLibrary();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const columns = width >= 650 ? 3 : 2;
  const cardWidth = (width - 32 - (columns - 1) * 12) / columns;
  const [albums, setAlbums] = useState<AlbumItem[]>([]),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [reload, setReload] = useState(0);
  const saved = useRef<{
    data: AlbumItem[];
    revision: number;
    reload: number;
  } | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!access?.granted) {
        setAlbums([]);
        setBusy(false);
        return;
      }
      if (
        saved.current?.revision === revision &&
        saved.current.reload === reload
      ) {
        setAlbums(saved.current.data);
        return;
      }
      setBusy(true);
      void getAlbums()
        .then((data) => {
          if (active) {
            setAlbums(data);
            saved.current = { data, revision, reload };
          }
        })
        .catch((e) => {
          if (active) setError(messageFor(e));
        })
        .finally(() => {
          if (active) setBusy(false);
        });
      return () => {
        active = false;
      };
    }, [access?.granted, revision, reload]),
  );
  return (
    <GalleryBackground albums>
      <SafeAreaView
        style={[common.screen, { backgroundColor: "transparent" }]}
        edges={["top", "left", "right"]}
      >
        <View style={[common.header, { paddingBottom: 0 }]}>
          <Text style={common.eyebrow}>GALERIA</Text>
          <View style={styles.heading}>
            <Text style={common.title}>Álbuns</Text>
            {access?.granted && (
              <Pressable
                style={styles.refresh}
                onPress={() => setReload((value) => value + 1)}
                accessibilityLabel="Atualizar álbuns"
              >
                <Ionicons
                  name="refresh-outline"
                  size={24}
                  color={colors.accent}
                />
              </Pressable>
            )}
          </View>
          <Text style={common.subtitle}>
            Cada pasta, uma coleção de momentos.
          </Text>
        </View>
        {!access?.granted ? (
          <PermissionGate />
        ) : busy ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
        ) : (
          <FlatList
            style={{ flex: 1, marginBottom: 74 }}
            key={columns}
            data={albums}
            keyExtractor={(item) => item.id}
            numColumns={columns}
            contentContainerStyle={styles.list}
            columnWrapperStyle={{ gap: 12 }}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={5}
            ListEmptyComponent={
              <View style={common.empty}>
                <Ionicons
                  name="albums-outline"
                  size={42}
                  color={colors.accent}
                />
                <Text style={common.emptyText}>
                  Seus álbuns aparecerão aqui quando houver fotos ou vídeos
                  disponíveis.
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <AlbumCard
                item={item}
                width={cardWidth}
                revision={`${revision}:${reload}`}
                onPress={() =>
                  router.push({
                    pathname: "/album",
                    params: { id: item.id, title: item.title },
                  })
                }
              />
            )}
          />
        )}
        {error && (
          <Dialog
            title="Álbuns"
            message={error}
            onClose={() => setError(null)}
          />
        )}
      </SafeAreaView>
    </GalleryBackground>
  );
}
const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  refresh: {
    padding: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "rgba(168, 183, 203, 0.60)",
    borderRadius: 14,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 0,
  },
  card: {
    padding: 10,
    backgroundColor: "rgba(57, 69, 86, 0.40)",
    borderRadius: 22,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#CCD7E4",
  },
albumName: {
  fontFamily: fonts.bold,
  color: colors.text,
  fontSize: 15,
  marginTop: 6,
  marginHorizontal: 4,
},
caption: {
  fontFamily: fonts.regular,
  color: colors.muted,
  fontSize: 11,
  marginTop: 2,
  marginBottom: 0,
  marginHorizontal: 4,
},
});
