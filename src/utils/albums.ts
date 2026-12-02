import {Album} from "@/src/types/album";

type ShuffleOptions = {
  previousAlbumId?: string;
  recentAlbumIds?: readonly string[];
  recentHistorySize?: number;
};

export function shuffleArray<T>(array: readonly T[]): T[] {
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildSidesList(albums: readonly Album[]): Album[] {
  return albums.flatMap((album) =>
    Array.from({ length: album.sides }, (_, i) => ({
      ...album,
      side: i + 1,
      sideLetter: String.fromCharCode(65 + i),
    }))
  )
}

export function shuffleAvoidingConsecutiveAlbums<T extends { albumId: string }>(items: readonly T[], { previousAlbumId, recentAlbumIds, recentHistorySize = 5 }: ShuffleOptions = {}): T[] {
  const shuffled = shuffleArray(items);

  const groups = new Map<string, T[]>();

  for (const item of shuffled) {
    const group = groups.get(item.albumId) ?? [];
    group.push(item);
    groups.set(item.albumId, group);
  }

  const historySize = Math.max(0, Math.floor(recentHistorySize));

  const useHistoryBias = historySize > 0 && groups.size > historySize * 2;

  const recentAlbums = new Set(recentAlbumIds?.slice(-historySize));

  const result: T[] = [];
  let lastAlbumId = previousAlbumId;

  while (result.length < items.length){
    const available = [...groups.entries()].filter(([, group]) => group.length > 0);

    const different = available.filter(([albumId]) => albumId !== lastAlbumId);

    const eligible = different.length > 0 ? different : available;

    const largestGroup = Math.max(...eligible.map(([, group]) => group.length));

    const choices = eligible.filter(([, group]) => group.length === largestGroup);

    const applyBias = useHistoryBias && result.length < historySize;

    const weights = choices.map(([albumId]) => applyBias && recentAlbums.has(albumId) ? 0.35 : 1);

    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    let random = Math.random() * totalWeight;
    let selectedIndex = choices.length - 1;

    for (let i = 0; i < weights.length; i++){
      random -= weights[i];

      if (random < 0){
        selectedIndex = i;
        break;
      }
    }

    const [albumId, group] = choices[selectedIndex];

    result.push(group.pop()!);
    lastAlbumId = albumId;
  }

  return result;
}