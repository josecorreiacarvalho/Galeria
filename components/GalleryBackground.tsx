import type { ReactNode } from "react";
import { ImageBackground, StyleSheet, View } from "react-native";

export function GalleryBackground({
  children,
  albums = false,
}: {
  children: ReactNode;
  albums?: boolean;
}) {
  return (
    <ImageBackground
      source={
        albums
          ? require("../assets/images/galeria-albuns.png")
          : require("../assets/images/galeria-fotos.png")
      }
      resizeMode="cover"
      style={styles.background}
    >
      <View style={styles.scrim}>{children}</View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: "#343B46",
  },
  scrim: {
    flex: 1,
    backgroundColor: "rgba(26, 36, 51, 0.22)",
  },
});
