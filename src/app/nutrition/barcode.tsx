import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { goBack } from '@/lib/go-back';
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { foodProvider } from "@/features/nutrition/foods";
import { rememberFood } from "@/features/nutrition/service";
import { ui as wellnessUiBase, useWellnessAction } from "@/components/wellness/ui";
import { PrimaryAction } from "@/components/activity/ui";
import { useAppTheme, useAppThemeStyles } from "@/theme/app-theme";
import { strings } from '@/i18n';

const s = strings({
  pt: {
    notFound: "Não encontrámos este produto. Confirma se o código está correto e tenta novamente.",
    back: "Voltar",
    title: "Ler código",
    looking: "A procurar alimento…",
    needCamera: "Câmara necessária",
    enableInSettings: "Ativa o acesso à câmara nas definições do iPhone.",
    allow: "Permite o acesso à câmara para ler o código.",
    openSettings: "Abrir definições",
    enableCamera: "Ativar câmara",
  },
  en: {
    notFound: "We couldn't find this product. Check the code is right and try again.",
    back: "Back",
    title: "Scan code",
    looking: "Looking up food…",
    needCamera: "Camera needed",
    enableInSettings: "Turn on camera access in your iPhone settings.",
    allow: "Allow camera access to scan the code.",
    openSettings: "Open settings",
    enableCamera: "Turn on camera",
  },
  es: {
    notFound: "No hemos encontrado este producto. Comprueba que el código es correcto e inténtalo de nuevo.",
    back: "Volver",
    title: "Leer código",
    looking: "Buscando alimento…",
    needCamera: "Se necesita la cámara",
    enableInSettings: "Activa el acceso a la cámara en los ajustes del iPhone.",
    allow: "Permite el acceso a la cámara para leer el código.",
    openSettings: "Abrir ajustes",
    enableCamera: "Activar cámara",
  },
  fr: {
    notFound: "Nous n'avons pas trouvé ce produit. Vérifie que le code est correct et réessaie.",
    back: "Retour",
    title: "Scanner le code",
    looking: "Recherche de l'aliment…",
    needCamera: "Appareil photo requis",
    enableInSettings: "Active l'accès à l'appareil photo dans les réglages de l'iPhone.",
    allow: "Autorise l'accès à l'appareil photo pour scanner le code.",
    openSettings: "Ouvrir les réglages",
    enableCamera: "Activer l'appareil photo",
  },
  de: {
    notFound: "Dieses Produkt haben wir nicht gefunden. Prüf, ob der Code stimmt, und versuch es noch einmal.",
    back: "Zurück",
    title: "Code scannen",
    looking: "Lebensmittel wird gesucht…",
    needCamera: "Kamera erforderlich",
    enableInSettings: "Aktiviere den Kamerazugriff in den iPhone-Einstellungen.",
    allow: "Erlaube den Kamerazugriff, um den Code zu scannen.",
    openSettings: "Einstellungen öffnen",
    enableCamera: "Kamera aktivieren",
  },
  it: {
    notFound: "Non abbiamo trovato questo prodotto. Controlla che il codice sia corretto e riprova.",
    back: "Indietro",
    title: "Scansiona codice",
    looking: "Ricerca alimento…",
    needCamera: "Fotocamera necessaria",
    enableInSettings: "Attiva l'accesso alla fotocamera nelle impostazioni dell'iPhone.",
    allow: "Consenti l'accesso alla fotocamera per scansionare il codice.",
    openSettings: "Apri impostazioni",
    enableCamera: "Attiva fotocamera",
  },
});

export default function BarcodeScreen() {
  const params = useLocalSearchParams<{
    date?: string;
    meal?: string;
    recipeId?: string;
  }>();
  const action = useWellnessAction();
  const scanned = useRef(false);
  const insets = useSafeAreaInsets();
  const [noticeAnim] = useState(() => new Animated.Value(0));
  const [dismissed, setDismissed] = useState("");
  // Errors show as a banner at the top that leaves by itself (a repeated error is cleared by action.run first).
  const notice = action.error && action.error !== dismissed ? action.error : "";
  useEffect(() => {
    if (!action.error) return;
    Animated.timing(noticeAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(noticeAnim, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setDismissed(action.error));
    }, 3200);
    return () => clearTimeout(timer);
  }, [action.error, noticeAnim]);

  async function lookup(value: string) {
    const normalized = value.trim();
    if (!normalized || action.busy) return;
    scanned.current = true;
    setDismissed("");
    let openedFood = false;
    await action.run(async (owner) => {
      const food = await foodProvider.barcode(normalized);
      if (!food) {
        throw new Error(
          s.notFound,
        );
      }
      const doc = await rememberFood(owner, food);
      openedFood = true;
      router.replace({ pathname: "/nutrition/add", params: { ...params, foodId: doc.id } });
    });
    if (!openedFood) setTimeout(() => { scanned.current = false; }, 2500);
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <BarcodeCamera
        busy={action.busy}
        onRead={(result) => {
          if (!scanned.current && !action.busy) void lookup(result.data);
        }}
      />

      <SafeAreaView
        pointerEvents="box-none"
        style={styles.controls}
        edges={["top", "bottom", "left", "right"]}
      >
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.back}
            onPress={() => goBack()}
            style={styles.circleButton}
          >
            <Ionicons name="chevron-back" size={23} color="#111318" />
          </Pressable>
          <Text style={styles.title}>{s.title}</Text>
          <View style={styles.circleSpacer} />
        </View>

        <View pointerEvents="none" style={styles.scanGuide}>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />
        </View>

        <View style={styles.bottomRow}>
            <View style={styles.scanButton}>
              <Ionicons name="barcode-outline" size={27} color="#111318" />
            </View>
        </View>
      </SafeAreaView>

      {notice ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.banner,
            {
              top: insets.top + 62,
              opacity: noticeAnim,
              transform: [{ translateY: noticeAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
            },
          ]}
        >
          <Ionicons name="alert-circle" size={20} color="#FF8A80" />
          <Text style={styles.bannerText}>{notice}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

function BarcodeCamera({
  onRead,
  busy,
}: {
  onRead: (result: BarcodeScanningResult) => void;
  busy: boolean;
}) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(wellnessUiBase);
  const [permission, requestPermission] = useCameraPermissions();
  const focused = useIsFocused();
  const requestedOnEntry = useRef(false);

  useEffect(() => {
    if (
      permission &&
      !permission.granted &&
      permission.canAskAgain &&
      !requestedOnEntry.current
    ) {
      requestedOnEntry.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission]);

  if (!permission?.granted) {
    const blocked = permission?.canAskAgain === false;
    return (
      <View style={[StyleSheet.absoluteFill, styles.permission, { backgroundColor: theme.background }]}>
        <Ionicons name="camera-outline" size={30} color={theme.text} />
        <Text style={[styles.permissionTitle, { color: theme.text }]}>{s.needCamera}</Text>
        <Text style={[ui.secondary, { textAlign: "center" }]}>
          {blocked
            ? s.enableInSettings
            : s.allow}
        </Text>
        <PrimaryAction
          label={blocked ? s.openSettings : s.enableCamera}
          onPress={() => {
            if (blocked) void Linking.openSettings();
            else void requestPermission();
          }}
        />
      </View>
    );
  }

  return focused ? (
    <View style={StyleSheet.absoluteFill}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }}
        onBarcodeScanned={busy ? undefined : onRead}
      />
      {busy && (
        <View style={styles.loading}>
          <Text style={styles.loadingText}>{s.looking}</Text>
        </View>
      )}
    </View>
  ) : null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#090A0C" },
  controls: {
    ...StyleSheet.absoluteFill,
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  topRow: {
    minHeight: 50,
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  circleButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    shadowColor: "#FFFFFF",
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  circleSpacer: { width: 48, height: 48 },
  title: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  scanGuide: { width: "78%", height: 150, alignSelf: "center" },
  corner: {
    position: "absolute",
    width: 30,
    height: 30,
    borderColor: "#FFFFFF",
  },
  topLeft: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  topRight: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
  bottomRow: {
    minHeight: 76,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  scanButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 4,
    borderColor: "rgba(255,255,255,0.76)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    shadowColor: "#FFFFFF",
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  loadingText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  permission: {
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 28,
  },
  permissionTitle: { fontSize: 20, fontWeight: "600" },
  banner: {
    position: "absolute",
    left: 18,
    right: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 18,
    backgroundColor: "rgba(20,20,24,0.94)",
  },
  bannerText: { flex: 1, color: "#FFFFFF", fontSize: 14, lineHeight: 20, fontWeight: "500" },
});
