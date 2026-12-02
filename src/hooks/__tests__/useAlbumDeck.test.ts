import {act, renderHook, waitFor} from "@testing-library/react-native"
import {Album} from "@/src/types/album";
import {useAlbumDeck} from "@/src/hooks/useAlbumDeck";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock" )
);

type LibraryAlbum = Album & { $id: string};

const albums: LibraryAlbum[] = [
  {
    $id: "album-1",
    title: "Album One",
    artist: "Artist One",
    url: "",
    sides: 2,
    genres: ["rock"],
    trackList: [],
  },
  {
    $id: "album-2",
    title: "Album Two",
    artist: "Artist Two",
    url: "",
    sides: 1,
    genres: ["jazz"],
    trackList: [],
  },
  {
    $id: "album-3",
    title: "Album Three",
    artist: "Artist Three",
    url: "",
    sides: 2,
    genres: ["rock"],
    trackList: [],
  },
];

const defaultProps = {
  albums,
  owner: "library-1",
  loadedLibraryId: "library-1",
};

describe("useAlbumDeck", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  })

  test("should initialize one card per album", async () => {
    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    expect(result.current.cards).toHaveLength(3);

    const albumIds = result.current.cards.map((card) => card.album.$id).sort();

    expect(albumIds).toEqual([
      "album-1",
      "album-2",
      "album-3",
    ]);
  });

  test("should remove the first card when advancing", async () => {
    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    const originalEntryIds = result.current.cards.map((card) => card.entryId);

    await act(async () => {
      result.current.nextCard();
    });

    const remainingEntryIds = result.current.cards.map((card) => card.entryId);

    expect(remainingEntryIds).toEqual(originalEntryIds.slice(1));

    expect(result.current.cards).toHaveLength(2);
  });

  test("should preserve deck order when album artwork changes", async () => {
    const {result, rerender} = await renderHook((props: typeof defaultProps) => useAlbumDeck(props),
      {
        initialProps: defaultProps,
      });

    const originalEntryIds = result.current.cards.map((card) => card.entryId);

    const updatedAlbums = albums.map((album) => album.$id === "album-2" ? { ...album, url: "https://example.com/new-cover.jpg",} : album);

    await rerender({
      ...defaultProps,
      albums: updatedAlbums,
    });

    const updatedEntryIds = result.current.cards.map((card) => card.entryId);

    expect(updatedEntryIds).toEqual(originalEntryIds);

    const updatedCard = result.current.cards.find((card) => card.album.$id === "album-2");

    expect(updatedCard?.album.url).toBe("https://example.com/new-cover.jpg");
  });

  test("should create one card for each record side", async () => {
    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    await act(async () => {
      result.current.setShuffleMode("sides");
    });

    expect(result.current.cards).toHaveLength(5);

    const sides = result.current.cards.map((card) => `${card.album.$id}:${card.album.sideLetter}`).sort();

    expect(sides).toEqual([
      "album-1:A",
      "album-1:B",
      "album-2:A",
      "album-3:A",
      "album-3:B",
    ]);
  });

  test("should only preserve records with the correct genre", async () => {
    const extendedAlbums: LibraryAlbum[] = [
      ...defaultProps.albums,
      {
        $id: "album-4",
        title: "Album Four",
        artist: "Artist Four",
        url: "",
        sides: 2,
        genres: ["pop", "jazz"],
        trackList: [],
      },
    ];

    const extendedProps = {
      ...defaultProps,
      albums: extendedAlbums,
    }
    const {result} = await renderHook((props: typeof extendedProps) => useAlbumDeck(props), {
      initialProps: extendedProps,
    });

    await act(async () => {
      result.current.toggleGenre("jazz");
    });

    expect(result.current.cards).toHaveLength(2);

    const remainingAlbumIds = result.current.cards.map((card) => card.album.$id).sort();

    expect(remainingAlbumIds).toEqual([
      "album-2",
      "album-4",
    ]);

    await act(async () => {
      result.current.toggleGenre("pop");
    });

    expect(result.current.cards).toHaveLength(2);

    const remainingAlbumIdsStepTwo = result.current.cards.map((card) => card.album.$id).sort();

    expect(remainingAlbumIdsStepTwo).toEqual([
      "album-2",
      "album-4",
    ]);

    await act(async () => {
      result.current.toggleGenre("jazz");
      result.current.toggleGenre("rock");
    });

    expect(result.current.cards).toHaveLength(3);

    const remainingAlbumIdsStepThree = result.current.cards.map((card) => card.album.$id).sort();

    expect(remainingAlbumIdsStepThree).toEqual([
      "album-1",
      "album-3",
      "album-4",
    ]);
  });

  test("should restore a saved queue in the correct order", async () => {
    const savedQueue = [
      {albumId: "album-3", sideLetter: "B"},
      {albumId: "album-1"},
      {albumId: "album-3", sideLetter: "A"},
      {albumId: "album-3", sideLetter: "B"},
      {albumId: "album-1", sideLetter: "B"},
      {albumId: "doesNotExist", sideLetter: "4"},
    ];

    jest.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(savedQueue));

    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(result.current.queueMode).toBe(true);

    expect(AsyncStorage.getItem).toHaveBeenCalledWith("lastQueuelibrary-1");

    const restoredCards = result.current.cards.map((card) => ({
      albumId: card.album.$id,
      sideLetter: card.album.sideLetter,
    }));

    expect(restoredCards).toEqual([
      { albumId: "album-3", sideLetter: "B"},
      { albumId: "album-1", sideLetter: undefined },
      { albumId: "album-3", sideLetter: "A"},
      { albumId: "album-3", sideLetter: "B"},
      { albumId: "album-1", sideLetter: "B"},
    ]);

    const entryIds = result.current.cards.map((card) => card.entryId);

    const uniqueEntryIds = new Set(entryIds);

    expect(uniqueEntryIds.size).toBe(entryIds.length);
  });

  test("should save only the remaining queue when exiting", async () => {
    const savedQueue = [
      { albumId: "album-1" },
      { albumId: "album-2" },
      { albumId: "album-3", sideLetter: "B" },
      { albumId: "album-2", sideLetter: "A"},
      { albumId: "album-3", sideLetter: "B"},
    ];

    jest.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(savedQueue));

    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(result.current.cards).toHaveLength(5);

    await act(async () => {
      result.current.nextCard();
    });

    expect(result.current.cards).toHaveLength(4);

    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    expect(result.current.queueMode).toBe(false);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      "lastQueuelibrary-1",
      JSON.stringify([
        { albumId: "album-2"},
        { albumId: "album-3", sideLetter: "B"},
        { albumId: "album-2", sideLetter: "A"},
        { albumId: "album-3", sideLetter: "B"},
      ])
    );
  });

  test("should clear all queued albums", async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(
      JSON.stringify([
        { albumId: "album-1"},
        { albumId: "album-2", sideLetter: "A"},
        { albumId: "album-1", sideLetter: "B"},
        { albumId: "album-2", sideLetter: "A"},
      ])
    );

    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(result.current.cards).toHaveLength(4);

    await act(async () => {
      await result.current.clearQueue();
    });

    expect(result.current.cards).toHaveLength(0);

    expect(result.current.queueMode).toBe(true);

    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      "lastQueuelibrary-1",
      "[]"
    );
  });

  test("should convert legacy queue to a modern one", async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(
      JSON.stringify([
        "album one|artist one",
        "album two|artist two",
        "album one|artist one",
      ])
    );

    const {result} = await renderHook(() => useAlbumDeck(defaultProps));

    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(result.current.cards).toHaveLength(3);

    const restoredCards = result.current.cards.map((card) => ({
      albumId: card.album.$id,
      sideLetter: card.album.sideLetter,
    }));

    expect(restoredCards).toEqual([
      { albumId: "album-1", sideLetter: undefined},
      { albumId: "album-2", sideLetter: undefined},
      { albumId: "album-1", sideLetter: undefined},
    ]);

    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      "lastQueuelibrary-1",
      JSON.stringify([
        { albumId: "album-1"},
        { albumId: "album-2"},
        { albumId: "album-1"},
      ])
    );
  });
  test("removes only the selected upcoming entry", async () => {
    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    const originalIds = result.current.cards.map(
      (card) => card.entryId
    );

    expect(originalIds).toHaveLength(3);

    // Attempting to remove the current album should do nothing.
    await act(async () => {
      result.current.removeEntry(originalIds[0]);
    });

    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual(originalIds);

    // Removing the second entry should remove only that entry.
    await act(async () => {
      result.current.removeEntry(originalIds[1]);
    });

    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual([originalIds[0], originalIds[2]]);
  });
  test("reorders upcoming entries without moving the current album", async () => {
    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    const originalIds = result.current.cards.map(
      (card) => card.entryId
    );

    expect(originalIds).toHaveLength(3);

    await act(async () => {
      result.current.reorderUpcomingEntries([
        originalIds[2],
        originalIds[1],
      ]);
    });

    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual([
      originalIds[0],
      originalIds[2],
      originalIds[1],
    ]);
  });

  test("rejects reorder requests with missing or duplicate entries", async () => {
    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    const originalIds = result.current.cards.map(
      (card) => card.entryId
    );

    await act(async () => {
      result.current.reorderUpcomingEntries([
        originalIds[1],
        originalIds[1],
      ]);
    });

    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual(originalIds);

    await act(async () => {
      result.current.reorderUpcomingEntries([
        originalIds[0],
        originalIds[2],
      ]);
    });

    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual(originalIds);
  });

  test("persists queue order after reordering and removing duplicates", async () => {
    // Simulate AsyncStorage with separate values per key.
    const storage = new Map<string, string>();

    jest.mocked(AsyncStorage.getItem)
      .mockImplementation(async (key) => {
        return storage.get(key) ?? null;
      });

    jest.mocked(AsyncStorage.setItem)
      .mockImplementation(async (key, value) => {
        storage.set(key, value);
      });

    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    // 2. Enter queue mode
    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(result.current.queueMode).toBe(true);
    expect(result.current.cards).toHaveLength(0);

    // 3. Add five entries, including duplicates
    await act(async () => {
      result.current.queueAlbum(albums[0]);
      result.current.queueAlbum(albums[1]);
      result.current.queueAlbum(albums[0]);
      result.current.queueAlbum(albums[2]);
      result.current.queueAlbum(albums[0]);
    });

    expect(
      result.current.cards.map(card => card.album.$id)
    ).toEqual([
      "album-1",
      "album-2",
      "album-1",
      "album-3",
      "album-1",
    ]);

    const originalIds = result.current.cards.map(
      card => card.entryId
    );

    // Every occurrence must have a unique ID
    expect(new Set(originalIds).size).toBe(5);

    // 4. Reverse the upcoming entries
    await act(async () => {
      result.current.reorderUpcomingEntries([
        originalIds[4],
        originalIds[3],
        originalIds[2],
        originalIds[1],
      ]);
    });

    expect(
      result.current.cards.map(card => card.entryId)
    ).toEqual([
      originalIds[0],
      originalIds[4],
      originalIds[3],
      originalIds[2],
      originalIds[1],
    ]);

    // 5. Remove one duplicate of album-1
    await act(async () => {
      result.current.removeEntry(originalIds[2]);
    });

    expect(
      result.current.cards.map(card => card.entryId)
    ).toEqual([
      originalIds[0],
      originalIds[4],
      originalIds[3],
      originalIds[1],
    ]);

    // 6. Exit queue mode and verify saved contents
    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    const expectedSavedQueue = [
      { albumId: "album-1" },
      { albumId: "album-1" },
      { albumId: "album-3" },
      { albumId: "album-2" },
    ];

    expect(result.current.queueMode).toBe(false);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      "lastQueuelibrary-1",
      JSON.stringify(expectedSavedQueue)
    );

    // 7. Re-enter queue mode
    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(result.current.queueMode).toBe(true);

    // The exact queue order must be restored
    expect(
      result.current.cards.map(card => card.album.$id)
    ).toEqual([
      "album-1",
      "album-1",
      "album-3",
      "album-2",
    ]);

    // Restored entries must also have unique IDs
    const restoredIds = result.current.cards.map(
      card => card.entryId
    );

    expect(new Set(restoredIds).size).toBe(4);
  });

  test("keeps saved queues isolated between libraries", async () => {
    // 1. Simulate AsyncStorage with multiple keys
    const storage = new Map<string, string>();

    jest.mocked(AsyncStorage.getItem).mockImplementation(
      async (key) => storage.get(key) ?? null
    );

    jest.mocked(AsyncStorage.setItem).mockImplementation(
      async (key, value) => {
        storage.set(key, value);
      }
    );

    // 2. Create albums belonging to the second library
    const libraryTwoAlbums: LibraryAlbum[] = [
      {
        ...albums[0],
        $id: "other-1",
        title: "Other Album One",
      },
      {
        ...albums[1],
        $id: "other-2",
        title: "Other Album Two",
      },
    ];

    const { result, rerender } = await renderHook(
      (props: typeof defaultProps) => useAlbumDeck(props),
      { initialProps: defaultProps }
    );

    // 3. Create and save a queue in library 1
    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    await act(async () => {
      result.current.queueAlbum(albums[0]);
      result.current.queueAlbum(albums[2]);
      result.current.queueAlbum(albums[0]);
    });

    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    const libraryOneQueue = [
      { albumId: "album-1" },
      { albumId: "album-3" },
      { albumId: "album-1" },
    ];

    expect(storage.get("lastQueuelibrary-1")).toBe(
      JSON.stringify(libraryOneQueue)
    );

    // 4. Switch to library 2, initially not loaded
    await rerender({
      ...defaultProps,
      owner: "library-2",
      loadedLibraryId: "library-1",
    });

    expect(result.current.cards).toHaveLength(0);

    // Finish loading library 2
    await rerender({
      albums: libraryTwoAlbums,
      owner: "library-2",
      loadedLibraryId: "library-2",
    });

    // 5. Enter queue mode in library 2
    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    // Library 1's queue must NOT appear here
    expect(result.current.cards).toHaveLength(0);

    // 6. Create and save library 2's own queue
    await act(async () => {
      result.current.queueAlbum(libraryTwoAlbums[0]);
      result.current.queueAlbum(libraryTwoAlbums[1]);
    });

    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    const libraryTwoQueue = [
      { albumId: "other-1" },
      { albumId: "other-2" },
    ];

    expect(storage.get("lastQueuelibrary-2")).toBe(
      JSON.stringify(libraryTwoQueue)
    );

    // Both queues must exist independently
    expect(storage.get("lastQueuelibrary-1")).toBe(
      JSON.stringify(libraryOneQueue)
    );

    // 7. Switch back to library 1
    await rerender({
      albums: libraryTwoAlbums,
      owner: "library-1",
      loadedLibraryId: "library-2",
    });

    await rerender(defaultProps);

    // 8. Restore library 1's saved queue
    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(
      result.current.cards.map((card) => card.album.$id)
    ).toEqual([
      "album-1",
      "album-3",
      "album-1",
    ]);

    expect(AsyncStorage.getItem).toHaveBeenLastCalledWith(
      "lastQueuelibrary-1"
    );

    // Library 2's saved queue must remain unchanged
    expect(storage.get("lastQueuelibrary-2")).toBe(
      JSON.stringify(libraryTwoQueue)
    );
  });

  test("preserves a saved queue when switching libraries during a pending restore", async () => {
    const libraryOneKey = "lastQueuelibrary-1";
    const libraryTwoKey = "lastQueuelibrary-2";

    const originalQueue = JSON.stringify([
      { albumId: "album-1" },
      { albumId: "album-3", sideLetter: "B" },
    ]);

    const secondQueue = JSON.stringify([
      { albumId: "other-1" },
    ]);

    // Simulated persistent storage
    const storage = new Map<string, string>([
      [libraryOneKey, originalQueue],
      [libraryTwoKey, secondQueue],
    ]);

    // Delay the first library's storage read
    let resolveFirstRead!: (value: string | null) => void;

    const delayedRead = new Promise<string | null>(
      (resolve) => {
        resolveFirstRead = resolve;
      }
    );

    jest.mocked(AsyncStorage.getItem).mockImplementation(
      (key) => {
        if (key === libraryOneKey) {
          return delayedRead;
        }

        return Promise.resolve(storage.get(key) ?? null);
      }
    );

    jest.mocked(AsyncStorage.setItem).mockImplementation(
      async (key, value) => {
        storage.set(key, value);
      }
    );

    const libraryTwoAlbums: LibraryAlbum[] = [
      {
        ...albums[0],
        $id: "other-1",
        title: "Other Album",
      },
    ];

    const { result, rerender } = await renderHook(
      (props: typeof defaultProps) => useAlbumDeck(props),
      { initialProps: defaultProps }
    );

    // 1. Begin restoring library 1, but don't resolve it

    // 1. Begin restoring library 1, but don't resolve it
    let pendingRestore!: Promise<void>;

    await act(async () => {
      pendingRestore = result.current.toggleQueueMode(false);
    });

// Verify restoration has started
    expect(AsyncStorage.getItem).toHaveBeenCalledWith(
      libraryOneKey
    );

    expect(result.current.queueMode).toBe(true);
    expect(result.current.cards).toHaveLength(0);


    // 2. Exit queue mode before restoration completes
    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    expect(result.current.queueMode).toBe(false);

    // 3. Switch to library 2
    await rerender({
      ...defaultProps,
      owner: "library-2",
      loadedLibraryId: "library-1",
    });

    await rerender({
      albums: libraryTwoAlbums,
      owner: "library-2",
      loadedLibraryId: "library-2",
    });

    // 4. Restore library 2's queue
    await act(async () => {
      await result.current.toggleQueueMode(false);
    });

    expect(
      result.current.cards.map(card => card.album.$id)
    ).toEqual(["other-1"]);

    // 5. The old storage read finally completes
    await act(async () => {
      resolveFirstRead(originalQueue);
      await pendingRestore;
    });

    // Its outdated result must not overwrite library 2
    expect(
      result.current.cards.map(card => card.album.$id)
    ).toEqual(["other-1"]);

    // Most importantly, library 1's saved queue must survive
    expect(storage.get(libraryOneKey)).toBe(originalQueue);

    // Library 2 must also remain unchanged
    expect(storage.get(libraryTwoKey)).toBe(secondQueue);
  });

  test("prevents queue modifications while restoring saved entries", async () => {
    const storageKey = "lastQueuelibrary-1";

    const savedQueue = JSON.stringify([
      { albumId: "album-1" },
      { albumId: "album-2" },
    ]);

    // Create a manually controlled AsyncStorage response
    let resolveRead!: (value: string | null) => void;

    const delayedRead = new Promise<string | null>(
      (resolve) => {
        resolveRead = resolve;
      }
    );

    jest.mocked(AsyncStorage.getItem).mockImplementation(
      async (key) => {
        if (key === storageKey) {
          return delayedRead;
        }
        return null;
      }
    );

    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    // 1. Begin restoring the queue
    let pendingRestore!: Promise<void>;

    await act(async () => {
      pendingRestore = result.current.toggleQueueMode(false);
    });

    expect(result.current.queueMode).toBe(true);
    expect(AsyncStorage.getItem).toHaveBeenCalledWith(storageKey);

    // The saved albums have not arrived yet
    expect(result.current.cards).toHaveLength(0);

    // 2. Try adding an album during restoration
    await act(async () => {
      result.current.queueAlbum(albums[2]);
    });

    // Modification should be rejected while loading
    expect(result.current.cards).toHaveLength(0);

    // 3. Complete the delayed restoration
    await act(async () => {
      resolveRead(savedQueue);
      await pendingRestore;
    });

    expect(
      result.current.cards.map((card) => card.album.$id)
    ).toEqual(["album-1", "album-2"]);

    // 4. Adding an album should now work normally
    await act(async () => {
      result.current.queueAlbum(albums[2]);
    });

    expect(
      result.current.cards.map((card) => card.album.$id)
    ).toEqual([
      "album-1",
      "album-2",
      "album-3",
    ]);

    // 5. Verify the complete queue can be saved
    await act(async () => {
      await result.current.toggleQueueMode(true);
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      storageKey,
      JSON.stringify([
        { albumId: "album-1" },
        { albumId: "album-2" },
        { albumId: "album-3" },
      ])
    );
  });

  test("avoids repeating the last album across shuffle cycles", async () => {
    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    const originalDeck = result.current.cards.map(
      (card) => card.album.$id
    );

    expect(originalDeck).toHaveLength(3);

    const lastAlbumId =
      originalDeck[originalDeck.length - 1];

    // Advance through the complete first shuffle.
    for (let i = 0; i < originalDeck.length; i++) {
      await act(async () => {
        result.current.nextCard();
      });
    }

    // A new shuffle should now have been generated.
    expect(result.current.cards).toHaveLength(3);

    const firstAlbumInNewDeck =
      result.current.cards[0].album.$id;

    // The new shuffle should not immediately repeat
    // the last album from the previous shuffle.
    expect(firstAlbumInNewDeck).not.toBe(lastAlbumId);
  });

  test("avoids consecutive sides of the same album", async () => {
    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    await act(async () => {
      result.current.setShuffleMode("sides");
    });

    const cards = result.current.cards;

    expect(cards).toHaveLength(5);

    // The original test albums have enough variety
    // to separate all sides without repetition.
    for (let i = 1; i < cards.length; i++) {
      expect(cards[i].album.$id)
        .not.toBe(cards[i - 1].album.$id);
    }

    // Every original side must still exist.
    expect(
      cards.map(
        (card) =>
          `${card.album.$id}:${card.album.sideLetter}`
      ).sort()
    ).toEqual([
      "album-1:A",
      "album-1:B",
      "album-2:A",
      "album-3:A",
      "album-3:B",
    ]);
  });

  test("recording viewed albums does not reshuffle the current deck", async () => {
    const storage = new Map<string, string>();

    jest.mocked(AsyncStorage.getItem).mockImplementation(
      async (key) => storage.get(key) ?? null
    );

    jest.mocked(AsyncStorage.setItem).mockImplementation(
      async (key, value) => {
        storage.set(key, value);
      }
    );

    const { result } = await renderHook(() =>
      useAlbumDeck(defaultProps)
    );

    // 1. Capture the original shuffle order
    const originalCards = result.current.cards;

    expect(originalCards).toHaveLength(3);

    const originalEntryIds = originalCards.map(
      (card) => card.entryId
    );

    const firstAlbumId = originalCards[0].album.$id;

    // 2. Wait until the first album is recorded in history
    await waitFor(() => {
      expect(
        JSON.parse(
          storage.get("recentAlbums:library-1") ?? "null"
        )
      ).toEqual([firstAlbumId]);
    });

    // Recording history must not change the deck
    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual(originalEntryIds);

    // 3. Advance to the second album
    await act(async () => {
      result.current.nextCard();
    });

    const secondAlbumId =
      result.current.cards[0].album.$id;

    // The remaining deck should preserve its original order
    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual(originalEntryIds.slice(1));

    // 4. Wait for the history to update again
    await waitFor(() => {
      expect(
        JSON.parse(
          storage.get("recentAlbums:library-1") ?? "null"
        )
      ).toEqual([
        firstAlbumId,
        secondAlbumId,
      ]);
    });

    // 5. Updating history must still not reshuffle
    expect(
      result.current.cards.map((card) => card.entryId)
    ).toEqual(originalEntryIds.slice(1));
  });

});

