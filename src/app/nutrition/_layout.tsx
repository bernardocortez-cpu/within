import { Stack } from "expo-router";
import { useAppThemeContext } from "@/theme/app-theme";

export default function Layout() {
  const { theme: appTheme } = useAppThemeContext();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: appTheme.background },
      }}
    >
      <Stack.Screen name="settings" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
