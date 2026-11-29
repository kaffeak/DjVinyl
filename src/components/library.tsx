import {
  Modal,
  Pressable,
  Text,
  View,
  Dimensions,
  Alert,
  FlatList, TextInput
} from "react-native";
import * as Haptics from "expo-haptics";
import {LinearGradient} from "expo-linear-gradient";
import {useCallback, useEffect, useMemo, useState} from "react";
import AlbumInfoModal from "@/src/components/albumInfoModal";
import AlbumGridItem from "@/src/components/albumGridItem";
import {Ionicons} from "@expo/vector-icons";
import type {Album, AlbumDetails} from "@/src/types/album";
import type {
  AlbumEditResult,
  ArtworkPreview,
  ArtworkPreviewSearchResult,
  ArtworkRefreshResult
} from "@/src/hooks/useAlbumLibrary";
import IconButton from "@/src/components/ui/IconButton";
import tokens from "@/src/theme/tokens.json";

const { colors } = tokens;

type libraryProps = {
  albums: Album[],
  selectedGenres: string[];
  queueMode: boolean;
  onClose: () => void;
  visible: boolean;
  onUpdateAlbumGenres: (albumTitle: string, albumArtist: string, genres: string[]) => void;
  onRemoveAlbumL: (album: Album) => void;
  queueAlbum: (album: Album) => void;
  onRefreshArtwork: (albumId: string, force?: boolean) => Promise<ArtworkRefreshResult>;
  onPreviewArtwork: (albumId: string) => Promise<ArtworkPreviewSearchResult>;
  onApplyArtworkPreview: (preview: ArtworkPreview) => Promise<ArtworkRefreshResult>;
  onUpdateAlbumDetails: (albumId: string, details: AlbumDetails) => Promise<AlbumEditResult>;
}

export default function ShowLibrary({
  albums,
  selectedGenres,
  queueMode,
  onClose,
  visible,
  onUpdateAlbumGenres,
  onRemoveAlbumL,
  queueAlbum,
  onRefreshArtwork,
  onPreviewArtwork,
  onApplyArtworkPreview,
  onUpdateAlbumDetails,
}: libraryProps) {
  const [selected, setSelected] = useState<Album | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const itemSize = ((Dimensions.get("window").width) - 48) / 3;

  const albumsWithFilteredGenres = albums.filter(item => selectedGenres.length > 0 ? item.genres.some(genre => selectedGenres.includes(genre)) : true)

  const flattened: Album[] = Object.values(
    albumsWithFilteredGenres.reduce<Record<string, Album>>((acc, a) => (acc[a.title.toLowerCase()] ??= a, acc), {})
  );
  const sortedAlbums = flattened.sort((a,b) => {
    const artistCompare = a.artist.trim().localeCompare(b.artist.trim(), undefined, {
      sensitivity: "base",
    });
    if (artistCompare !== 0) return artistCompare;
    return a.title.trim().localeCompare(b.title.trim(), undefined, {
    sensitivity: "base",
    });
  });

  const filteredAlbums = useMemo(() => {
    return sortedAlbums.filter(item =>
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.artist.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [searchTerm, sortedAlbums]);

  useEffect(() => {
    if (!selected?.$id) return;
    const updated = albums.find((album) => album.$id === selected.$id);

    if (updated) {
      setSelected(updated);
    }
  }, [albums]);

  const confirmRemoveAlbum = (album: Album) => {
    if(!album) return;
    Alert.alert(
      "Remove album?",
        `"${album.title}" by ${album.artist} will be removed from your library.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            setSelected(null);
            onRemoveAlbumL(album);
          }
        }
      ],
      {cancelable: true}
      );
  }

  const handleSelect = useCallback((album: Album) => {
    setSelected(album);
  }, []);

  const isSearching = searchTerm.trim().length > 0;

  const emptyTitle = isSearching ? "No matching albums" : selectedGenres.length > 0 ? "No albums with these genres" : "Your library is empty";

  const emptyDescription = isSearching ? "Try searching for another album or title" : selectedGenres.length > 0 ? "Your selected genre filters exlude all albums. Change them in the settings." : "Add your first album from the main screen to get started."

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <LinearGradient
        colors={[colors.backgroundTop, colors.backgroundBottom]}
        start={[0, 0]}
        end={[0, 1]}
        style={{ flex: 1 }}
      >
        <View className="flex-1 mt-12">
          <View className="px-4 pb-1">
            <View className="mb-5 flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-dj-heading-lg font-bold text-dj-text">Your library</Text>
                <Text className="mt-1 text-dj-support text-dj-muted">Browse your vinyl collection</Text>
              </View>
              <IconButton
                name="close"
                shape="circle"
                accessibilityLabel="Close library"
                onPress={onClose}
              />
            </View>
            <View className="flex-row items-center rounded-2xl border border-slate-600 bg-slate-800 px-4 py-2">
              <Ionicons
                name="search-outline"
                size={21}
                color="#94A3B8"
              />
              <TextInput
                value={searchTerm}
                onChangeText={setSearchTerm}
                placeholder="Search albums or artists..."
                placeholderTextColor="#94A3B8"
                autoCorrect={false}
                returnKeyType="search"
                className="ml-3 flex-1 py-1 text-base text-white"
              />
              {searchTerm.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  hitSlop={10}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSearchTerm("");
                  }}
                >
                  <Ionicons
                    name="close-circle"
                    size={21}
                    color="#94A3B8"
                  />
                </Pressable>
              )}
            </View>
            <View className="mt-3 flex-row items-center justify-between px-1">
              <Text className="text-xs text-slate-400">
                {filteredAlbums.length}{" "}{filteredAlbums.length === 1 ? "album" : "albums"} shown
              </Text>
              {selectedGenres.length > 0 && (
                <View className="flex-row items-center">
                  <Ionicons
                    name="funnel-outline"
                    size={13}
                    color="#C4B5FD"
                  />
                  <Text className="ml-1 text-xs text-violet-300">Genre filters active</Text>
                </View>
              )}
            </View>
          </View>
          <View style={{flex: 1, position: "relative"}}>
            <FlatList
              data={filteredAlbums}
              keyExtractor={(item) => item.$id ?? `${item.artist.toLowerCase()}-${item.title.toLowerCase()}`}
              numColumns={3}
              contentContainerStyle={{
                paddingHorizontal: 12,
                paddingBottom: 45,
                paddingTop: 32,
                flexGrow: 1,
              }}
              columnWrapperStyle={{
                justifyContent: "flex-start",
              }}
              initialNumToRender={12}
              maxToRenderPerBatch={12}
              windowSize={7}
              removeClippedSubviews={true}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              renderItem={({item, index}) => (
                <AlbumGridItem
                  album={item}
                  itemSize={itemSize}
                  onSelect={handleSelect}
                  index={index}
                  numColumns={3}
                />
              )}
              ListEmptyComponent={
                <View className="flex-1 items-center justify-center px-6 py-16">
                  <Ionicons
                    name={isSearching ? "search-outline" : "albums-outline"}
                    size={52}
                    color="#647488"
                  />
                  <Text className="mt-5 text-center text-xl font-bold text-slate-100">{emptyTitle}</Text>
                  <Text className="mt-3 text-center text-sm leading-5 text-slate-400">{emptyDescription}</Text>
                  {isSearching && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setSearchTerm("");
                      }}
                      className="mt-6 rounded-full bg-violet-600 px-6 py-3"
                    >
                      <Text className="font-semibold text-white">Clear search</Text>
                    </Pressable>
                  )}
                </View>
              }
            />
            <LinearGradient
              pointerEvents="none"
              colors={["#1A2638", "rgba(26,38,56,0)",]}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 32,
              }}
            />
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(15, 23, 42, 0)",
                "#0F172A",
              ]}
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                height: 48,
              }}
            />
          </View>
          <AlbumInfoModal
            visible={!!selected}
            album={selected}
            queueMode={queueMode}
            onClose={() => setSelected(null)}
            onUpdateGenres={(newGenres) => {
              if(!selected) return;
              onUpdateAlbumGenres(selected.title, selected.artist, newGenres);
            }}
            onRemoveAlbum={(album) => {
              confirmRemoveAlbum(album);
            }}
            queueAlbum={queueAlbum}
            onRefreshArtwork={onRefreshArtwork}
            onPreviewArtwork={onPreviewArtwork}
            onApplyArtworkPreview={onApplyArtworkPreview}
            onUpdateAlbumDetails={onUpdateAlbumDetails}
          />
        </View>
      </LinearGradient>
    </Modal>
  );
}