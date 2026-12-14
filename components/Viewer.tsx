import GalleryActions from "../modules/gallery-actions";
import { mediaLibrary } from "../lib/media";
import { PhotoEditor } from "./PhotoEditor";

import { getFavorites, setFavorites, trashItems } from "../lib/collections";

import { Component, useEffect, useRef, useState } from "react";

import {
  ActivityIndicator,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  View,
} from "react-native";

import { Image } from "expo-image";

import { useVideoPlayer, VideoView } from "expo-video";

import { Directory, File, Paths } from "expo-file-system";

import * as Sharing from "expo-sharing";

import Ionicons from "@expo/vector-icons/Ionicons";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { messageFor, shareUri, type MediaItem } from "../lib/media";

import { colors, fonts } from "../lib/theme";

import { Action } from "./Common";

async function makeShareFile(uri: string, name: string) {
  const directory = new Directory(Paths.cache, `galeria-share-${Date.now()}`);

  await directory.create();

  const target = new File(directory, name.replace(/[\\/]/g, "_"));

  await new File(uri).copy(target);

  return target;
}

class Photo extends Component<{ uri: string }, { failed: boolean }> {
  state = { failed: false };

  private scale = new Animated.Value(1);
  private x = new Animated.Value(0);
  private y = new Animated.Value(0);

  private zoom = 1;
  private distance = 0;
  private pinchScale = 1;

  private position = { x: 0, y: 0 };

  private lastTouch: { x: number; y: number } | null = null;

  private handleTouches = (
    event: import("react-native").GestureResponderEvent
  ) => {
    const touches = event.nativeEvent.touches;

    if (touches.length >= 2) {
      this.lastTouch = null;

      const distance = Math.hypot(
        touches[0].pageX - touches[1].pageX,
        touches[0].pageY - touches[1].pageY
      );

      if (this.distance === 0) {
        this.distance = distance;
        this.pinchScale = this.zoom;
      }

      if (this.distance > 0) {
        this.zoom = Math.min(
          5,
          Math.max(1, this.pinchScale * distance / this.distance)
        );

        this.scale.setValue(this.zoom);

        if (this.zoom === 1) {
          this.position = { x: 0, y: 0 };
          this.x.setValue(0);
          this.y.setValue(0);
        }
      }

      return;
    }

    this.distance = 0;

    if (touches.length === 1 && this.zoom > 1) {
      const touch = {
        x: touches[0].pageX,
        y: touches[0].pageY,
      };

      if (this.lastTouch) {
        this.position.x += touch.x - this.lastTouch.x;
        this.position.y += touch.y - this.lastTouch.y;

        this.x.setValue(this.position.x);
        this.y.setValue(this.position.y);
      }

      this.lastTouch = touch;
    } else {
      this.lastTouch = null;
    }
  };

  private resetGesture = () => {
    this.distance = 0;
    this.lastTouch = null;
  };

  render() {
    return (
      <View
        style={{ flex: 1, overflow: "hidden" }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={this.handleTouches}
        onResponderMove={this.handleTouches}
        onResponderRelease={this.resetGesture}
        onResponderTerminate={this.resetGesture}
        onTouchStart={this.handleTouches}
        onTouchEnd={this.resetGesture}
        onTouchCancel={this.resetGesture}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            flex: 1,
            transform: [
              { translateX: this.x },
              { translateY: this.y },
              { scale: this.scale },
            ],
          }}
        >
          <Image
            source={{ uri: this.props.uri }}
            style={{ flex: 1 }}
            contentFit="contain"
            onError={() => this.setState({ failed: true })}
          />
        </Animated.View>

        {this.state.failed && (
          <Text style={styles.note}>
            Não foi possível carregar esta imagem.
          </Text>
        )}
      </View>
    );
  }
}
function Video({ uri }: { uri: string }) {
  const [error, setError] = useState<string | null>(null);

  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });

  useEffect(() => {
    const sub = player.addListener("statusChange", (status) => {
      if (status.status === "error")
        setError(status.error?.message ?? "Formato de vídeo indisponível.");
    });

    return () => sub.remove();
  }, [player]);

  return (
    <View style={{ flex: 1 }}>
      {error ? (
        <Text style={styles.note}>{error}</Text>
      ) : (
        <VideoView
          player={player}
          style={{ flex: 1 }}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: true }}
        />
      )}
    </View>
  );
}

export function Viewer({
  item,
  onClose,
  onDeleted,
  onStep,
  previous,
  next,
}: {
  item: MediaItem;
  onClose: () => void;
  onDeleted: () => void;
  onStep: (direction: number) => void;
  previous: boolean;
  next: boolean;
}) {
  const insets = useSafeAreaInsets();

  const [renaming, setRenaming] = useState(false);
  const [filename, setFilename] = useState(item.filename ?? "");
  const [newName, setNewName] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setFilename(item.filename ?? "");
    setRenaming(false);
    void mediaLibrary()
      .then((lib) => new lib.Asset(item.id).getInfo())
      .then((info) => {
        if (active) setFilename(info.filename ?? item.filename ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [item.id, item.filename]);
  const [editing, setEditing] = useState(false);

  const [confirm, setConfirm] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const lock = useRef(false);

  const [favorite, setFavorite] = useState(false);

  useEffect(() => {
    let active = true;
    void getFavorites()
      .then((rows) => {
        if (active) setFavorite(rows.some((row) => row.id === item.id));
      })
      .catch((e) => {
        if (active) setError(messageFor(e));
      });
    return () => {
      active = false;
    };
  }, [item.id]);

  const currentItem: MediaItem = {
    ...item,
    filename: filename || item.filename,
  };
  const extension = /\.[^.]+$/.exec(filename)?.[0] ?? "";
  function openRename() {
    if (lock.current) return;
    setNewName(extension ? filename.slice(0, -extension.length) : filename);
    setRenameError(null);
    setRenaming(true);
  }
  async function rename() {
    if (lock.current) return;
    const base = newName.trim();
    if (
      !base ||
      base === "." ||
      base === ".." ||
      /[\\/:*?"<>|\u0000-\u001f]/.test(base)
    ) {
      setRenameError("Digite um nome sem barras ou caracteres especiais.");
      return;
    }
    const wanted = base + extension;
    if (wanted === filename) {
      setRenaming(false);
      return;
    }
    lock.current = true;
    setBusy(true);
    setRenameError(null);
    try {
      if (!GalleryActions?.rename)
        throw new Error("Instale o APK atualizado para renomear.");
      const actual = await GalleryActions.rename(item.id, wanted);
      if (actual === null) {
        setRenameError("Alteração cancelada no Android.");
        return;
      }
      setFilename(actual);
      setRenaming(false);
      if (favorite) {
        try {
          await setFavorites([{ ...currentItem, filename: actual }], true);
        } catch {
          setError(
            "Nome alterado. Não foi possível atualizar a cópia dos dados nos favoritos.",
          );
        }
      }
    } catch (e) {
      setRenameError(messageFor(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function toggleFavorite() {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      await setFavorites([currentItem], !favorite);
      setFavorite(!favorite);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const video = item.mediaType === "video";

  async function share() {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      if (!(await Sharing.isAvailableAsync()))
        throw new Error("Compartilhamento indisponível neste aparelho.");

      const uri = await shareUri(item.id);

      const copy = await makeShareFile(
        uri,
        filename || (video ? "video.mp4" : "foto.jpg"),
      );

      await Sharing.shareAsync(copy.uri, {
        dialogTitle: "Compartilhar pela Galeria",
      });
    } catch (e) {
      setError(messageFor(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);

    try {
      const accepted = await trashItems([item]);
      setConfirm(false);
      if (accepted) onDeleted();
    } catch (e) {
      setConfirm(false);
      setError(messageFor(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={() => {
        if (!busy) {
          if (renaming) setRenaming(false);
          else onClose();
        }
      }}
    >
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 10 },
        ]}
      >
        <View style={styles.top}>
          <Pressable
            style={{ flex: 1, paddingVertical: 12 }}
            onPress={openRename}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Renomear arquivo"
            accessibilityHint="Abre a edição do nome"
          >
            <Text style={styles.name} numberOfLines={2}>
              {filename || (video ? "Vídeo" : "Foto")}
            </Text>
            <Text
              style={{
                color: colors.accent,
                fontFamily: fonts.regular,
                fontSize: 10,
              }}
            >
              Toque para renomear
            </Text>
          </Pressable>


          <Pressable
            onPress={onClose}
            disabled={busy}
            style={styles.icon}
            accessibilityLabel="Fechar visualizador"
          >
            <Ionicons name="close" color={colors.text} size={29} />
          </Pressable>
        </View>

        {video ? (
          <Video key={item.id} uri={item.uri} />
        ) : (
          <Photo key={item.id} uri={item.uri} />
        )}

        <View style={styles.controls}>
          <Pressable
            style={styles.icon}
            onPress={() => onStep(-1)}
            disabled={!previous || busy}
            accessibilityLabel="Anterior"
          >
            <Ionicons
              name="chevron-back"
              color={previous ? colors.text : colors.border}
              size={29}
            />
          </Pressable>

          <Pressable
            style={styles.icon}
            disabled={busy}
            onPress={() => void toggleFavorite()}
            accessibilityLabel={
              favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"
            }
          >
            <Ionicons
              name={favorite ? "heart" : "heart-outline"}
              color={colors.accent}
              size={26}
            />
          </Pressable>

          {!video && (
            <Pressable
              style={styles.icon}
              onPress={() => setEditing(true)}
              disabled={busy}
              accessibilityLabel="Editar foto"
            >
              <Ionicons name="create-outline" color={colors.accent} size={25} />
            </Pressable>
          )}

          <Pressable
            style={styles.icon}
            onPress={() => void share()}
            disabled={busy}
            accessibilityLabel="Compartilhar"
          >
            <Ionicons
              name="share-social-outline"
              color={colors.accent}
              size={26}
            />
          </Pressable>

          <Pressable
            style={styles.icon}
            onPress={() => setConfirm(true)}
            disabled={busy}
            accessibilityLabel="Enviar à Lixeira"
          >
            <Ionicons name="trash-outline" color={colors.danger} size={25} />
          </Pressable>

          <Pressable
            style={styles.icon}
            onPress={() => onStep(1)}
            disabled={!next || busy}
            accessibilityLabel="Próximo"
          >
            <Ionicons
              name="chevron-forward"
              color={next ? colors.text : colors.border}
              size={29}
            />
          </Pressable>
        </View>

        {busy && (
          <ActivityIndicator
            color={colors.accent}
            style={{ marginBottom: 12 }}
          />
        )}

        {editing && (
          <PhotoEditor item={currentItem} onClose={() => setEditing(false)} />
        )}

        {renaming && (
          <KeyboardAvoidingView
            style={styles.overlay}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View style={styles.dialog}>
              <Text style={styles.title}>Renomear</Text>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                editable={!busy}
                autoFocus
                selectTextOnFocus
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel="Novo nome do arquivo, sem a extensão"
                maxLength={120}
                style={{
                  borderWidth: 1,
                  borderColor: colors.accent,
                  borderRadius: 12,
                  padding: 12,
                  color: colors.text,
                  fontFamily: fonts.regular,
                  fontSize: 16,
                }}
                onSubmitEditing={() => void rename()}
                returnKeyType="done"
              />
              <Text style={styles.note}>
                Extensão preservada: {extension || "sem extensão"}
              </Text>
              {renameError && (
                <Text style={[styles.note, { color: colors.danger }]}>
                  {renameError}
                </Text>
              )}
              <Action
                title={busy ? "Renomeando..." : "Salvar nome"}
                onPress={() => void rename()}
                disabled={busy}
              />
              <Action
                title="Cancelar"
                onPress={() => setRenaming(false)}
                disabled={busy}
              />
            </View>
          </KeyboardAvoidingView>
        )}
        {(confirm || error) && (
          <View style={styles.overlay}>
            <View style={styles.dialog}>
              <Text style={styles.title}>
                {confirm ? "Enviar à Lixeira?" : "Galeria"}
              </Text>

              <Text style={styles.note}>
                {confirm
                  ? "Este arquivo sairá dos álbuns e poderá ser restaurado pela Lixeira. Confirme também na janela do Android."
                  : error}
              </Text>

              {confirm && (
                <Action
                  title={busy ? "Excluindo..." : "Enviar à Lixeira"}
                  icon="trash-outline"
                  onPress={() => void remove()}
                  disabled={busy}
                />
              )}

              <Action
                title={confirm ? "Cancelar" : "OK"}
                onPress={() => {
                  setConfirm(false);
                  setError(null);
                }}
                disabled={busy}
              />
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.viewer },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 20,
    paddingRight: 8,
  },

  name: {
  fontFamily: fonts.medium,
  color: colors.text,
  fontSize: 14,
  lineHeight: 22,
  includeFontPadding: true,
},

  icon: {
    padding: 10,
    minWidth: 44,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },

  controls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "transparent",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    marginHorizontal: 12,
    marginBottom: 8,
    transform: [{ translateY: 10 }],
    height: 66,
    paddingHorizontal: 4,
  },


  note: {
    fontFamily: fonts.regular,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 23,
    textAlign: "center",
    padding: 14,
  },

  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(16,22,30,0.75)",
    justifyContent: "center",
    padding: 25,
  },

  dialog: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 22,
    gap: 12,
  },

  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.text,
    textAlign: "center",
  },
});
