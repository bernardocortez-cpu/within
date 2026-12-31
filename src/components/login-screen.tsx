import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeInDown, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { WelcomeButton } from './welcome-button';
import { router } from 'expo-router';
import { HANDWRITTEN } from './scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    title: 'Tudo começa\nem ti.',
    subtitle: 'Percebe o teu corpo com uma aplicação **all\u2011in\u2011one** de saúde e fitness, **gratuita**, open source, **sem anúncios** e **sem vender** os\u00a0teus\u00a0**dados**.',
    areas: ['Stress', 'Treino', 'Energia', 'Esforço', 'Nutrição', 'Recuperação', 'Ciclo', 'Sono'],
    start: 'Começar',
    haveAccount: 'Já tens conta?',
    signIn: 'Iniciar sessão',
  },
  en: {
    title: 'It all starts\nwith you.',
    subtitle: 'Understand your body with an **all\u2011in\u2011one** health and fitness app that is **free**, open source, **ad-free** and **never sells** your\u00a0**data**.',
    areas: ['Stress', 'Training', 'Energy', 'Strain', 'Nutrition', 'Recovery', 'Cycle', 'Sleep'],
    start: 'Get started',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
  },
  es: {
    title: 'Todo empieza\nen ti.',
    subtitle: 'Entiende tu cuerpo con una app **todo en uno** de salud y fitness, **gratis**, open source, **sin anuncios** y **sin vender** tus\u00a0**datos**.',
    areas: ['Estrés', 'Entreno', 'Energía', 'Esfuerzo', 'Nutrición', 'Recuperación', 'Ciclo', 'Sueño'],
    start: 'Empezar',
    haveAccount: '¿Ya tienes cuenta?',
    signIn: 'Iniciar sesión',
  },
  fr: {
    title: 'Tout commence\npar toi.',
    subtitle: 'Comprends ton corps avec une appli santé et fitness **tout-en-un**, **gratuite**, open source, **sans pub** et **sans vendre** tes\u00a0**données**.',
    areas: ['Stress', 'Entraînement', 'Énergie', 'Effort', 'Nutrition', 'Récupération', 'Cycle', 'Sommeil'],
    start: 'Commencer',
    haveAccount: 'Tu as déjà un compte ?',
    signIn: 'Se connecter',
  },
  de: {
    title: 'Alles beginnt\nbei dir.',
    subtitle: 'Versteh deinen Körper mit einer **All\u2011in\u2011one-App** für Gesundheit und Fitness, **kostenlos**, Open Source, **werbefrei** und **ohne Datenverkauf**.',
    areas: ['Stress', 'Training', 'Energie', 'Belastung', 'Ernährung', 'Erholung', 'Zyklus', 'Schlaf'],
    start: 'Loslegen',
    haveAccount: 'Du hast schon ein Konto?',
    signIn: 'Anmelden',
  },
  it: {
    title: 'Tutto inizia\nda te.',
    subtitle: 'Capisci il tuo corpo con un’app **all\u2011in\u2011one** per salute e fitness, **gratuita**, open source, **senza pubblicità** e **senza vendere** i\u00a0tuoi\u00a0**dati**.',
    areas: ['Stress', 'Allenamento', 'Energia', 'Sforzo', 'Nutrizione', 'Recupero', 'Ciclo', 'Sonno'],
    start: 'Inizia',
    haveAccount: 'Hai già un account?',
    signIn: 'Accedi',
  },
});

type IconName = ComponentProps<typeof Ionicons>['name'];

// One entry per area, in the order of `s.areas`: where it sits (degrees, 0 = right, clockwise), its colour and icon.
const AREAS: { angle: number; color: string; icon: IconName; pose: ImageSourcePropType }[] = [
  { angle: -90, color: '#FF6B8A', icon: 'pulse', pose: require('@/assets/images/mascot/thinking.png') },
  { angle: -45, color: '#4DC9FF', icon: 'barbell', pose: require('@/assets/images/mascot/ready.png') },
  { angle: 0, color: '#2EE6C5', icon: 'flash', pose: require('@/assets/images/mascot/jump.png') },
  { angle: 45, color: '#FFB020', icon: 'flame', pose: require('@/assets/images/mascot/run.png') },
  { angle: 90, color: '#B6E35A', icon: 'restaurant', pose: require('@/assets/images/mascot/win.png') },
  { angle: 135, color: '#34C77B', icon: 'heart', pose: require('@/assets/images/mascot/recover.png') },
  { angle: 180, color: '#FF8FD8', icon: 'flower', pose: require('@/assets/images/mascot/listen.png') },
  { angle: 225, color: '#A99BFF', icon: 'moon', pose: require('@/assets/images/mascot/sleep.png') },
];
/** Half of the arc of one area, in degrees: eight of them with a gap between each. */
const HALF = 17;
const STEP_MS = 1900;

const point = (c: number, r: number, deg: number) => `${c + r * Math.cos((deg * Math.PI) / 180)} ${c + r * Math.sin((deg * Math.PI) / 180)}`;
const arc = (c: number, r: number, from: number, to: number) => `M ${point(c, r, from)} A ${r} ${r} 0 0 1 ${point(c, r, to)}`;

/** Turns its children for ever; still when the person asked for less motion. */
function Spin({ ms, still, children }: { ms: number; still: boolean; children: ReactNode }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!still) turn.value = withRepeat(withTiming(360, { duration: ms, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [ms, still, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** Fades between a resting and a highlighted opacity. */
function Fade({ on, rest = 0, ms = 520, wait = 0, style, children }: { on: boolean; rest?: number; ms?: number; wait?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const opacity = useSharedValue(on ? 1 : rest);
  // `wait` holds the incoming side back until the outgoing one is gone, so two drawings never overlap.
  useEffect(() => { opacity.value = withDelay(on ? wait : 0, withTiming(on ? 1 : rest, { duration: ms })); }, [on, rest, ms, wait, opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

function Orbit({ scale }: { scale: number }) {
  const still = useReducedMotion();
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setActive(value => (value + 1) % AREAS.length), STEP_MS);
    return () => clearInterval(timer);
  }, [still]);

  const float = useSharedValue(0);
  useEffect(() => {
    if (!still) float.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(float);
  }, [still, float]);
  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: (float.value - 0.5) * 7 }] }));

  const R = 110 * scale;
  const labelR = R + 40 * scale;
  const height = (labelR + 24) * 2;
  const size = (R + 14) * 2;
  const c = size / 2;
  const disc = 62 * scale;
  const layer = { position: 'absolute' as const, width: size, height: size };

  return (
    <View style={{ width: '100%', height, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size, height: size }}>
        {AREAS.map((area, index) => (
          <Fade key={area.icon} on={!still && index === active} style={layer}>
            <Svg width={size} height={size}>
              <Defs><RadialGradient id={`glow${index}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0.4" stopColor={area.color} stopOpacity="0.55" />
                <Stop offset="1" stopColor={area.color} stopOpacity="0" />
              </RadialGradient></Defs>
              <Circle cx={c} cy={c} r={R * 0.92} fill={`url(#glow${index})`} />
              <Path d={arc(c, R, area.angle - HALF, area.angle + HALF)} stroke={area.color} strokeWidth={5} strokeLinecap="round" fill="none" />
            </Svg>
          </Fade>
        ))}
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          {AREAS.map(area => <Path key={area.icon} d={arc(c, R, area.angle - HALF, area.angle + HALF)} stroke={area.color} strokeOpacity={still ? 1 : 0.34} strokeWidth={3} strokeLinecap="round" fill="none" />)}
        </Svg>
        <Spin ms={60000} still={still}>
          <Svg width={size} height={size}>
            <Circle cx={c} cy={c} r={R * 0.82} stroke="rgba(255,255,255,0.26)" strokeWidth={6} strokeDasharray={`1.4 ${(2 * Math.PI * R * 0.82) / 72 - 1.4}`} fill="none" />
          </Svg>
        </Spin>
        <View style={[styles.disc, { width: disc * 2, height: disc * 2, borderRadius: disc, left: c - disc, top: c - disc }]}>
          <Animated.View style={[{ width: disc * 1.9, height: disc * 1.9 }, floating]}>
            {still
              ? <Image source={require('@/assets/images/mascot.png')} resizeMode="contain" style={styles.pose} />
              : AREAS.map((area, index) => (
                <Fade key={area.icon} on={index === active} ms={170} wait={170} style={StyleSheet.absoluteFill}>
                  <Image source={area.pose} resizeMode="contain" style={styles.pose} />
                </Fade>
              ))}
          </Animated.View>
        </View>
      </View>
      {AREAS.map((area, index) => {
        const x = labelR * Math.cos((area.angle * Math.PI) / 180);
        const y = labelR * Math.sin((area.angle * Math.PI) / 180);
        const on = still || index === active;
        return (
          <Animated.View key={area.icon} entering={FadeIn.delay(350 + index * 90).duration(400)} style={[styles.areaSlot, { marginLeft: x - 60, top: height / 2 + y - 22 }]}>
            <Fade on={on} rest={0.6} style={styles.area}>
              <Ionicons name={area.icon} size={18} color={area.color} />
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.areaText}>{s.areas[index]}</Text>
            </Fade>
          </Animated.View>
        );
      })}
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** A pen stroke that draws itself under the handwritten words. */
function Underline() {
  const still = useReducedMotion();
  const left = useSharedValue(still ? 0 : 1);
  useEffect(() => { left.value = withDelay(900, withTiming(0, { duration: 700, easing: Easing.out(Easing.cubic) })); }, [left]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.value * 190 }));
  return (
    <Svg width="100%" height={12} viewBox="0 0 150 14" preserveAspectRatio="none" style={styles.underline}>
      <AnimatedPath animatedProps={drawn} d="M4 9 C 40 3, 92 2, 146 6 C 110 7, 74 9, 52 12" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeDasharray="190" fill="none" />
    </Svg>
  );
}

export function LoginScreen() {
  const { height, width } = useWindowDimensions();
  const scale = Math.max(0.64, Math.min(1.02, (height - 300) / 580));
  // One line in every language: longer sentences get a smaller size.
  const titleSize = Math.min(31, (width - 36) / (s.title.length * 0.52));
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <Animated.View entering={FadeInDown.duration(500)}>
        <Image accessibilityLabel="Within" source={require('@/assets/images/wordmark-white.png')} resizeMode="contain" style={styles.wordmark} />
      </Animated.View>
      <View style={styles.hero}>
        <Animated.View entering={ZoomIn.delay(120).duration(600)} style={styles.stage}><Orbit scale={scale} /></Animated.View>
        <Animated.View entering={FadeInDown.delay(450).duration(500)}>
          <View accessible accessibilityRole="header" accessibilityLabel={s.title.replace('\n', ' ')} style={styles.heading}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.title, { fontSize: titleSize, lineHeight: titleSize * 1.5 }]}>{s.title.split('\n')[0]} </Text>
            <View>
              <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.accent, { fontSize: titleSize * 1.15, lineHeight: titleSize * 1.6 }]}>{s.title.split('\n')[1]}</Text>
              <Underline />
            </View>
          </View>
          <Text maxFontSizeMultiplier={1.2} style={styles.subtitle}>
            {s.subtitle.split('**').map((part, index) => index % 2 ? <Text key={index} style={styles.strong}>{part}</Text> : part)}
          </Text>
        </Animated.View>
      </View>
      <Animated.View entering={FadeInDown.delay(650).duration(500)} style={styles.actions}>
        <WelcomeButton
          onPress={() => router.push('/sign-up')}
          style={styles.createButton}>
          <Text style={styles.createButtonLabel}>{`${s.start} →`}</Text>
        </WelcomeButton>
        <Pressable accessibilityRole="button" onPress={() => router.push('/sign-in')} style={styles.signInLink} hitSlop={8}>
          <Text style={styles.signInText}>{s.haveAccount} <Text style={styles.signInStrong}>{s.signIn}</Text></Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  wordmark: { width: 132, height: 44, alignSelf: 'center', marginTop: 6 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stage: { alignSelf: 'stretch' },
  disc: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  pose: { width: '100%', height: '100%', tintColor: '#000000' },
  areaSlot: { position: 'absolute', left: '50%', width: 120 },
  area: { alignItems: 'center', gap: 3 },
  areaText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  heading: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', marginTop: 16, paddingHorizontal: 12 },
  title: { color: '#FFFFFF', fontWeight: '600', letterSpacing: -0.6 },
  accent: { color: '#FFFFFF', fontFamily: HANDWRITTEN, paddingRight: 4 },
  underline: { alignSelf: 'stretch', marginTop: -10 },
  subtitle: { color: 'rgba(255,255,255,0.74)', fontSize: 16.5, lineHeight: 24, textAlign: 'center', marginTop: 12, paddingHorizontal: 22 },
  strong: { color: '#FFFFFF', fontWeight: '700' },
  actions: { alignSelf: 'stretch', gap: 8, paddingHorizontal: 18, paddingBottom: 8 },
  createButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  createButtonLabel: {
    color: '#080B10',
    fontSize: 16,
    fontWeight: '700',
  },
  signInLink: { alignItems: 'center', paddingVertical: 10 },
  signInText: { color: 'rgba(255,255,255,0.7)', fontSize: 15, fontWeight: '500' },
  signInStrong: { color: '#FFFFFF', fontWeight: '700' },
});
