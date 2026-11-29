import {ComponentProps} from "react";
import {Ionicons} from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {Pressable} from "react-native";
import tokens from "@/src/theme/tokens.json"

const { colors } = tokens;

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  name: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  shape?: "square" | "circle";
};

export default function IconButton({ name, accessibilityLabel, onPress, shape = "square" }: Props) {
  const handlePress = () => {
    void Haptics.selectionAsync();
    onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      onPress={handlePress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: shape === "circle" ? 22 : 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.border : colors.surfaceRaised,
        borderWidth: 1,
        borderColor: colors.border,
        transform: [
          { scale: pressed ? 0.95 : 1},
        ],
      })}
    >
      <Ionicons
        name={name}
        size={23}
        color={colors.text}
      />
    </Pressable>
  );
}