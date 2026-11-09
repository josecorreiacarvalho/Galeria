import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { createVideoPlayer, type VideoThumbnail } from "expo-video";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { MediaItem } from "../lib/media";
import { colors } from "../lib/theme";
const thumbnails = new Map<string, VideoThumbnail | null>();
const pending = new Map<string, Promise<VideoThumbnail | null>>();
let queue: Promise<unknown> = Promise.resolve();
function thumbnail(uri: string) {
  if (thumbnails.has(uri)) return Promise.resolve(thumbnails.get(uri) ?? null);
  if (pending.has(uri)) return pending.get(uri)!;
  const work = queue.then(async () => {
    let player: ReturnType<typeof createVideoPlayer> | undefined;
    try {
      player = createVideoPlayer(null);
      await player.replaceAsync(uri);
      const [image] = await player.generateThumbnailsAsync(0, {
        maxWidth: 300,
        maxHeight: 300,
      });
      thumbnails.set(uri, image ?? null);
      if (thumbnails.size > 80)
        thumbnails.delete(thumbnails.keys().next().value!);
      return image ?? null;
    } catch {
      thumbnails.set(uri, null);
      return null;
    } finally {
      player?.release();
      pending.delete(uri);
    }
  });
  pending.set(uri, work);
  queue = work.catch(() => {});
  return work;
}
export const MediaThumb = memo(function MediaThumb({
  item,
}: {
  item: MediaItem;
}) {
  const video = item.mediaType === "video";
  const [frame, setFrame] = useState<VideoThumbnail | null>(null);
  useEffect(() => {
    let active = true;
    if (video)
      void thumbnail(item.uri).then((image) => {
        if (active) setFrame(image);
      });
    return () => {
      active = false;
    };
  }, [item.uri, video]);
  return (
    <View style={styles.box}>
      {video && !frame ? (
        <Ionicons name="videocam-outline" size={34} color={colors.accent} />
      ) : (
        <Image
          source={video ? frame : { uri: item.uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={item.id}
          transition={100}
        />
      )}
    </View>
  );
});
const styles = StyleSheet.create({
  box: {
    flex: 1,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
});
