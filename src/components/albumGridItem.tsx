import {Album} from "@/src/types/album";
import {memo, useCallback} from "react";
import * as Haptics from "expo-haptics";
import {Text, TouchableOpacity, View} from "react-native";
import AlbumCover from "@/src/components/albumCover";

type Props = {
  album: Album;
  itemSize: number;
  onSelect: (album: Album) => void;
  index: number;
  numColumns: number;
};

function AlbumGridItem({
  album,
  itemSize,
  onSelect,
  index,
  numColumns,
}: Props) {
  const isLastColumn = (index + 1) % numColumns === 0;

  const handlePress = useCallback(() => {
    void Haptics.selectionAsync();
    onSelect(album);
  }, [album, onSelect]);

  return (
    <View
      style={{
        width: itemSize,
        marginBottom: 12,
        marginRight: isLastColumn ? 0 : 12,
      }}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={`View ${album.title} by ${album.artist}`}
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.05)",
          borderRadius: 14,
          padding: 4,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.08)",
        }}
      >
        <AlbumCover uri={album.url}/>
        <View className="px-1 pt-2 pb-1">
          <Text numberOfLines={1} className="text-white text-xs font-semibold">{album.title}</Text>
          <Text numberOfLines={1} className="text-slate-400 text-xs mt-1">{album.artist}</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}

export default memo(AlbumGridItem);