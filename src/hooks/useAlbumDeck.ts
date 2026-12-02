import {Album, DeckEntry, ShuffleMode} from "@/src/types/album";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {shuffleAvoidingConsecutiveAlbums} from "@/src/utils/albums";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRecentAlbumHistory, RECENT_ALBUM_LIMIT } from "@/src/hooks/useRecentAlbumHistory";

const LAST_QUEUE = "lastQueue";
const makeLegacyKey = (album: Album) => `${album.title.trim().toLowerCase()}|${album.artist.trim().toLowerCase()}`;

type AlbumSource = {
  albumId: string;
  sides: number;
  genres: string[];
};

type QueueEntry = {
  albumId: string;
  sideLetter?: string;
};

export type DeckCard = {
  entryId: string;
  album: Album;
};

type Props = {
  albums: (Album & { $id: string})[];
  owner: string;
  loadedLibraryId: string | null;
};

export function useAlbumDeck({
  albums,
  owner,
  loadedLibraryId,
}: Props) {
  const {recentAlbumIds, isHistoryLoaded, recordViewedAlbum,} = useRecentAlbumHistory(owner);

  const [entries, setEntries] = useState<DeckEntry[]>([]);
  const [queueMode, setQueueMode] = useState(false);
  const [shuffleMode, setShuffleMode] = useState<ShuffleMode>("albums");
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);

  const queueRestoreInProgress = useRef(false);
  const nextEntryNumber = useRef(0);
  const lastConfig = useRef<string | null>(null);
  const queueLoadVersion = useRef(0);
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const recentAlbumIdsRef = useRef(recentAlbumIds);

  useEffect(() => {
    recentAlbumIdsRef.current = recentAlbumIds;
  }, [recentAlbumIds]);

  useEffect(() => {
    lastDisplayedAlbumId.current = undefined;
  }, [owner]);

  const isLibraryReady = owner !== "" && loadedLibraryId === owner;

  const createEntry = useCallback(
    (source: QueueEntry): DeckEntry => ({
      entryId: `entry-${nextEntryNumber.current++}`,
      albumId: source.albumId,
      sideLetter: source.sideLetter,
    }),
    []
  );

  const deckStructureKey = JSON.stringify(
    albums.map((album) => ({
      albumId: album.$id,
      sides: album.sides,
      genres: album.genres,
    }))
  );

  const candidates = useMemo<QueueEntry[]>(() => {
    const sources = JSON.parse(deckStructureKey) as AlbumSource[];

    const filtered = sources.filter((album) =>
      selectedGenres.length === 0 || album.genres.some((genre) => selectedGenres.includes(genre))
    );

    if (shuffleMode === "albums") {
      return filtered.map((album) => ({
        albumId: album.albumId,
      }));
    }

    return filtered.flatMap((album) =>
      Array.from({length: album.sides}, (_, index) => ({
        albumId: album.albumId,
        sideLetter: String.fromCharCode(65 + index),
      }))
    );
  }, [deckStructureKey, selectedGenres, shuffleMode]);

  const createShuffledDeck = useCallback((): DeckEntry[] => {
    const shuffled = shuffleAvoidingConsecutiveAlbums(candidates, {
      previousAlbumId: lastDisplayedAlbumId.current,
      recentAlbumIds: recentAlbumIdsRef.current,
      recentHistorySize: RECENT_ALBUM_LIMIT,
    });

    return shuffled.map(createEntry);
  }, [candidates, createEntry]);

  const nextCard = useCallback(() => {
    if (queueRestoreInProgress.current) return;

    setEntries((prev) =>
      prev.length > 0 ? prev.slice(1) : prev
    );
  }, []);

  const removeEntry = useCallback((entryId: string) => {
    if (!isLibraryReady || queueRestoreInProgress.current) return;

    setEntries((prev) => {
      const index = prev.findIndex((entry) => entry.entryId === entryId);

      if (index <= 0) return prev;

      return [...prev.slice(0, index), ...prev.slice(index + 1),];
    });
  }, [isLibraryReady]);

  const reorderUpcomingEntries = useCallback((orderedEntryIds: string[]) => {
    if (!isLibraryReady || queueRestoreInProgress.current) return;

    setEntries((prev) => {
      if (prev.length < 3) return prev;

      const currentEntry = prev[0];
      const uppcommingEntries = prev.slice(1);

      if (orderedEntryIds.length !== uppcommingEntries.length) return prev;

      const entriesById = new Map(uppcommingEntries.map((entry) => [
        entry.entryId, entry
      ]));

      if (new Set(orderedEntryIds).size !== uppcommingEntries.length || orderedEntryIds.some((id) => !entriesById.has(id))) return prev;

      const unchanged = orderedEntryIds.every((id, index) => id === uppcommingEntries[index].entryId);

      if (unchanged) return prev;

      const reordered = orderedEntryIds.map((id) => entriesById.get(id)!);

      return [currentEntry, ...reordered];
    });
  }, [isLibraryReady]);

  const configKey = JSON.stringify({
    owner,
    deckStructureKey,
    selectedGenres,
    shuffleMode,
  });

  useEffect(() => {
    if (!isLibraryReady) {
      lastConfig.current = null;
      setEntries([]);
      return;
    }

    if (queueMode) {
      lastConfig.current = null;
      return;
    }

    if (!isHistoryLoaded) return;

    const configurationChanged = lastConfig.current !== configKey;
    const deckIsEmpty = entries.length === 0 && candidates.length > 0;

    if (configurationChanged || deckIsEmpty) {
      lastConfig.current = configKey;
      setEntries(createShuffledDeck());
    }
  }, [isLibraryReady, queueMode, configKey, entries.length, candidates.length, createShuffledDeck, isHistoryLoaded]);



  const lastDisplayedAlbumId = useRef<string | undefined>(undefined);

  const queueAlbum = useCallback(
    (album: Album) => {
      if (
        !queueMode ||
        !isLibraryReady ||
        queueRestoreInProgress.current ||
        !album.$id
      ) {
        return;
      }

      setEntries((prev) => [
        ...prev,
        createEntry({
          albumId: album.$id!,
          sideLetter: album.sideLetter,
        }),
      ]);
    },
    [queueMode, isLibraryReady, createEntry]
  );



  const toggleQueueMode = async (current: boolean) => {
    if (!isLibraryReady) return;

    const storageKey = LAST_QUEUE + owner;

    if (current) {
      const wasRestoring = queueRestoreInProgress.current;

      queueLoadVersion.current++;

      queueRestoreInProgress.current = false;
      setQueueMode(false);

      if (wasRestoring) return;

      const savedEntries: QueueEntry[] = entries.map(
        ({ albumId, sideLetter }) => ({
          albumId,
          sideLetter,
        })
      );

      setQueueMode(false);

      try {
        await AsyncStorage.setItem(
          storageKey,
          JSON.stringify(savedEntries)
        );
      } catch (error) {
        console.error("Failed to save queue:", error);
      }

      return;
    }

    const version = ++queueLoadVersion.current;

    queueRestoreInProgress.current = true;

    setQueueMode(true);
    setEntries([]);

    try {
      const saved = await AsyncStorage.getItem(storageKey);

      if (
        queueLoadVersion.current !== version ||
        currentOwner.current !== owner
      ) {
        return;
      }

      const parsed: unknown = saved
        ? JSON.parse(saved)
        : [];

      if (!Array.isArray(parsed)) {
        throw new Error("Invalid saved queue");
      }

      const availableAlbums = new Map(
        albums.map((album) => [album.$id, album])
      );

      const restoredEntries = parsed.flatMap(
        (item: unknown): DeckEntry[] => {
          if (typeof item === "string") {
            const album = albums.find(
              (a) => makeLegacyKey(a) === item
            );

            return album
              ? [createEntry({ albumId: album.$id })]
              : [];
          }

          if (
            typeof item !== "object" ||
            item === null ||
            !("albumId" in item) ||
            typeof item.albumId !== "string"
          ) {
            return [];
          }

          if (!availableAlbums.has(item.albumId)) {
            return [];
          }

          const sideLetter =
            "sideLetter" in item &&
            typeof item.sideLetter === "string"
              ? item.sideLetter
              : undefined;

          return [
            createEntry({
              albumId: item.albumId,
              sideLetter,
            }),
          ];
        }
      );

      setEntries(restoredEntries);
    } catch (error) {
      console.error("Failed to load queue:", error);

      if (queueLoadVersion.current === version) {
        setEntries([]);
      }
    } finally {
      if (queueLoadVersion.current === version) queueRestoreInProgress.current = false;
    }
  };

  const clearQueue = useCallback(() => {
    if (queueRestoreInProgress.current) return;

    setEntries([]);
  }, []);

  const cards = useMemo<DeckCard[]>(() => {
    const albumsById = new Map(albums.map((album) => [album.$id, album]));

    return entries.flatMap((entry) => {
      const album = albumsById.get(entry.albumId);

      if (!album) return [];

      return [{
        entryId: entry.entryId,
        album: {
          ...album,
          sideLetter: entry.sideLetter,
        },
      }];
    });
  }, [entries, albums]);

  useEffect(() => {
    if (!isLibraryReady || !isHistoryLoaded) return;

    const currentAlbumId = cards[0]?.album.$id;

    if (!currentAlbumId) return;

    if (lastDisplayedAlbumId.current === currentAlbumId) return;

    lastDisplayedAlbumId.current = currentAlbumId;

    recordViewedAlbum(currentAlbumId);
  }, [cards, isLibraryReady, isHistoryLoaded, recordViewedAlbum]);

  const toggleGenre = useCallback((genre: string) => {
    setSelectedGenres((prev) => prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]);
  }, []);

  return {
    cards,
    queueMode,
    shuffleMode,
    selectedGenres,

    setShuffleMode,
    toggleGenre,
    toggleQueueMode,
    queueAlbum,
    clearQueue,
    nextCard,
    removeEntry,
    reorderUpcomingEntries,
  };
}