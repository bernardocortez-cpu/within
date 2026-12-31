import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton } from "@/theme/app-theme";

import type { Meal } from "@/features/nutrition/model";
import { HANDWRITTEN } from "@/components/scribble-scroll";
import { strings } from '@/i18n';

const s = strings({
  pt: {
    close: "Fechar opções para adicionar alimentos",
    search: "Pesquisar alimentos",
    barcode: "Ler código de barras",
    aiScanLabel: "Escanear alimento com IA, em breve",
    aiScan: "Escanear alimento com IA",
    soon: "Em breve!",
  },
  en: {
    close: "Close add food options",
    search: "Search foods",
    barcode: "Scan barcode",
    aiScanLabel: "Scan food with AI, coming soon",
    aiScan: "Scan food with AI",
    soon: "Soon!",
  },
  es: {
    close: "Cerrar opciones para añadir alimentos",
    search: "Buscar alimentos",
    barcode: "Leer código de barras",
    aiScanLabel: "Escanear alimento con IA, próximamente",
    aiScan: "Escanear alimento con IA",
    soon: "¡Pronto!",
  },
  fr: {
    close: "Fermer les options d'ajout d'aliments",
    search: "Rechercher des aliments",
    barcode: "Scanner un code-barres",
    aiScanLabel: "Scanner un aliment avec l'IA, bientôt disponible",
    aiScan: "Scanner un aliment avec l'IA",
    soon: "Bientôt !",
  },
  de: {
    close: "Optionen zum Hinzufügen schließen",
    search: "Lebensmittel suchen",
    barcode: "Barcode scannen",
    aiScanLabel: "Lebensmittel mit KI scannen, demnächst",
    aiScan: "Essen mit KI scannen",
    soon: "Bald!",
  },
  it: {
    close: "Chiudi le opzioni per aggiungere alimenti",
    search: "Cerca alimenti",
    barcode: "Scansiona codice a barre",
    aiScanLabel: "Scansiona alimento con l'IA, in arrivo",
    aiScan: "Scansiona cibo con l'IA",
    soon: "In arrivo!",
  },
});

export function NutritionQuickAdd({
  visible,
  date,
  meal,
  onClose,
}: {
  visible: boolean;
  date: string;
  meal: Meal;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  function closeThen(action: () => void) {
    onClose();
    setTimeout(action, 350);
  }

  function openSearch() {
    closeThen(() => router.push({ pathname: "/nutrition/search", params: { date, meal } }));
  }

  function openBarcode() {
    closeThen(() => router.push({ pathname: "/nutrition/barcode", params: { date, meal } }));
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.close}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.sheet}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.search}
            onPress={openSearch}
            style={({ pressed }) => [styles.search, pressed && styles.pressed]}
          >
            <Ionicons name="search-outline" size={23} color={theme.text} />
            <Text numberOfLines={1} style={styles.searchLabel}>
              {s.search}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.barcode}
            onPress={openBarcode}
            style={({ pressed }) => [styles.search, pressed && styles.pressed]}
          >
            <Ionicons name="barcode-outline" size={23} color={theme.text} />
            <Text numberOfLines={1} style={styles.searchLabel}>{s.barcode}</Text>
          </Pressable>

          {/* Not pressable until it exists. */}
          <View accessible accessibilityLabel={s.aiScanLabel} accessibilityState={{ disabled: true }} style={styles.search}>
            <Ionicons name="scan-outline" size={23} color={theme.text} style={styles.soon} />
            <Text numberOfLines={1} style={[styles.searchLabel, styles.soon]}>{s.aiScan}</Text>
            <Text style={styles.soonTag}>{s.soon}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(16, 18, 22, 0.28)",
  },
  sheet: {
    width: "100%",
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 34,
    gap: 10,
    borderTopLeftRadius: 38,
    borderTopRightRadius: 38,
    backgroundColor: theme.surface,
  },
  search: {
    minHeight: 62,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 999,
    ...softButton,
    backgroundColor: theme.subtleSurface,
    borderWidth: 0,
    shadowOpacity: 0,
  },
  searchLabel: {
    flex: 1,
    color: theme.text,
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  pressed: { opacity: 0.7 },
  soon: { opacity: 0.55 },
  // A light handwritten face for this tag only. It is a system font, so nothing new is bundled.
  soonTag: { color: theme.text, fontFamily: HANDWRITTEN, fontSize: 14, lineHeight: 22 },
});
