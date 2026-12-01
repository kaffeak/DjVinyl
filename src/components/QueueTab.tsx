import {DeckCard} from "@/src/hooks/useAlbumDeck";
import {FlatList, Text, View} from "react-native";
import {Image} from "expo-image";
import {Ionicons} from "@expo/vector-icons";

type Props = {
  cards: DeckCard[];
  queueMode: boolean;
};

type QueueRowProps = {
  card: DeckCard;
  position: number;
  isCurrent?: boolean;
};

function QueueRow({ card, position, isCurrent=false }: QueueRowProps) {
  const { album } = card;

  return (
    <View className={`mb-2 flex-row items-center rounded-xl border p-3 ${isCurrent ? "border-violet-500 bg-violet-900/40" : "border-slate-700 bg-slate-800"}`}>
      <Text className="mr-3 w-6 text-center text-xs text-slate-400">{isCurrent ? "▶" : position}</Text>
      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-slate-900">
        {album.url ? (
          <Image
            source={{uri: album.url}}
            style={{ width: 48, height: 48 }}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={0}
          />
        ) : (
          <Ionicons
            name="disc-outline"
            size={24}
            color="#94A3B8"
          />
        )}
      </View>
      <View className="ml-3 flex-1">
        <Text
          numberOfLines={1}
          className="text-sm font-semibold text-slate-100"
        >
          {album.title}
        </Text>
        <Text
          numberOfLines={1}
          className="mt-1 text-xs text-slate-400"
        >
          {album.artist}
        </Text>
        {album.sideLetter && (
          <Text className="mt-1 text-xs text-violet-300">Side {album.sideLetter}</Text>
        )}
      </View>
      {isCurrent && (
        <Text className="ml-2 text-xs font-semibold text-violet-300">NOW</Text>
      )}
    </View>
  );
}

export default function QueueTab({ cards, queueMode,}: Props) {
  const currentCard = cards[0];
  const upcomingCards = cards.slice(1);

  return (
    <View style={{ flex: 1, minHeight: 0}}>
      <View className="px-5 pb-3 pt-4">
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="font-semibold text-slate-100">Current record</Text>
          <Text className="text-xs text-violet-300">{queueMode ? "Queue mode" : "Normal shuffle"}</Text>
        </View>
        {currentCard ? (
          <QueueRow
            card={currentCard}
            position={0}
            isCurrent
          />
        ) : (
          <View className="rounded-xl bg-slate-800 p-4">
            <Text className="text-sm text-slate-400">No record currently in queue.</Text>
          </View>
        )}
        <Text className="mt-3 text-xs font-semibold tracking-widest text-slate-400">UP NEXT · {upcomingCards.length}</Text>
      </View>
      <FlatList
        data={upcomingCards}
        keyExtractor={(item) => item.entryId}
        renderItem={({ item, index }) => (
          <QueueRow
            card={item}
            position={index + 1}
          />
        )}
        style={{ flex: 1 }}
        scrollEnabled={queueMode}
        showsVerticalScrollIndicator={queueMode}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 16,
          flexGrow: 1,
        }}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center px-4 py-8">
            <Ionicons
              name="list-outline"
              size={40}
              color="#64748B"
            />
            <Text className="mt-3 text-center text-sm text-slate-400">{queueMode ? "No more records queued. Add albums from your library." : "No upcoming records in this shuffle."}</Text>
          </View>
        }
      />
    </View>
  );
}