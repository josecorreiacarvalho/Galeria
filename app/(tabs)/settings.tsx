import {
  AppState,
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
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useLibrary } from "../../context/LibraryContext";
import { Action, common } from "../../components/Common";
import { colors, fonts } from "../../lib/theme";
import { useCallback, useState, useEffect } from "react";
import { useFocusEffect } from "expo-router";
import GalleryActions from "../../modules/gallery-actions";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();

  const { access, checking, error, authorize, chooseMore, check } =
    useLibrary();

  const [gerenciarMidia, setGerenciarMidia] = useState(false);
  const [erroMidia, setErroMidia] = useState("");

  const verificarGerenciamento = useCallback(async () => {
    try {
      const permitido = await GalleryActions?.podeGerenciarMidia();

      setGerenciarMidia(permitido === true);
    } catch {
      setGerenciarMidia(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void verificarGerenciamento();
    }, [verificarGerenciamento]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void verificarGerenciamento();
      }
    });

    return () => subscription.remove();
  }, [verificarGerenciamento]);

  async function autorizarGerenciamento() {
    try {
      setErroMidia("");

      if (!GalleryActions?.solicitarGerenciarMidia) {
        throw new Error();
      }

      await GalleryActions.solicitarGerenciarMidia();
    } catch {
      setErroMidia("Não foi possível abrir a autorização.");
    }
  }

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
        style={{
          flex: 1,
          backgroundColor: "rgba(26, 36, 51, 0.22)",
        }}
        edges={["top", "left", "right"]}
      >
        <View style={common.header}>
          <Text style={common.eyebrow}>GALERIA</Text>

          <Text style={common.title}>Ajustes</Text>

          <Text style={common.subtitle}>
            Um espaço simples, feito para você.
          </Text>
        </View>

        <ScrollView
          style={{
            flex: 1,
            marginBottom: insets.bottom + 80,
          }}
          contentContainerStyle={{
            paddingTop: 0,
            paddingBottom: 12,
          }}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.section}>BIBLIOTECA</Text>

          {/* FOTOS E VÍDEOS */}

          <View style={[styles.card, { padding: 12, gap: 4 }]}>
            <View style={styles.row}>
              <Ionicons
                name="images-outline"
                size={25}
                color={colors.accent}
              />

              <Text style={styles.label}>Fotos e vídeos</Text>
            </View>

            <Text style={styles.description}>{status}</Text>

            {error && (
              <Text style={styles.description}>{error}</Text>
            )}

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
              <Text style={styles.link}>
                Permissões no Android
              </Text>

              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.muted}
              />
            </Pressable>

            <Pressable
              style={styles.option}
              onPress={() => void check()}
              disabled={checking}
            >
              <Text style={styles.link}>
                Conferir acesso novamente
              </Text>

              <Ionicons
                name="refresh-outline"
                size={20}
                color={colors.muted}
              />
            </Pressable>
          </View>

          {/* GERENCIAMENTO DE MÍDIA */}

          <View
            style={[
              styles.card,
              {
                marginTop: 12,
                padding: 12,
                gap: 4,
              },
            ]}
          >
            <View style={styles.row}>
              <Ionicons
                name="shield-checkmark-outline"
                size={25}
                color={colors.accent}
              />

              <Text style={styles.label}>
                Gerenciamento de mídia
              </Text>
            </View>

            <Text
              style={[
                styles.description,
                gerenciarMidia && { color: "#86EFAC" },
              ]}
            >
              {gerenciarMidia
                ? "Gerenciamento autorizado"
                : "Gerenciamento não autorizado"}
            </Text>

            {!gerenciarMidia && (
              <>
                <Text style={styles.description}>
                  Permite gerenciar fotos e vídeos, evitando
                  confirmações duplicadas do Android quando
                  a autorização estiver disponível.
                </Text>

                <Action
                  title="Autorizar gerenciamento"
                  onPress={() => void autorizarGerenciamento()}
                />
              </>
            )}

            {!!erroMidia && (
              <Text style={styles.description}>
                {erroMidia}
              </Text>
            )}

            <Pressable
              style={styles.option}
              onPress={() => void verificarGerenciamento()}
            >
              <Text style={styles.link}>
                Conferir autorização
              </Text>

              <Ionicons
                name="refresh-outline"
                size={20}
                color={colors.muted}
              />
            </Pressable>
          </View>

          {/* GALERIA */}

          <View
            style={[
              styles.card,
              {
                marginTop: 10,
                padding: 12,
                gap: 4,
              },
            ]}
          >
            <View style={styles.row}>
              <Ionicons
                name="images"
                size={27}
                color={colors.accent}
              />

              <View>
                <Text style={styles.label}>Galeria</Text>

                <Text style={styles.description}>
                  Versão {Constants.expoConfig?.version ?? "1.7"}
                </Text>
              </View>
            </View>

            <Text style={styles.description}>
              Fotos, vídeos e álbuns do seu celular. Sem anúncios
              e com seus arquivos no aparelho.
            </Text>
          </View>

          {/* DESENVOLVIDO POR */}

          <View style={styles.profile}>
            <View style={styles.profileText}>
              <Text style={styles.role}>
                Desenvolvido por
              </Text>

              <Text style={styles.name}>
                José C Carvalho
              </Text>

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
    marginTop: 10,
    padding: 10,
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
    marginTop: 0,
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
    flexShrink: 1,
  },

  description: {
    fontFamily: fonts.regular,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 22,
  },

  option: {
    minHeight: 32,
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