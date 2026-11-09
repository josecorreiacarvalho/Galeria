import {
  ImageBackground,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import Constants from "expo-constants";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLibrary } from "../../context/LibraryContext";
import { Action, common } from "../../components/Common";
import { colors, fonts } from "../../lib/theme";
export default function SettingsScreen() {
  const { access, checking, error, authorize, chooseMore, check } =
    useLibrary();
  const status = access?.granted
    ? access.accessPrivileges === "limited"
      ? "Acesso aos itens selecionados"
      : "Fotos e vídeos autorizados"
    : "Acesso ainda não autorizado";
  return (
    <ImageBackground
      source={require("../../assets/images/galeria-ajustes.png")}
      resizeMode="cover"
      style={{ flex: 1 }}
    >
      <SafeAreaView
        style={{ flex: 1, backgroundColor: "rgba(26, 36, 51, 0.22)" }}
        edges={["top", "left", "right"]}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 16 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={common.header}>
            <Text style={common.eyebrow}>GALERIA</Text>
            <Text style={common.title}>Ajustes</Text>
            <Text style={common.subtitle}>
              Um espaço simples, feito para você.
            </Text>
          </View>
          <Text style={styles.section}>BIBLIOTECA</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Ionicons name="images-outline" size={25} color={colors.accent} />
              <Text style={styles.label}>Fotos e vídeos</Text>
            </View>
            <Text style={styles.description}>{status}</Text>
            {error && <Text style={styles.description}>{error}</Text>}
            {!access?.granted ? (
              <Action
                title="Autorizar acesso"
                onPress={() => void authorize()}
                disabled={checking}
              />
            ) : access.accessPrivileges === "limited" ? (
              <Action
                title="Escolher mais fotos e vídeos"
                onPress={() => void chooseMore()}
                disabled={checking}
              />
            ) : null}
            <Pressable
              style={styles.option}
              onPress={() => {
                void Linking.openSettings().catch(() => {});
              }}
            >
              <Text style={styles.link}>Permissões no Android</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
            <Pressable
              style={styles.option}
              onPress={() => void check()}
              disabled={checking}
            >
              <Text style={styles.link}>Conferir acesso novamente</Text>
              <Ionicons name="refresh-outline" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.section}>SOBRE</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Ionicons name="images" size={27} color={colors.accent} />
              <View>
                <Text style={styles.label}>Galeria</Text>
                <Text style={styles.description}>
                  Versão {Constants.expoConfig?.version ?? "1.0.0"}
                </Text>
              </View>
            </View>
            <Text style={styles.description}>
              Fotos, vídeos e álbuns do seu celular. Sem anúncios e com seus
              arquivos no aparelho.
            </Text>
          </View>
          <View style={styles.profile}>
            <View style={styles.profileText}>
              <Text style={styles.role}>Desenvolvido por</Text>
              <Text style={styles.name}>José C Carvalho</Text>
              <Image
                source={require("../../assets/images/rubrica-dark.png")}
                style={styles.signature}
                contentFit="contain"
              />
            </View>
            <Image
              source={require("../../assets/images/foto-jose.png")}
              style={styles.photo}
              contentFit="cover"
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}
const styles = StyleSheet.create({
  profile: {
    marginHorizontal: 18,
    marginTop: 37,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "rgba(57, 69, 86, 0.72)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#A8B7CB",
  },
  profileText: {
    flex: 1,
    minWidth: 0,
  },
  photo: {
    width: "34%",
    maxWidth: 112,
    aspectRatio: 0.76,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#CCD7E4",
  },
  role: {
    fontFamily: fonts.regular,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 20,
  },
  name: {
    fontFamily: fonts.bold,
    color: colors.text,
    fontSize: 16,
    lineHeight: 25,
    marginTop: 10,
  },
  signature: {
    width: "100%",
    maxWidth: 120,
    height: 64,
    marginTop: 10,
  },
  section: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 1.6,
    marginHorizontal: 23,
    marginTop: 12,
    marginBottom: 8,
  },
  card: {
    marginHorizontal: 18,
    backgroundColor: "rgba(57, 69, 86, 0.40)",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#CCD7E4",
    padding: 16,
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  label: {
    fontFamily: fonts.bold,
    color: colors.text,
    fontSize: 16,
  },
  description: {
    fontFamily: fonts.regular,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 22,
  },
  option: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  link: {
    fontFamily: fonts.medium,
    color: colors.accent,
    fontSize: 13,
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
});
