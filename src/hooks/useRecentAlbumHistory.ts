import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const RECENT_ALBUM_LIMIT = 5;

const STORAGE_PREFIX = "recentAlbums:";

type HistoryState = {
  owner: string;
  albumIds: string[];
  loaded: boolean;
  dirty: boolean;
};

function rememberAlbum( history: readonly string[], albumId: string): string[] {
  return [
    ...history.filter((id) => id !== albumId),
    albumId,
  ].slice(-RECENT_ALBUM_LIMIT);
}

export function useRecentAlbumHistory(owner: string) {
  const [history, setHistory] = useState<HistoryState>({
    owner: "",
    albumIds: [],
    loaded: false,
    dirty: false,
  });

  const pendingWrite = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;

    setHistory({
      owner,
      albumIds: [],
      loaded: false,
      dirty: false,
    });

    if (!owner) return;

    const loadHistory = async () => {
      let albumIds: string[] = [];

      try {
        const saved = await AsyncStorage.getItem(STORAGE_PREFIX + owner);

        if (saved) {
          const parsed: unknown = JSON.parse(saved);

          if (Array.isArray(parsed)) {
            for (const id of parsed) {
              if (typeof id === "string" && id.length > 0) {
                albumIds = rememberAlbum(albumIds, id);
              }
            }
          }
        }
      } catch (error) {
        console.error(
          "Failed to load recent album history:",
          error
        );
      }

      if (cancelled) return;

      setHistory({
        owner,
        albumIds,
        loaded: true,
        dirty: false,
      });
    };

    void loadHistory();

    return () => {
      cancelled = true;
    };
  }, [owner]);

  const recordViewedAlbum = useCallback((albumId: string) => {
    if (!albumId) return;

    setHistory((prev) => {
      if (prev.owner !== owner || !prev.loaded) return prev;

      if (prev.albumIds[prev.albumIds.length - 1] === albumId) return prev;

      return {
        ...prev,
        albumIds: rememberAlbum(prev.albumIds, albumId),
        dirty: true,
      };
    });
  }, [owner]);

  useEffect(() => {
    if (!history.loaded || !history.dirty || history.owner !== owner) return;

    const storageKey = STORAGE_PREFIX + owner;
    const sterialized = JSON.stringify(history.albumIds);

    pendingWrite.current = pendingWrite.current.catch(() => undefined).then(() => AsyncStorage.setItem(storageKey, sterialized)).catch((error) => {
      console.error(
        "Failed to save recent album history:",
        error
      );
    });
  }, [history, owner]);

  const isLoaded = !!owner && history.owner === owner && history.loaded;

  return {
    recentAlbumIds: isLoaded ? history.albumIds : [],
    isHistoryLoaded: isLoaded,
    recordViewedAlbum,
  };
}