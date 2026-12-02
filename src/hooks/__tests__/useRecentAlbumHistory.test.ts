
import {
  act,
  renderHook,
  waitFor,
} from "@testing-library/react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  useRecentAlbumHistory,
} from "@/src/hooks/useRecentAlbumHistory";

jest.mock(
  "@react-native-async-storage/async-storage",
  () =>
    require(
      "@react-native-async-storage/async-storage/jest/async-storage-mock"
    )
);

describe("useRecentAlbumHistory", () => {
  beforeEach(() => {
    jest.resetAllMocks();

    jest.mocked(AsyncStorage.getItem)
      .mockResolvedValue(null);

    jest.mocked(AsyncStorage.setItem)
      .mockResolvedValue(undefined);
  });


  test("tracks the last five distinct viewed albums", async () => {
    const { result } = await renderHook(() =>
      useRecentAlbumHistory("library-1")
    );

    await waitFor(() => {
      expect(result.current.isHistoryLoaded).toBe(true);
    });

    await act(async () => {
      ["A", "B", "C", "D", "E", "F", "C"].forEach(
        (albumId) => {
          result.current.recordViewedAlbum(albumId);
        }
      );
    });

    expect(result.current.recentAlbumIds).toEqual([
      "B",
      "D",
      "E",
      "F",
      "C",
    ]);

    await waitFor(() => {
      expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(
        "recentAlbums:library-1",
        JSON.stringify(["B", "D", "E", "F", "C"])
      );
    });
  });

  test("restores previously saved history", async () => {
    jest.mocked(AsyncStorage.getItem)
      .mockResolvedValue(
        JSON.stringify(["A", "B", "C", "D", "E"])
      );

    const { result } = await renderHook(() =>
      useRecentAlbumHistory("library-1")
    );

    await waitFor(() => {
      expect(result.current.isHistoryLoaded).toBe(true);
    });

    expect(result.current.recentAlbumIds).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
    ]);

    // Loading history should not immediately overwrite it.
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });

  test("keeps history separate between libraries", async () => {
    const storage = new Map<string, string>([
      [
        "recentAlbums:library-1",
        JSON.stringify(["A", "B"]),
      ],
      [
        "recentAlbums:library-2",
        JSON.stringify(["X", "Y"]),
      ],
    ]);

    jest.mocked(AsyncStorage.getItem)
      .mockImplementation(
        async (key) => storage.get(key) ?? null
      );

    jest.mocked(AsyncStorage.setItem)
      .mockImplementation(async (key, value) => {
        storage.set(key, value);
      });

    const { result, rerender } = await renderHook(
      ({ owner }: { owner: string }) =>
        useRecentAlbumHistory(owner),
      {
        initialProps: { owner: "library-1" },
      }
    );

    await waitFor(() => {
      expect(result.current.isHistoryLoaded).toBe(true);
    });

    expect(result.current.recentAlbumIds).toEqual([
      "A",
      "B",
    ]);

    // Switch to the second library.
    await rerender({ owner: "library-2" });

    await waitFor(() => {
      expect(result.current.isHistoryLoaded).toBe(true);
      expect(result.current.recentAlbumIds).toEqual([
        "X",
        "Y",
      ]);
    });

    // Record an album in library 2.
    await act(async () => {
      result.current.recordViewedAlbum("Z");
    });

    await waitFor(() => {
      expect(
        storage.get("recentAlbums:library-2")
      ).toBe(JSON.stringify(["X", "Y", "Z"]));
    });

    // Switch back to library 1.
    await rerender({ owner: "library-1" });

    await waitFor(() => {
      expect(result.current.isHistoryLoaded).toBe(true);
      expect(result.current.recentAlbumIds).toEqual([
        "A",
        "B",
      ]);
    });

    // Library 1 must remain untouched.
    expect(storage.get("recentAlbums:library-1"))
      .toBe(JSON.stringify(["A", "B"]));
  });

});
