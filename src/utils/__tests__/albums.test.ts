import {buildSidesList, shuffleArray, shuffleAvoidingConsecutiveAlbums} from "@/src/utils/albums";
import {Album} from "@/src/types/album";


describe("shuffleArray", () => {
  test("should return an empty array when given an empty array", () => {
    const result = shuffleArray([]);

    expect(result).toEqual([]);
  });

  test("should preserve all elements", () => {
    const original = [1, 2, 3, 4, 5];

    const shuffled = shuffleArray(original);

    expect(shuffled).toHaveLength(original.length);
    expect([...shuffled].sort()).toEqual([...original].sort());
  });

  test("should not modify the original array", () => {
    const original = [1, 2, 3, 4, 5];
    const originalCopy = [...original];

    const shuffled = shuffleArray(original);

    expect(original).toEqual(originalCopy);
    expect(shuffled).not.toBe(original);
  });

  test("should produce a predictable shuffle with mocked randomness", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);

    try {
      const result = shuffleArray([1, 2, 3]);

      expect(result).toEqual([2, 3, 1]);
    } finally {
      jest.restoreAllMocks();
    }
  });
});

describe("buildSIdesList", () => {
  const createAlbum = (
    id: string,
    sides: number
  ): Album => ({
    $id: id,
    title: "Test Album",
    artist: "Test Artist",
    url: "",
    sides,
    genres: ["rock"],
    trackList: [],
  });

  test("should create one entry for each record side", () => {
    const albums = [
      createAlbum("album-1", 2),
      createAlbum("album-2", 1),
    ];

    const result = buildSidesList(albums);

    expect(result).toHaveLength(3);
    expect(result.map((album) => album.sideLetter)).toEqual(["A", "B", "A"]);
  });

  test("should preserve the original album IDs", () => {
    const albums = [createAlbum("album-1", 2)];

    const result = buildSidesList(albums);

    expect(result[0].$id).toBe("album-1");
    expect(result[1].$id).toBe("album-1");
  });

  test("should not modify the original albums", () => {
    const albums = [createAlbum("album-1", 2)];

    buildSidesList(albums);

    expect(albums[0].sideLetter).toBeUndefined();
    expect(albums).toHaveLength(1);
  })

  describe("shuffleAvoidingConsecutiveAlbums", () => {
    test("separates sides of the same album", () => {
      const entries = [
        { albumId: "A", sideLetter: "A" },
        { albumId: "A", sideLetter: "B" },
        { albumId: "B", sideLetter: "A" },
        { albumId: "B", sideLetter: "B" },
        { albumId: "C", sideLetter: "A" },
        { albumId: "C", sideLetter: "B" },
      ];

      const result = shuffleAvoidingConsecutiveAlbums(entries);

      expect(result).toHaveLength(entries.length);

      expect(
        result.map(e => `${e.albumId}:${e.sideLetter}`).sort()
      ).toEqual(
        entries.map(e => `${e.albumId}:${e.sideLetter}`).sort()
      );

      for (let i = 1; i < result.length; i++) {
        expect(result[i].albumId)
          .not.toBe(result[i - 1].albumId);
      }
    });

    test("avoids repeating the previous album", () => {
      const entries = [
        { albumId: "A" },
        { albumId: "B" },
        { albumId: "C" },
      ];

      const result = shuffleAvoidingConsecutiveAlbums(entries, {
        previousAlbumId: "A",
      });

      expect(result[0].albumId).not.toBe("A");
    });

    test("disables history bias for small selections", () => {
      const entries = Array.from({ length: 6 }, (_, i) => ({
        albumId: `album-${i + 1}`,
      }));

      const randomSpy = jest.spyOn(Math, "random")
        .mockReturnValue(0.42);

      try {
        const normal = shuffleAvoidingConsecutiveAlbums(
          entries,
          { previousAlbumId: "album-1" }
        );

        const withHistory = shuffleAvoidingConsecutiveAlbums(
          entries,
          {
            previousAlbumId: "album-1",
            recentAlbumIds: [
              "album-1",
              "album-2",
              "album-3",
              "album-4",
              "album-5",
            ],
          }
        );

        // History should not influence a six-album shuffle.
        expect(withHistory).toEqual(normal);
        expect(withHistory[0].albumId).not.toBe("album-1");
      } finally {
        randomSpy.mockRestore();
      }
    });

    test("recent albums are discouraged but not forbidden", () => {
      const entries = Array.from({ length: 12 }, (_, i) => ({
        albumId: `album-${i + 1}`,
      }));

      const randomSpy = jest.spyOn(Math, "random")
        .mockReturnValue(0.05);

      try {
        const normal = shuffleAvoidingConsecutiveAlbums(
          entries
        );

        const biased = shuffleAvoidingConsecutiveAlbums(
          entries,
          { recentAlbumIds: ["album-2"] }
        );

        expect(normal[0].albumId).toBe("album-2");
        expect(biased[0].albumId).not.toBe("album-2");

        // With a sufficiently low random value,
        // the recent album can still be selected first.
        randomSpy.mockReturnValue(0);

        const stillPossible = shuffleAvoidingConsecutiveAlbums(
          entries,
          { recentAlbumIds: ["album-2"] }
        );

        expect(stillPossible[0].albumId).toBe("album-2");
      } finally {
        randomSpy.mockRestore();
      }
    });

    test("preserves entries when repetition is unavoidable", () => {
      const entries = [
        { albumId: "A", sideLetter: "A" },
        { albumId: "A", sideLetter: "B" },
        { albumId: "A", sideLetter: "C" },
        { albumId: "B", sideLetter: "A" },
      ];

      const result = shuffleAvoidingConsecutiveAlbums(entries);

      expect(result).toHaveLength(4);
      expect(result.filter(e => e.albumId === "A"))
        .toHaveLength(3);
    });

    test("handles empty input without mutation", () => {
      expect(shuffleAvoidingConsecutiveAlbums([]))
        .toEqual([]);

      const entries = [
        { albumId: "A" },
        { albumId: "B" },
      ];

      const original = [...entries];

      shuffleAvoidingConsecutiveAlbums(entries);

      expect(entries).toEqual(original);
    });
  });

  test("reduces the probability of recently viewed albums appearing first", () => {
    const entries = Array.from({ length: 20 }, (_, i) => ({
      albumId: `album-${i + 1}`,
    }));

    const recentAlbumIds = entries
      .slice(-5)
      .map((entry) => entry.albumId);

    const recentSet = new Set(recentAlbumIds);

    // Deterministic pseudo-random generator.
    // Each seed produces a repeatable sequence.
    const seededRandom = (seed: number) => {
      let state = seed;

      return () => {
        state += 0x6D2B79F5;

        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    const randomSpy = jest.spyOn(Math, "random");

    let normalRecentCount = 0;
    let weightedRecentCount = 0;

    const simulations = 2000;

    try {
      for (let seed = 1; seed <= simulations; seed++) {
        // Generate a normal shuffle.
        randomSpy.mockImplementation(seededRandom(seed));

        const normal = shuffleAvoidingConsecutiveAlbums(
          entries
        );

        // Reuse the same random sequence with history.
        randomSpy.mockImplementation(seededRandom(seed));

        const weighted = shuffleAvoidingConsecutiveAlbums(
          entries,
          {
            recentAlbumIds,
            recentHistorySize: 5,
          }
        );

        if (recentSet.has(normal[0].albumId)) {
          normalRecentCount++;
        }

        if (recentSet.has(weighted[0].albumId)) {
          weightedRecentCount++;
        }
      }
    } finally {
      randomSpy.mockRestore();
    }

    // Weighted shuffling must select recent albums less often.
    expect(weightedRecentCount).toBeLessThan(
      normalRecentCount * 0.7
    );

    // Recent albums must still be possible.
    expect(weightedRecentCount).toBeGreaterThan(0);

    // Normal shuffling should remain reasonably distributed.
    expect(normalRecentCount / simulations)
      .toBeGreaterThan(0.20);

    expect(normalRecentCount / simulations)
      .toBeLessThan(0.30);
  });

})