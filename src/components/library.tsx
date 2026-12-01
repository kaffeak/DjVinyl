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
  onUpdateAlbumGenres: (albumId: string, genres: string[]) => void;
  onRemoveAlbumL: (album: Album) => void;
  queueAlbum: (album: Album) => void;
  onRefreshArtwork: (albumId: string, force?: boolean) => Promise<ArtworkRefreshResult>;
  onPreviewArtwork: (albumId: string) => Promise<ArtworkPreviewSearchResult>;
  onApplyArtworkPreview: (preview: ArtworkPreview) => Promise<ArtworkRefreshResult>;
  onUpdateAlbumDetails: (albumId: string, details: AlbumDetails) => Promise<AlbumEditResult>;
}

type SortField = "artist" | "title";
type SortDirection = "asc" | "desc";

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
  const [sortBy, setSortBy] = useState<SortField>("artist");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const itemSize = ((Dimensions.get("window").width) - 48) / 3;

  const sortedAlbums = useMemo(() => {
    const collator = new Intl.Collator("sv-SE", { sensitivity: "base", numeric: true });

    return [...albums].sort((a, b) => {
      const primary = collator.compare(a[sortBy].trim(), b[sortBy].trim());

      const secondary = sortBy === "artist" ? collator.compare(a.title.trim(), b.title.trim()) : collator.compare(a.artist.trim(), b.artist.trim());

      const result = primary || secondary || collator.compare(a.$id ?? "", b.$id ?? "");

      return sortDirection === "asc" ? result : -result;
    });
  }, [albums, sortBy, sortDirection]);

  const filteredAlbums = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase("sv-SE");

    return sortedAlbums.filter((album) => {
      const matchesGenre = selectedGenres.length === 0 || album.genres.some((genre) => selectedGenres.includes(genre));

      if (!matchesGenre) return false;
      if (!query) return true;

      return (album.title.toLocaleLowerCase("sv-SE").includes(query) || album.artist.toLocaleLowerCase("sv-SE").includes(query));
    });
  }, [sortedAlbums, selectedGenres, searchTerm]);

  useEffect(() => {
    if (!visible) setSortMenuVisible(false);
  }, [visible]);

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
          <View
            className="px-4 pb-1"
            style={{ zIndex: 10}}
          >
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
            <View className="flex-row items-center gap-4">
              <View className="min-w-0 flex-1 flex-row items-center rounded-2xl border border-slate-600 bg-slate-800 px-3 py-2">
                <Ionicons
                  name="search-outline"
                  size={20}
                  color="#94A3B8"
                />
                <TextInput
                  value={searchTerm}
                  onChangeText={setSearchTerm}
                  onFocus={() => setSortMenuVisible(false)}
                  placeholder="Search..."
                  placeholderTextColor="#94A3B8"
                  autoCorrect={false}
                  returnKeyType="search"
                  className="ml-3 flex-1 py-1 text-base text-white"
                />
                {searchTerm.length > 0 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    hitSlop={8}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setSearchTerm("");
                    }}
                  >
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color="#94A3B8"
                    />
                  </Pressable>
                )}
              </View>
              <View style={{ position: "relative"}}>
                <IconButton
                  name="filter-outline"
                  accessibilityLabel="Choose library sorting"
                  onPress={() => setSortMenuVisible((prev) => !prev)}
                />
                {sortMenuVisible && (
                  <View style={{
                      position: "absolute",
                      top: 52,
                      right: 0,
                      width: 190,
                      zIndex: 30,
                      elevation: 12,
                      padding: 8,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    }}
                  >
                    <Text className="mb-2 px-2 pt-1 text-xs font-semibold tracking-wider text-dj-muted">SORT BY</Text>
                    {(["artist", "title"] as const).map((field) => {
                      const selected = sortBy === field;

                      return (
                        <Pressable
                          key={field}
                          accessibilityRole="button"
                          accessibilityLabel={field === "artist" ? "Sort by artist" : "Sort by album title"}
                          accessibilityState={{ selected }}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setSortBy(field);
                            setSortMenuVisible(false);
                          }}
                          className={`flex-row items-center justify-between rounded-lg px-3 py-3 ${selected ? "bg-violet-700" : "bg-transparent"}`}
                        >
                          <Text className={`text-sm font-medium ${selected ? "text-white" : "text-slate-200"}`}>{field === "artist" ? "Artist" : "Album title" }</Text>
                          {selected && (
                            <Ionicons
                              name="checkmark"
                              size={18}
                              color="#FFFFFF"
                            />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
              <IconButton
                name={sortDirection === "asc" ? "arrow-up" : "arrow-down"}
                accessibilityLabel={sortDirection === "asc" ? "Sort ascending. Switch to descending" : "Sort descending. Switch to ascending"}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSortDirection((prev) => prev === "asc" ? "desc" : "asc");
                  setSortMenuVisible(false);
                }}
              />
            </View>
            <View className="mt-3 flex-row items-center justify-between px-1">
              <Text className="text-xs text-slate-400">
                {filteredAlbums.length}{" "}{filteredAlbums.length === 1 ? "album" : "albums"} shown
              </Text>
              <View className="flex-row gap-4">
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
                <Text className="text-xs text-slate-400">{sortBy === "artist" ? "Artist" : "Album title"}{" · "}{sortDirection === "asc" ? "Ascending" : "Descending"} </Text>
              </View>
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
            {sortMenuVisible && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close sorting menu"
                onPress={() => setSortMenuVisible(false)}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  right: 0,
                  zIndex: 2,
                }}
              />
            )}
          </View>
          <AlbumInfoModal
            visible={!!selected}
            album={selected}
            queueMode={queueMode}
            onClose={() => setSelected(null)}
            onUpdateGenres={(newGenres) => {
              if(!selected?.$id) return;
              onUpdateAlbumGenres(selected.$id, newGenres);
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