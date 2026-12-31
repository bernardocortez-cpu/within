import { Image, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { Exercise } from "@/features/strength/model";
import { REPDB_IMAGES } from "@/features/strength/repdb-assets";
import { appTheme as theme, useAppTheme, useAppThemeStyles } from "@/theme/app-theme";
import { strings } from '@/i18n';

const s = strings({
  pt: { demo: (name: string) => `Demonstração de ${name}` },
  en: { demo: (name: string) => `Demonstration of ${name}` },
  es: { demo: (name: string) => `Demostración de ${name}` },
  fr: { demo: (name: string) => `Démonstration : ${name}` },
  de: { demo: (name: string) => `Vorführung: ${name}` },
  it: { demo: (name: string) => `Dimostrazione di ${name}` },
});

export function ExerciseThumbnail({
  exercise,
  size = 56,
}: {
  exercise: Pick<Exercise, "name" | "source">;
  size?: number;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const image = exercise.source?.provider === "repdb" ? REPDB_IMAGES[exercise.source.externalId] : undefined;

  return (
    <View
      accessible={false}
      style={[styles.frame, { width: size, height: size, borderRadius: size * 0.24 }]}
    >
      {image ? (
        <Image
          accessible
          accessibilityLabel={s.demo(exercise.name)}
          source={image}
          resizeMode="cover"
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <Ionicons name="barbell-outline" size={size * 0.38} color={theme.secondaryText} />
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.subtleSurface,
    alignItems: "center",
    justifyContent: "center",
  },
});
