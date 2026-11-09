import { Component, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Directory, File, Paths } from "expo-file-system";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Action, Dialog } from "./Common";
import { mediaLibrary, shareUri, type MediaItem } from "../lib/media";
import {
  cropFromDisplay,
  renderPhoto,
  type CropRect,
  type PhotoEdit,
} from "../lib/photoEditing";
import { colors, fonts } from "../lib/theme";
import { useLibrary } from "../context/LibraryContext";
type Preview = { uri: string; width: number; height: number };
type Rect = { x: number; y: number; width: number; height: number };
type Corner = "tl" | "tr" | "bl" | "br";
const CORNERS: Corner[] = ["tl", "tr", "bl", "br"];

function resizeCrop(
  start: Rect,
  corner: Corner,
  dx: number,
  dy: number,
  bounds: { width: number; height: number },
): Rect {
  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));
  const minWidth = Math.min(32, start.width, bounds.width);
  const minHeight = Math.min(32, start.height, bounds.height);
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;

  if (corner === "tl" || corner === "bl") {
    left = clamp(start.x + dx, 0, right - minWidth);
  } else {
    right = clamp(start.x + start.width + dx, left + minWidth, bounds.width);
  }
  if (corner === "tl" || corner === "tr") {
    top = clamp(start.y + dy, 0, bottom - minHeight);
  } else {
    bottom = clamp(start.y + start.height + dy, top + minHeight, bounds.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function cropCornerAt(r: Rect, x: number, y: number): Corner | null {
  const radius = Math.min(30, r.width * 0.4, r.height * 0.4);
  let nearest: Corner | null = null;
  let distance = Infinity;
  for (const corner of CORNERS) {
    const cx = corner === "tl" || corner === "bl" ? r.x : r.x + r.width;
    const cy = corner === "tl" || corner === "tr" ? r.y : r.y + r.height;
    const next = Math.hypot(x - cx, y - cy);
    if (next <= radius && next < distance) {
      nearest = corner;
      distance = next;
    }
  }
  return nearest;
}

class CropSurface extends Component<
  { image: Preview; onCrop: (crop: CropRect) => void; disabled?: boolean },
  { width: number; height: number; rect: Rect }
> {
  state = { width: 0, height: 0, rect: { x: 0, y: 0, width: 0, height: 0 } };
  private currentRect: Rect = this.state.rect;
  private drag: { corner: Corner; start: Rect } | null = null;

  private dimensions(width = this.state.width, height = this.state.height) {
    const scale = Math.min(
      width / this.props.image.width,
      height / this.props.image.height,
    );
    return {
      width: this.props.image.width * scale,
      height: this.props.image.height * scale,
    };
  }

  private publish = () => {
    const size = this.dimensions();
    if (size.width > 0 && size.height > 0 && this.currentRect.width > 0 && this.currentRect.height > 0) {
      this.props.onCrop(cropFromDisplay(this.currentRect, size, this.props.image));
    }
  };

  private cornerAt(x: number, y: number): Corner | null {
    return this.props.disabled ? null : cropCornerAt(this.currentRect, x, y);
  }

  private responder = PanResponder.create({
    onStartShouldSetPanResponder: (event) =>
      event.nativeEvent.touches.length === 1 &&
      this.cornerAt(event.nativeEvent.locationX, event.nativeEvent.locationY) !== null,
    onMoveShouldSetPanResponder: () => false,
    onPanResponderGrant: (event) => {
      const corner = this.cornerAt(event.nativeEvent.locationX, event.nativeEvent.locationY);
      this.drag = corner ? { corner, start: { ...this.currentRect } } : null;
    },
    onPanResponderMove: (event, gesture) => {
      if (!this.drag || this.props.disabled || event.nativeEvent.touches.length !== 1) return;
      this.currentRect = resizeCrop(
        this.drag.start, this.drag.corner, gesture.dx, gesture.dy, this.dimensions(),
      );
      this.setState({ rect: this.currentRect });
      this.publish();
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => { this.drag = null; this.publish(); },
    onPanResponderTerminate: () => { this.drag = null; this.publish(); },
  });

  render() {
    const d = this.dimensions();
    const r = this.state.rect;
    const right = r.x + r.width;
    const bottom = r.y + r.height;
    return (
      <View
        style={styles.preview}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          if (width <= 0 || height <= 0 ||
              (width === this.state.width && height === this.state.height)) return;
          const next = this.dimensions(width, height);
          const previous = this.dimensions();
          const old = this.currentRect;
          this.drag = null;
          this.currentRect = previous.width > 0 && previous.height > 0
            ? {
                x: old.x * next.width / previous.width,
                y: old.y * next.height / previous.height,
                width: old.width * next.width / previous.width,
                height: old.height * next.height / previous.height,
              }
            : { x: next.width * 0.1, y: next.height * 0.1,
                width: next.width * 0.8, height: next.height * 0.8 };
          this.setState({ width, height, rect: this.currentRect }, this.publish);
        }}
      >
        {d.width > 0 && d.height > 0 && (
          <View
            collapsable={false}
            style={{ width: d.width, height: d.height }}
            {...this.responder.panHandlers}
            accessibilityLabel="Área de recorte. Arraste um dos quatro cantos para ajustar."
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Image source={{ uri: this.props.image.uri }}
                style={StyleSheet.absoluteFill} contentFit="contain" />
              <View style={[styles.cropShade, { left: 0, top: 0, width: d.width, height: r.y }]} />
              <View style={[styles.cropShade, { left: 0, top: bottom, width: d.width, height: Math.max(0, d.height - bottom) }]} />
              <View style={[styles.cropShade, { left: 0, top: r.y, width: r.x, height: r.height }]} />
              <View style={[styles.cropShade, { left: right, top: r.y, width: Math.max(0, d.width - right), height: r.height }]} />
              <View style={{ position: "absolute", left: r.x, top: r.y,
                width: r.width, height: r.height, borderWidth: 1, borderColor: colors.accent }}>
                {[1, 2].map((n) => (
                  <View key={`v${n}`} style={{ position: "absolute", left: `${n * 100 / 3}%`, top: 0,
                    bottom: 0, width: 1, backgroundColor: "rgba(255,255,255,0.30)" }} />
                ))}
                {[1, 2].map((n) => (
                  <View key={`h${n}`} style={{ position: "absolute", top: `${n * 100 / 3}%`, left: 0,
                    right: 0, height: 1, backgroundColor: "rgba(255,255,255,0.30)" }} />
                ))}
              </View>
              {CORNERS.map((corner) => {
                const left = corner === "tl" || corner === "bl";
                const top = corner === "tl" || corner === "tr";
                return (
                  <View key={corner} style={{ position: "absolute", width: 22, height: 22,
                    left: left ? r.x - 2 : right - 20,
                    top: top ? r.y - 2 : bottom - 20,
                    borderColor: "#E5EDF5",
                    borderLeftWidth: left ? 4 : 0, borderRightWidth: left ? 0 : 4,
                    borderTopWidth: top ? 4 : 0, borderBottomWidth: top ? 0 : 4 }} />
                );
              })}
            </View>
          </View>
        )}
      </View>
    );
  }
}
export function PhotoEditor({
  item,
  onClose,
}: {
  item: MediaItem;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { changed } = useLibrary();
  const [preview, setPreview] = useState<Preview | null>(null),
    [history, setHistory] = useState<Preview[]>([]);
  const [busy, setBusy] = useState(true),
    [cropping, setCropping] = useState(false),
    [crop, setCrop] = useState<CropRect | null>(null);
  const [error, setError] = useState<string | null>(null),
    [saved, setSaved] = useState(false),
    [discard, setDiscard] = useState(false);
  const lock = useRef(false),
    files = useRef(new Set<string>());
  useEffect(() => {
    let active = true;
    const temporary = files.current;
    void shareUri(item.id)
      .then((uri) => renderPhoto(uri))
      .then((result) => {
        if (!active) {
          try {
            new File(result.uri).delete();
          } catch {}
          return;
        }
        temporary.add(result.uri);
        setPreview(result);
      })
      .catch((e) => {
        if (active)
          setError(
            /native module|ExpoImageManipulator/i.test(String(e))
              ? "O editor precisa da atualização do APK com expo-image-manipulator. As outras funções da Galeria continuam disponíveis."
              : String(e),
          );
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
      for (const uri of temporary) {
        try {
          new File(uri).delete();
        } catch {}
      }
    };
  }, [item.id]);
  function close() {
    if (!busy) {
      if (history.length && !saved) setDiscard(true);
      else onClose();
    }
  }
  async function apply(edit: PhotoEdit) {
    if (!preview || lock.current || saved) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await renderPhoto(preview.uri, edit);
      files.current.add(result.uri);
      setHistory((current) => [...current, preview]);
      setPreview(result);
      setCropping(false);
      setCrop(null);
    } catch (e) {
      setError(String(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function save() {
    if (!preview || !history.length || saved || lock.current) return;
    lock.current = true;
    setBusy(true);
    let copy: File | undefined;
    try {
      const directory = new Directory(Paths.cache, "galeria-editadas");
      directory.create({ idempotent: true });
      copy = new File(directory, `galeria-editada-${Date.now()}.png`);
      new File(preview.uri).copy(copy);
      const lib = await mediaLibrary();
      await lib.Asset.create(copy.uri);
      setSaved(true);
      changed();
    } catch (e) {
      setError(String(e));
    } finally {
      if (copy?.exists) {
        try {
          copy.delete();
        } catch {}
      }
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal visible animationType="fade" onRequestClose={close}>
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <View style={styles.top}>
          <Text style={styles.title}>Editar foto</Text>
          <Pressable
            style={styles.close}
            onPress={close}
            disabled={busy}
            accessibilityLabel="Fechar editor"
          >
            <Ionicons name="close" size={28} color={colors.text} />
          </Pressable>
        </View>
        <Text style={styles.note}>
          {saved
            ? "Cópia salva na Galeria. A original foi preservada."
            : cropping
              ? "Arraste os cantos para ajustar o corte."
              : "Cortar, girar e espelhar. A original será preservada."}
        </Text>
        {preview ? (
          cropping ? (
            <CropSurface key={preview.uri} image={preview} onCrop={setCrop} disabled={busy} />
          ) : (
            <Image
              source={{ uri: preview.uri }}
              style={{ flex: 1 }}
              contentFit="contain"
            />
          )
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {busy && (
          <ActivityIndicator color={colors.accent} style={{ padding: 10 }} />
        )}
        {saved ? (
          <Action
            title="Concluído"
            icon="checkmark-outline"
            onPress={onClose}
          />
        ) : cropping ? (
          <View style={styles.actions}>
            <Action
              title="Aplicar corte"
              icon="crop-outline"
              disabled={busy || !crop || crop.width < 2 || crop.height < 2}
              onPress={() => {
                if (crop) void apply({ type: "crop", rect: crop });
              }}
            />
            <Action
              title="Cancelar corte"
              disabled={busy}
              onPress={() => {
                setCropping(false);
                setCrop(null);
              }}
            />
          </View>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={styles.tools}
            >
              <Action
                title="Cortar"
                icon="crop-outline"
                disabled={busy || !preview}
                onPress={() => {
                  setCropping(true);
                  setCrop(null);
                }}
              />
              <Action
                title="Girar"
                icon="refresh-outline"
                disabled={busy || !preview}
                onPress={() => void apply({ type: "rotate" })}
              />
              <Action
                title="Espelhar"
                icon="swap-horizontal-outline"
                disabled={busy || !preview}
                onPress={() => void apply({ type: "flip" })}
              />
              <Action
                title="Desfazer"
                icon="arrow-undo-outline"
                disabled={busy || !history.length}
                onPress={() => {
                  const last = history[history.length - 1];
                  if (last) {
                    setPreview(last);
                    setHistory(history.slice(0, -1));
                  }
                }}
              />
            </ScrollView>
            <Action
              title={busy ? "Aguarde..." : "Salvar cópia"}
              icon="save-outline"
              disabled={busy || !history.length}
              onPress={() => void save()}
            />
          </>
        )}
        {error && (
          <Dialog
            title="Editor"
            message={error}
            onClose={() => setError(null)}
          />
        )}
        {discard && (
          <Dialog
            title="Descartar edição?"
            message="As alterações ainda não foram salvas. A foto original continuará intacta."
            confirmLabel="Descartar alterações"
            confirm={onClose}
            onClose={() => setDiscard(false)}
          />
        )}
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.viewer,
    paddingHorizontal: 16,
    gap: 10,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 22 },
  close: { padding: 10 },
  note: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 19,
  },
  cropShade: { position: "absolute", backgroundColor: "rgba(0,0,0,0.48)" },
  preview: { flex: 1, alignItems: "center", justifyContent: "center" },
  tools: { gap: 8, paddingVertical: 8 },
  actions: { gap: 8 },
});
