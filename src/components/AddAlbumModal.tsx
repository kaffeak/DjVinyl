import {NewAlbumData} from "@/src/types/album";
import {useRef, useState} from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import IconButton from "@/src/components/ui/IconButton";

type Props = {
  visible: boolean;
  onClose: () => void;
  onAdd: (album: NewAlbumData) => Promise<boolean>;
};

export default function AddAlbumModal({visible, onClose, onAdd}: Props) {
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [sidesInput, setSidesInput] = useState("");
  const [genresInput, setGenresInput] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleInputRef = useRef<TextInput>(null);
  const artistInputRef = useRef<TextInput>(null);
  const sidesInputRef = useRef<TextInput>(null);
  const generesInputRef = useRef<TextInput>(null);

  const resetForm = () => {
    setTitle("");
    setArtist("");
    setSidesInput("");
    setGenresInput("");
    setError(null);
  };

  const handleClose = () => {
    if (isSaving) return;

    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    if (isSaving) return;

    const cleanTitle = title.trim();
    const cleanArtist = artist.trim();
    const parsedSides = Number(sidesInput.trim());

    if (!cleanTitle || !cleanArtist || !Number.isInteger(parsedSides) || parsedSides < 1) {
      setError("Enter a title, artist and valid number of sides.");
      return;
    }

    const genreList = genresInput.split(",").map((genre) => genre.trim().toLowerCase()).filter((genre) => genre.length > 0);

    setIsSaving(true);
    setError(null);

    try {
      const success = await onAdd({
        title: cleanTitle,
        artist: cleanArtist,
        sides: parsedSides,
        genres: genreList,
      });

      if (success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        resetForm();
        onClose();
      } else {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

        setError("Could not add the album. Try again");
      }
    } catch (error) {
      console.error("Failed to add the album", error);

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setError("Something went wrong. Try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      onShow={() => titleInputRef.current?.focus()}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View className="flex-1 items-center justify-center bg-black/70 px-4">
          <View
            className="w-full max-w-3xl border border-slate-700 bg-slate-900 rounded-xl"
            style={{
              maxHeight: "90%",
              overflow: "hidden",
            }}
          >
            <View className="flex-row items-center justify-between border-b border-slate-700 px-5 py-4">
              <View className="flex-1 pr-3">
                <Text className="text-xl font-bold text-dj-text">Add new album</Text>
                <Text className="mt-1 text-xs text-dj-muted">Add a record to your collection</Text>
              </View>
              <IconButton
                name="close"
                shape="circle"
                accessibilityLabel="Close add album"
                onPress={handleClose}
              />
            </View>
            <ScrollView
              style={{
                flexGrow: 0,
                flexShrink: 1,
              }}
              contentContainerStyle={{
                paddingHorizontal: 20,
                paddingVertical: 20,
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View className="mb-4">
                <Text className="mb-2 text-xs font-semibold tracking-wider text-dj-muted">ALBUM TITLE</Text>
                <TextInput
                  ref={titleInputRef}
                  value={title}
                  onChangeText={setTitle}
                  editable={!isSaving}
                  placeholder="Enter album title"
                  placeholderTextColor="#64748B"
                  autoCapitalize="words"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => artistInputRef.current?.focus()}
                  autoFocus
                  className="rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
                />
              </View>
              <View className="mb-4">
                <Text className="mb-2 text-xs font-semibold tracking-wider text-dj-muted">ARTIST</Text>
                <TextInput
                  ref={artistInputRef}
                  value={artist}
                  onChangeText={setArtist}
                  editable={!isSaving}
                  placeholder="Enter artist name"
                  placeholderTextColor="#64748B"
                  autoCapitalize="words"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => sidesInputRef.current?.focus()}
                  className="rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
                />
              </View>
              <View className="mb-4">
                <Text className="mb-2 text-xs font-semibold tracking-wider text-dj-muted">NUMBER OF SIDES</Text>
                <TextInput
                  ref={sidesInputRef}
                  value={sidesInput}
                  onChangeText={setSidesInput}
                  editable={!isSaving}
                  placeholder="e.g. 2"
                  placeholderTextColor="#64748B"
                  keyboardType="number-pad"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => generesInputRef.current?.focus()}
                  className="rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
                />
                <Text className="mt-2 text-xs text-dj-muted">Enter the total number of playable sides.</Text>
              </View>
              <View className="mb-2">
                <Text className="mb-2 text-xs font-semibold tracking-wider text-dj-muted">GENRES</Text>
                <TextInput
                  ref={generesInputRef}
                  value={genresInput}
                  onChangeText={setGenresInput}
                  editable={!isSaving}
                  placeholder="Rock, Pop, Jazz..."
                  placeholderTextColor="#64748B"
                  autoCapitalize="none"
                  returnKeyType="done"
                  submitBehavior="blurAndSubmit"
                  onSubmitEditing={() => {
                    void handleSubmit();
                  }}
                  className="rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
                />
                <Text className="mt-2 text-xs text-dj-muted">Optional. Separate multiple genres with commas.</Text>
              </View>
              {error && (
                <View
                  accessibilityRole="alert"
                  className="mt-4 flex-row items-start rounded-xl border border-red-500/30 bg-red-500/10 p-3"
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={19}
                    color="#F87171"
                  />
                  <Text className="ml-2 flex-1 text-sm text-red-300">{error}</Text>
                </View>
              )}
            </ScrollView>
            <View className="flex-row gap-3 border-t border-slate-700 p-4">
              <Pressable
                accessibilityRole="button"
                disabled={isSaving}
                onPress={() => {
                  void Haptics.selectionAsync();
                  handleClose();
                }}
                className="flex-1 items-center justify-center rounded-xl bg-dj-surface-raised px-4 py-3"
                style={{
                  minHeight: 48,
                  opacity: isSaving ? 0.5 : 1,
                }}
              >
                <Text className="font-semibold text-dj-text">Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add album"
                accessibilityState={{
                  disabled: isSaving,
                  busy: isSaving,
                }}
                disabled={isSaving}
                onPress={() => {
                  void Haptics.selectionAsync();
                  void handleSubmit();
                }}
                className="flex-1 flex-row items-center justify-center rounded-xl bg-dj-accent px-4 py-3"
                style={{
                  minHeight: 48,
                  opacity: isSaving ? 0.7 : 1,
                }}
              >
                {isSaving ? (
                  <ActivityIndicator
                    size="small"
                    color="#FFFFFF"
                    style={{ marginRight: 8 }}
                  />
                ) : (
                  <Ionicons
                    name="add"
                    size={20}
                    color="#FFFFFF"
                    style={{ marginRight: 4 }}
                  />
                )}
                <Text className="font-semibold text-white">{isSaving ? "Adding..." : "Add album"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}