import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLibrary } from "../context/LibraryContext";
import { colors, fonts } from "../lib/theme";
export function Action({
  title,
  icon,
  onPress,
  disabled = false,
}: {
  title: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      {icon && <Ionicons name={icon} size={20} color={colors.text} />}
      <Text style={styles.actionText}>{title}</Text>
    </Pressable>
  );
}
export function Dialog({
  title,
  message,
  onClose,
  confirm,
  busy,
  confirmLabel = "Excluir do aparelho",
}: {
  title: string;
  message: string;
  onClose: () => void;
  confirm?: () => void;
  busy?: boolean;
  confirmLabel?: string;
}) {
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{message}</Text>
          {confirm && (
            <Pressable
              style={[styles.action, { backgroundColor: "#8B555E" }]}
              onPress={confirm}
              disabled={busy}
            >
              <Text style={styles.actionText}>
                {busy ? "Aguarde..." : confirmLabel}
              </Text>
            </Pressable>
          )}
          <Action
            title={confirm ? "Cancelar" : "OK"}
            onPress={onClose}
            disabled={busy}
          />
        </View>
      </View>
    </Modal>
  );
}
export function PermissionGate() {
  const { checking, error, authorize } = useLibrary();
  return (
    <View style={styles.gate}>
      <View style={styles.gateIcon}>
        <Ionicons name="images-outline" color={colors.accent} size={42} />
      </View>
      <Text style={styles.title}>Suas memórias, por perto</Text>
      <Text style={styles.body}>
        {Platform.OS === "web"
          ? "Abra a Galeria no celular para ver suas fotos e vídeos."
          : (error ??
            "Permita o acesso às fotos e aos vídeos para organizar sua galeria.")}
      </Text>
      {checking ? (
        <ActivityIndicator color={colors.accent} />
      ) : (
        Platform.OS !== "web" && (
          <Action
            title="Permitir fotos e vídeos"
            icon="lock-open-outline"
            onPress={() => void authorize()}
          />
        )
      )}
    </View>
  );
}
export const common = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 18 },
  eyebrow: {
    fontFamily: fonts.medium,
    color: colors.accent,
    fontSize: 12,
    letterSpacing: 2,
    marginBottom: 4,
  },
  title: { fontFamily: fonts.bold, color: colors.text, fontSize: 28 },
  subtitle: {
    fontFamily: fonts.regular,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 4,
  },
  empty: { padding: 30, alignItems: "center", gap: 12 },
  emptyText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 23,
  },
});
const styles = StyleSheet.create({
  action: {
    backgroundColor: colors.button,
    paddingVertical: 12,
    paddingHorizontal: 17,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    minHeight: 46,
  },
  actionText: {
    fontFamily: fonts.medium,
    color: colors.text,
    fontSize: 14,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(16,22,30,0.65)",
    padding: 25,
    justifyContent: "center",
  },
  dialog: {
    padding: 24,
    borderRadius: 24,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 21,
    textAlign: "center",
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
    textAlign: "center",
  },
  gate: {
    flex: 1,
    padding: 28,
    justifyContent: "center",
    gap: 22,
  },
  gateIcon: {
    alignSelf: "center",
    padding: 22,
    backgroundColor: colors.card,
    borderRadius: 26,
  },
});
