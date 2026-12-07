import { setFavorites, trashItems } from "../lib/collections";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  getAlbums,
  messageFor,
  type AlbumItem,
  type MediaItem,
} from "../lib/media";
import {
  createAlbumWithSelected,
  moveSelectedItems,
  shareSelectedItems,
} from "../lib/selection";
import { colors, fonts } from "../lib/theme";
import { Action, Dialog } from "./Common";
export function SelectionActions({
  items,
  onComplete,
  onBusy,
  sourceAlbumId,
  onError,
}: {
  items: MediaItem[];
  onComplete: () => void;
  onBusy: (busy: boolean) => void;
  sourceAlbumId?: string;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false),
    [moving, setMoving] = useState(false);
  const [loadingAlbums, setLoadingAlbums] = useState(false),
    [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [destination, setDestination] = useState<AlbumItem | null>(null);
  const [newAlbum, setNewAlbum] = useState(false),
    [albumName, setAlbumName] = useState("");
  const lock = useRef(false);
  async function perform(kind: "share" | "delete" | "move" | "favorite") {
    if (lock.current || !items.length) return;
    lock.current = true;
    setBusy(true);
    onBusy(true);
    try {
      if (kind === "share") await shareSelectedItems(items);
      else if (kind === "delete") {
        if (!(await trashItems(items))) return;
      } else if (kind === "favorite") await setFavorites(items, true);
      else if (newAlbum) await createAlbumWithSelected(items, albumName);
      else if (destination) await moveSelectedItems(items, destination.id);
      else return;
      setDeleting(false);
      setMoving(false);
      if (kind !== "share") onComplete();
    } catch (e) {
      setDeleting(false);
      setMoving(false);
      if (kind === "share") setError(messageFor(e));
      else {
        onError(messageFor(e));
        onComplete();
      }
    } finally {
      lock.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  async function chooseDestination() {
    if (lock.current || !items.length) return;
    lock.current = true;
    setLoadingAlbums(true);
    onBusy(true);
    setDestination(null);
    setNewAlbum(false);
    setAlbumName("");
    setMoving(true);
    try {
      setAlbums(
        (await getAlbums()).filter((album) => album.id !== sourceAlbumId),
      );
    } catch (e) {
      setMoving(false);
      setError(messageFor(e));
    } finally {
      lock.current = false;
      setLoadingAlbums(false);
      onBusy(false);
    }
  }
  const disabled = !items.length || busy || loadingAlbums;
  return (
    <>
      <View style={styles.bar}>
        <Pressable
          style={[styles.tool, disabled && { opacity: 0.4 }]}
          onPress={() => void perform("favorite")}
          disabled={disabled}
          accessibilityLabel="Adicionar selecionados aos favoritos"
        >
          <Ionicons name="heart-outline" size={24} color={colors.accent} />
          <Text style={styles.toolText}>Favoritar</Text>
        </Pressable>
        <Pressable
          style={[styles.tool, disabled && { opacity: 0.4 }]}
          onPress={() => void perform("share")}
          disabled={disabled}
          accessibilityLabel="Compartilhar selecionados"
        >
          <Ionicons
            name="share-social-outline"
            size={24}
            color={colors.accent}
          />
          <Text style={styles.toolText}>Compartilhar</Text>
        </Pressable>
        <Pressable
          style={[styles.tool, disabled && { opacity: 0.4 }]}
          onPress={() => void chooseDestination()}
          disabled={disabled}
          accessibilityLabel="Mover selecionados"
        >
          <Ionicons
            name="folder-open-outline"
            size={24}
            color={colors.accent}
          />
          <Text style={styles.toolText}>Mover</Text>
        </Pressable>
        <Pressable
          style={[styles.tool, disabled && { opacity: 0.4 }]}
          onPress={() => setDeleting(true)}
          disabled={disabled}
          accessibilityLabel="Enviar selecionados à Lixeira"
        >
          <Ionicons name="trash-outline" size={24} color={colors.danger} />
          <Text style={styles.toolText}>Lixeira</Text>
        </Pressable>
      </View>
      {busy && (
        <ActivityIndicator
          color={colors.accent}
          style={{ paddingBottom: 10 }}
        />
      )}
      {deleting && (
        <Dialog
          title={`Enviar à Lixeira: ${items.length} ${items.length === 1 ? "item" : "itens"}?`}
          message="Os itens sairão dos álbuns e poderão ser restaurados pela Lixeira. Confirme também na janela do Android."
          confirmLabel="Enviar à Lixeira"
          onClose={() => setDeleting(false)}
          confirm={() => void perform("delete")}
          busy={busy}
        />
      )}
      <Modal
        visible={moving}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy && !loadingAlbums) setMoving(false);
        }}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.title}>
              {destination || newAlbum
                ? "Confirmar movimentação"
                : "Mover para álbum"}
            </Text>
            {loadingAlbums ? (
              <ActivityIndicator color={colors.accent} />
            ) : destination ? (
              <Text style={styles.description}>
                Mover {items.length} {items.length === 1 ? "item" : "itens"}{" "}
                para “{destination.title}”?
              </Text>
            ) : newAlbum ? (
              <>
                <Text style={styles.description}>
                  Os {items.length} itens selecionados serão movidos para o novo
                  álbum.
                </Text>
                <TextInput
                  style={styles.input}
                  value={albumName}
                  onChangeText={setAlbumName}
                  placeholder="Nome do novo álbum"
                  placeholderTextColor={colors.muted}
                  editable={!busy}
                  maxLength={80}
                  autoFocus
                  accessibilityLabel="Nome do novo álbum"
                />
              </>
            ) : (
              <>
                <Action
                  title="Novo álbum"
                  icon="add-outline"
                  onPress={() => setNewAlbum(true)}
                />
                <FlatList
                  data={albums}
                  style={{ flexGrow: 0 }}
                  keyExtractor={(album) => album.id}
                  ListEmptyComponent={
                    <Text style={styles.description}>
                      Nenhum outro álbum disponível. Você pode criar um acima.
                    </Text>
                  }
                  renderItem={({ item }) => (
                    <Pressable
                      style={styles.album}
                      onPress={() => setDestination(item)}
                    >
                      <Ionicons
                        name="albums-outline"
                        color={colors.accent}
                        size={22}
                      />
                      <Text style={styles.albumText}>{item.title}</Text>
                    </Pressable>
                  )}
                />
              </>
            )}
            {(destination || newAlbum) && (
              <Action
                title={busy ? "Movendo..." : "Mover itens"}
                icon="folder-open-outline"
                disabled={busy || (newAlbum && !albumName.trim())}
                onPress={() => void perform("move")}
              />
            )}
            <Action
              title={destination || newAlbum ? "Voltar" : "Cancelar"}
              disabled={busy || loadingAlbums}
              onPress={() => {
                if (destination || newAlbum) {
                  setDestination(null);
                  setNewAlbum(false);
                } else setMoving(false);
              }}
            />
          </View>
        </View>
      </Modal>
      {error && (
        <Dialog
          title="Galeria"
          message={error}
          onClose={() => setError(null)}
        />
      )}
    </>
  );
}
const styles = StyleSheet.create({
bar: {
  backgroundColor: "rgba(125, 155, 180, 0.30)",
  flexDirection: "row",
  alignItems: "center",
  marginHorizontal: 12,
  marginBottom: 8,
  height: 66,
  borderRadius: 22,
  borderWidth: 1,
  borderColor: "rgba(255, 255, 255, 0.35)",
},
  tool: {
    flex: 1,
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
  },
  toolText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(16,22,30,0.68)",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    maxHeight: "80%",
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 22,
    gap: 16,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 20,
  },
  description: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
  },
  album: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  albumText: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  input: {
    backgroundColor: colors.background,
    color: colors.text,
    fontFamily: fonts.regular,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
});
