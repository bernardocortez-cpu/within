import { useLocalSearchParams, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { TabScreen } from '@/components/tab-screen';
import { ActivityHeader, activityStyles } from '@/components/activity/ui';
import { NutritionDiaryContent } from '@/components/wellness/nutrition-diary';
import type { Meal } from '@/features/nutrition/model';
import { useWellness } from '@/features/wellness/provider';
import { useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    title: "Nutrição",
    goals: "Metas e preferências de nutrição",
  },
  en: {
    title: "Nutrition",
    goals: "Nutrition targets and preferences",
  },
  es: {
    title: "Nutrición",
    goals: "Metas y preferencias de nutrición",
  },
  fr: {
    title: "Nutrition",
    goals: "Objectifs et préférences de nutrition",
  },
  de: {
    title: "Ernährung",
    goals: "Ernährungsziele und Einstellungen",
  },
  it: {
    title: "Nutrizione",
    goals: "Obiettivi e preferenze di nutrizione",
  },
});

export default function NutritionTab() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(activityStyles);
  const wellness = useWellness();
  const { date, openMeal, openMealId } = useLocalSearchParams<{
    date?: string;
    openMeal?: string;
    openMealId?: string;
  }>();
  const initialOpenMeal = ['breakfast', 'lunch', 'dinner', 'snacks'].includes(openMeal ?? '')
    ? (openMeal as Meal)
    : undefined;

  return (
    <TabScreen style={styles.root}>
      <StatusBar style={theme.statusBar} />
      <ActivityHeader
        title={s.title}
        action={{
          icon: 'options-outline',
          label: s.goals,
          onPress: () => router.push('/nutrition/settings'),
        }}
      />
      <ScribbleScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        onRefresh={wellness.sync}
      >
        <NutritionDiaryContent
          key={`${date ?? 'today'}:${openMealId ?? ''}`}
          initialDate={date}
          initialOpenMeal={initialOpenMeal}
        />
      </ScribbleScrollView>
    </TabScreen>
  );
}
