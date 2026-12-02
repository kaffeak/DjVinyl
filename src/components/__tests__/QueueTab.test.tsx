import React from "react";
import QueueTab from "../QueueTab";
import type { DeckCard } from "@/src/hooks/useAlbumDeck";
import { render, fireEvent } from "@testing-library/react-native";

// Mock native modules not needed for rendering tests
jest.mock("expo-image", () => ({
  Image: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

// Mock DraggableFlatList while preserving row rendering




jest.mock("react-native-draggable-flatlist", () => {
  const createElement = require("react")["createElement"];
  const Fragment = require("react").Fragment;
  const { View, Pressable } = require("react-native");

  return {
    __esModule: true,

    default: ({
                data,
                renderItem,
                ListEmptyComponent,
                onDragBegin,
                onDragEnd,
              }: any) =>
      createElement(
        View,
        { testID: "mock-draggable-list" },

        // Render upcoming album rows
        data.length > 0
          ? data.map((item: any, index: number) =>
            createElement(
              Fragment,
              { key: item.entryId },
              renderItem({
                item,
                index,
                getIndex: () => index,
                drag: () => onDragBegin?.(),
                isActive: false,
              })
            )
          )
          : ListEmptyComponent,

        // Test-only control to simulate completing a drag
        createElement(Pressable, {
          testID: "mock-finish-drag",
          onPress: () => {
            onDragEnd?.({
              data: [...data].reverse(),
            });
          },
        })
      ),

    ScaleDecorator: ({ children }: any) => children,
  };
});


const makeCard = (
  entryId: string,
  albumId: string,
  title: string,
  sideLetter?: string
): DeckCard => ({
  entryId,
  album: {
    $id: albumId,
    title,
    artist: `Artist of ${title}`,
    url: "",
    sides: 2,
    genres: ["rock"],
    trackList: [],
    sideLetter,
  },
});


describe("QueueTab", () => {
  test("renders current record and upcoming albums", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Second Album", "B"),
      makeCard("entry-3", "album-3", "Third Album"),
    ];

    const onRemoveEntry = jest.fn();
    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // Current record is shown
    expect(screen.getByText("Current record")).toBeTruthy();
    expect(screen.getByText("Current Album")).toBeTruthy();
    expect(screen.getByText("NOW")).toBeTruthy();

    // Two upcoming records are counted
    expect(screen.getByText("UP NEXT · 2")).toBeTruthy();

    // Upcoming records are rendered
    expect(screen.getByText("Second Album")).toBeTruthy();
    expect(screen.getByText("Third Album")).toBeTruthy();

    // Vinyl side information is visible
    expect(screen.getByText("Side B")).toBeTruthy();

    // Current record cannot be removed
    expect(
      screen.queryByLabelText(
        "Remove Current Album from queue"
      )
    ).toBeNull();

    // Upcoming records can be removed
    expect(
      screen.getByLabelText(
        "Remove Second Album from queue"
      )
    ).toBeTruthy();

    expect(
      screen.getByLabelText(
        "Remove Third Album from queue"
      )
    ).toBeTruthy();
  });

  test("displays an empty state when no albums are queued", async () => {
    const screen = await render(
      <QueueTab
        cards={[]}
        queueMode={true}
        onRemoveEntry={jest.fn()}
        onReorderUpcomingEntries={jest.fn()}
      />
    );

    expect(
      screen.getByText("No record currently in queue.")
    ).toBeTruthy();

    expect(screen.getByText("UP NEXT · 0")).toBeTruthy();

    expect(
      screen.getByText(
        "No more records queued. Add albums from your library."
      )
    ).toBeTruthy();
  });

  test("removes the correct upcoming album", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Second Album"),
      makeCard("entry-3", "album-3", "Third Album"),
    ];

    const onRemoveEntry = jest.fn();
    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // Press the trash button for the second album
    fireEvent.press(
      screen.getByLabelText(
        "Remove Second Album from queue"
      )
    );

    // Only the intended entry should be removed
    expect(onRemoveEntry).toHaveBeenCalledTimes(1);
    expect(onRemoveEntry).toHaveBeenCalledWith(
      "entry-2"
    );

    // Removing an album must not trigger reordering
    expect(onReorderUpcomingEntries)
      .not.toHaveBeenCalled();
  });

  test("distinguishes duplicate albums by entryId", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Duplicate Album"),
      makeCard("entry-3", "album-2", "Duplicate Album"),
      makeCard("entry-4", "album-3", "Another Album"),
    ];

    const onRemoveEntry = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={jest.fn()}
      />
    );

    // Both duplicates have the same accessibility label
    const removeButtons = screen.getAllByLabelText(
      "Remove Duplicate Album from queue"
    );

    expect(removeButtons).toHaveLength(2);

    // Remove only the second occurrence
    fireEvent.press(removeButtons[1]);

    expect(onRemoveEntry).toHaveBeenCalledTimes(1);

    // Verify that the correct entry ID was passed
    expect(onRemoveEntry).toHaveBeenCalledWith(
      "entry-3"
    );

    // It must not remove the first occurrence
    expect(onRemoveEntry).not.toHaveBeenCalledWith(
      "entry-2"
    );
  });

  test("reorders upcoming albums without affecting the current record", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Second Album"),
      makeCard("entry-3", "album-3", "Third Album"),
      makeCard("entry-4", "album-4", "Fourth Album"),
    ];

    const onRemoveEntry = jest.fn();
    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // The current album must not have a drag handle
    expect(
      screen.queryByLabelText("Reorder Current Album")
    ).toBeNull();

    // Upcoming albums have drag handles
    const dragHandle = screen.getByLabelText(
      "Reorder Second Album"
    );

    expect(dragHandle).toBeTruthy();

    // Simulate starting a drag
    await fireEvent(dragHandle, "longPress");

    // Starting a drag must not reorder anything yet
    expect(onReorderUpcomingEntries)
      .not.toHaveBeenCalled();

    // Complete the simulated drag
    await fireEvent.press(
      screen.getByTestId("mock-finish-drag")
    );

    // Upcoming album order should be reversed
    expect(onReorderUpcomingEntries)
      .toHaveBeenCalledTimes(1);

    expect(onReorderUpcomingEntries)
      .toHaveBeenCalledWith([
        "entry-4",
        "entry-3",
        "entry-2",
      ]);

    // The current album must never be included
    const submittedIds =
      onReorderUpcomingEntries.mock.calls[0][0];

    expect(submittedIds).not.toContain("entry-1");

    // Reordering must not trigger album removal
    expect(onRemoveEntry).not.toHaveBeenCalled();

    // The original array must remain unchanged
    expect(cards.map(card => card.entryId)).toEqual([
      "entry-1",
      "entry-2",
      "entry-3",
      "entry-4",
    ]);
  });

  test("preserves unique entry IDs when reordering duplicate albums", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Duplicate Album"),
      makeCard("entry-3", "album-3", "Other Album"),
      makeCard("entry-4", "album-2", "Duplicate Album"),
    ];

    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={jest.fn()}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // Both occurrences of the same album have drag handles
    expect(
      screen.getAllByLabelText("Reorder Duplicate Album")
    ).toHaveLength(2);

    // Simulate completing a reorder
    await fireEvent.press(
      screen.getByTestId("mock-finish-drag")
    );

    // Entry IDs must be preserved, not replaced by album IDs
    expect(onReorderUpcomingEntries)
      .toHaveBeenCalledWith([
        "entry-4",
        "entry-3",
        "entry-2",
      ]);

    const reorderedIds =
      onReorderUpcomingEntries.mock.calls[0][0];

    // No entries should disappear or be duplicated
    expect(new Set(reorderedIds).size).toBe(3);

    expect(reorderedIds).toContain("entry-2");
    expect(reorderedIds).toContain("entry-4");
  });

  test("handles a queue containing only the current record", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Only Album"),
    ];

    const onRemoveEntry = jest.fn();
    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // The current album should be displayed
    expect(screen.getByText("Only Album")).toBeTruthy();
    expect(screen.getByText("NOW")).toBeTruthy();

    // No upcoming albums
    expect(screen.getByText("UP NEXT · 0")).toBeTruthy();

    expect(
      screen.getByText(
        "No more records queued. Add albums from your library."
      )
    ).toBeTruthy();

    // Current album must not have remove or reorder controls
    expect(
      screen.queryByLabelText("Remove Only Album from queue")
    ).toBeNull();

    expect(
      screen.queryByLabelText("Reorder Only Album")
    ).toBeNull();

    // No callbacks should have been triggered
    expect(onRemoveEntry).not.toHaveBeenCalled();
    expect(onReorderUpcomingEntries).not.toHaveBeenCalled();
  });

  test("renders normal shuffle mode and updates its empty state", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Upcoming Album"),
    ];

    const onRemoveEntry = jest.fn();
    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={false}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // Normal shuffle mode is displayed
    expect(screen.getByText("Normal shuffle")).toBeTruthy();

    // Current and upcoming albums should be visible
    expect(screen.getByText("Current Album")).toBeTruthy();
    expect(screen.getByText("Upcoming Album")).toBeTruthy();
    expect(screen.getByText("UP NEXT · 1")).toBeTruthy();

    // Simulate advancing to the last record
    await screen.rerender(
      <QueueTab
        cards={[cards[0]]}
        queueMode={false}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // The upcoming list should now be empty
    expect(screen.getByText("UP NEXT · 0")).toBeTruthy();

    expect(
      screen.getByText("No upcoming records in this shuffle.")
    ).toBeTruthy();

    // The old upcoming album must disappear
    expect(screen.queryByText("Upcoming Album")).toBeNull();

    // The mode should remain unchanged
    expect(screen.getByText("Normal shuffle")).toBeTruthy();
  });

  test("renders updated album information after a reorder", async () => {
    const cards: DeckCard[] = [
      makeCard("entry-1", "album-1", "Current Album"),
      makeCard("entry-2", "album-2", "Second Album"),
      makeCard("entry-3", "album-3", "Third Album"),
      makeCard("entry-4", "album-4", "Fourth Album"),
    ];

    const onRemoveEntry = jest.fn();
    const onReorderUpcomingEntries = jest.fn();

    const screen = await render(
      <QueueTab
        cards={cards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // Simulate the reorder using our mock
    fireEvent.press(
      screen.getByTestId("mock-finish-drag")
    );

    expect(onReorderUpcomingEntries).toHaveBeenCalledWith([
      "entry-4",
      "entry-3",
      "entry-2",
    ]);

    // Simulate the parent updating both order and metadata
    const updatedCards: DeckCard[] = [
      cards[0],
      {
        ...cards[3],
        album: {
          ...cards[3].album,
          title: "Updated Fourth Album",
          artist: "Updated Artist",
        },
      },
      cards[2],
      cards[1],
    ];

    await screen.rerender(
      <QueueTab
        cards={updatedCards}
        queueMode={true}
        onRemoveEntry={onRemoveEntry}
        onReorderUpcomingEntries={onReorderUpcomingEntries}
      />
    );

    // Updated album information must be displayed
    expect(
      screen.getByText("Updated Fourth Album")
    ).toBeTruthy();

    expect(
      screen.getByText("Updated Artist")
    ).toBeTruthy();

    // The original title must no longer appear
    expect(
      screen.queryByText("Fourth Album")
    ).toBeNull();

    // Verify that the displayed upcoming order changed
    const removeButtons = screen.getAllByLabelText(
      /^Remove .* from queue$/
    );

    const labels = removeButtons.map(
      (button) => button.props.accessibilityLabel
    );

    expect(labels).toEqual([
      "Remove Updated Fourth Album from queue",
      "Remove Third Album from queue",
      "Remove Second Album from queue",
    ]);

    // Current record remains unchanged
    expect(
      screen.getByText("Current Album")
    ).toBeTruthy();

    expect(screen.getByText("NOW")).toBeTruthy();

    // Reordering shouldn't remove any entries
    expect(onRemoveEntry).not.toHaveBeenCalled();
  });

});

