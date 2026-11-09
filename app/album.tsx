import { useLocalSearchParams } from 'expo-router';
import { MediaGrid } from '../components/MediaGrid';
export default function AlbumScreen() {
  const params = useLocalSearchParams<{ id?: string; title?: string }>();
  return <MediaGrid albumId={params.id} title={params.title ?? 'Álbum'} />;
}
