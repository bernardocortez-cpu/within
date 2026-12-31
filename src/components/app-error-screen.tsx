import { Pressable, StyleSheet, Text, View } from 'react-native';

/** Plain, provider-free screen: it must still render when a provider itself is what failed. */
export function AppErrorScreen({ title, message, action, onAction }: { title: string; message: string; action: string; onAction: () => void }) {
  return (
    <View style={styles.root}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 14 },
  title: { color: '#101216', fontSize: 24, lineHeight: 30, fontWeight: '600', textAlign: 'center' },
  message: { color: '#5B616B', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: { marginTop: 10, minHeight: 50, paddingHorizontal: 28, borderRadius: 999, backgroundColor: '#101216', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
