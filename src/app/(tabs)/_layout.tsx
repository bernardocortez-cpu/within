import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IntelligencePeek } from '@/components/intelligence-peek';
import { setAddMenuOpen, useAddMenuOpen } from '@/components/add-menu-state';
import { useAppThemeContext } from '@/theme/app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: { home: 'Início', activity: 'Atividades', nutrition: 'Nutrição', profile: 'Perfil', add: 'Within Intelligence' },
  en: { home: 'Home', activity: 'Activity', nutrition: 'Nutrition', profile: 'Profile', add: 'Within Intelligence' },
  es: { home: 'Inicio', activity: 'Actividad', nutrition: 'Nutrición', profile: 'Perfil', add: 'Within Intelligence' },
  fr: { home: 'Accueil', activity: 'Activité', nutrition: 'Nutrition', profile: 'Profil', add: 'Within Intelligence' },
  de: { home: 'Start', activity: 'Aktivität', nutrition: 'Ernährung', profile: 'Profil', add: 'Within Intelligence' },
  it: { home: 'Home', activity: 'Attività', nutrition: 'Nutrizione', profile: 'Profilo', add: 'Within Intelligence' },
});

export default function TabsLayout() {
  const { theme: appTheme } = useAppThemeContext();
  const insets = useSafeAreaInsets();
  const adding = useAddMenuOpen();
  const close = { tabPress: () => setAddMenuOpen(false) };
  return (
    <View style={{ flex: 1 }}>
    <NativeTabs
      minimizeBehavior="never"
      blurEffect="none"
      backgroundColor={appTheme.background}
      disableTransparentOnScrollEdge
      tintColor={appTheme.text}
      iconColor={{ default: appTheme.secondaryText, selected: appTheme.text }}
    >
      <NativeTabs.Trigger name="index" listeners={close} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>{s.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="activity" listeners={close} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>{s.activity}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'figure.run', selected: 'figure.run' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="nutrition" listeners={close} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>{s.nutrition}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'fork.knife', selected: 'fork.knife' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile" listeners={close} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>{s.profile}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} />
      </NativeTabs.Trigger>
      {/* The search role is what makes iOS draw it as its own circle beside the bar. `disabled` keeps it from being selected; the press still arrives. */}
      <NativeTabs.Trigger name="add" role="search" disabled listeners={{ tabPress: () => setAddMenuOpen(!adding) }}>
        <NativeTabs.Trigger.Label hidden>{s.add}</NativeTabs.Trigger.Label>
        {adding ? <NativeTabs.Trigger.Icon sf="xmark" /> : <NativeTabs.Trigger.Icon xcasset="mascot-tab" />}
      </NativeTabs.Trigger>
    </NativeTabs>
    <IntelligencePeek open={adding} bottom={insets.bottom + 56} onClose={() => setAddMenuOpen(false)} />
    </View>
  );
}
