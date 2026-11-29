import * as Haptics from "expo-haptics";
import {Album, AlbumDetails} from "@/src/types/album";
import {AlbumEditResult} from "@/src/hooks/useAlbumLibrary";
import {useRef, useState} from "react";
import {Pressable, TextInput, View, StyleSheet, Text, ScrollView, ActivityIndicator} from "react-native";

type Props = {
  album: Album;
  saving: boolean;
  onCancel: () => void;
  onSave: (details: AlbumDetails) => Promise<AlbumEditResult>;
};

export default function EditAlbumDetailsPanel({ album, saving, onCancel, onSave, }: Props) {
  const [title, setTitle] = useState(album.title);
  const [artist, setArtist] = useState(album.artist);
  const [sidesInput, setSidesInput] = useState(String(album.sides));
  const [error, setError] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const artistRef = useRef<TextInput>(null);
  const sidesRef = useRef<TextInput>(null);

  const handleSubmit = async () => {
    if (saving || submittingRef.current) return;

    const details = {
      title: title.trim(),
      artist: artist.trim(),
      sides: Number(sidesInput.trim()),
    };

    if (!details.title || !details.artist || !Number.isSafeInteger(details.sides) || details.sides < 1) {
      setError("Enter a title, artist and valid number of sides.");
      return;
    }

    submittingRef.current = true;
    setError(null);

    try {
      const result = await onSave(details);

      if (result === "updated" || result === "unchanged") result;

      const messages: Record<string, string> = {
        busy: "Another operation is running for this album.",
        skipped: "The album or collection changed.",
        invalid: "Please check the entered information.",
        failed: "Could not save the changes. Try again.",
      };

      setError(messages[result] ?? "Something went wrong");
    } catch (error) {
      console.error("[ALBUM:EDIT:UI]", error);
      setError("Could not save the changes. Try again.");
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <View style={styles.scrim}>
      <Pressable
        style={StyleSheet.absoluteFillObject}
        disabled={saving}
        onPress={onCancel}
      />
      <View style={styles.dialog}>
        <View className="border-b border-slate-700 px-5 py-4">
          <Text className="text-xl font-bold text-dj-text">Edit album details</Text>
          <Text className="mt-1 text-xs text-dj-muted">Update your record information</Text>
        </View>
        <ScrollView
          style={{ flexGrow: 0, flexShrink: 1}}
          contentContainerStyle={{padding: 20}}
          keyboardShouldPersistTaps="handled"
        >
          <Text className="mb-2 text-xs font-semibold text-dj-muted">ALBUM TITLE</Text>
          <TextInput
            autoFocus
            value={title}
            onChangeText={setTitle}
            editable={!saving}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => artistRef.current?.focus()}
            className="mb-4 rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
          />
          <Text className="mb-2 text-xs font-semibold text-dj-muted">ARTIST</Text>
          <TextInput
            ref={artistRef}
            value={artist}
            onChangeText={setArtist}
            editable={!saving}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => sidesRef.current?.focus()}
            className="mb-4 rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
          />

          <Text className="mb-2 text-xs font-semibold text-dj-muted">NUMBER OF SIDES</Text>
          <TextInput
            ref={sidesRef}
            value={sidesInput}
            onChangeText={setSidesInput}
            editable={!saving}
            keyboardType="numeric"
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => void handleSubmit()}
            className="mb-4 rounded-xl border border-dj-border bg-dj-surface px-4 py-3 text-base text-dj-text"
          />

          {error && (
            <Text className="mt-3 text-sm text-red-400">{error}</Text>
          )}
        </ScrollView>
        <View className="flex-row gap-3 border-t border-slate-700 p-4">
          <Pressable
            disabled={saving}
            onPress={onCancel}
            className="flex-1 items-center rounded-xl bg-dj-surface-raised py-3"
            style={{ opacity: saving ? 0.5 : 1 }}
          >
            <Text className="font-semibold text-dj-text">Cancel</Text>
          </Pressable>
          <Pressable
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Save album details"
            onPress={() => {
              void Haptics.selectionAsync();
              void handleSubmit();
            }}
            className="flex-1 flex-row items-center justify-center rounded-xl bg-dj-accent py-3"
            style={{ opacity: saving ? 0.7 : 1 }}
          >
            {saving && (
              <ActivityIndicator
                size="small"
                color="#FFFFFF"
                style={{marginRight: 8}}
              />
            )}
            <Text className="font-semibold text-white">{saving ? "Saving..." : "Save changes"}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1100,
    elevation: 1100,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  dialog: {
    width: "100%",
    maxWidth: 430,
    maxHeight: "90%",
    backgroundColor: "#0F172A",
    borderColor: "#475569",
    borderWidth: 1,
    borderRadius: 24,
    overflow: "hidden",
  },
});