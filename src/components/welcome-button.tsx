import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const entrance = FadeIn.duration(350).reduceMotion(ReduceMotion.System);

type WelcomeButtonProps = {
  children: ReactNode;
  disabled?: boolean;
  style: StyleProp<ViewStyle>;
  onPress: () => void;
};

export function WelcomeButton({ children, style, onPress, disabled = false }: WelcomeButtonProps) {
  const pressure = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : 1 - pressure.get() * 0.035 }],
    opacity: 1 - Math.max(0, pressure.get()) * 0.12,
  }));

  return (
    <Animated.View entering={entrance}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        accessibilityState={{ disabled, busy: disabled }}
        onPress={onPress}
        onPressIn={() => {
          pressure.set(withTiming(1, { duration: 110, reduceMotion: ReduceMotion.System }));
        }}
        onPressOut={() => {
          pressure.set(withSpring(0, {
            stiffness: 280,
            damping: 18,
            mass: 0.7,
            reduceMotion: ReduceMotion.System,
          }));
        }}>
        <Animated.View pointerEvents="none" style={[style, animatedStyle, disabled && { opacity: 0.5 }]}>
          {children}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
