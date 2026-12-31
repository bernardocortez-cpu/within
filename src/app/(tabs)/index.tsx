import { useHealth } from '@/features/health/context';
import { useWellness } from '@/features/wellness/provider';
import { documentsOf } from '@/features/wellness/model';
import { totalNutrients, formatNutrient, waterGoalFromKcal } from '@/features/nutrition/model';
import { BrandHeader } from '@/components/brand-header';
import { CycleHomeCard } from '@/components/cycle/home-card';
import { useActivities } from '@/features/activity/provider';
import { duration, kilometres, periodBounds, summarize } from '@/features/activity/model';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { TabScreen } from '@/components/tab-screen';
import { ACTIVITY_COLORS, HomeActivityCard, HomeBodyRings, HomeEnergyCard, HomeHealthMonitor, HomeStressCard, HomeNutritionCard, HomeWaterCard, type ActivityRow, type Segment } from '@/components/home/home-summary-cards';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { locale, strings } from '@/i18n';
import { useToday } from '@/hooks/use-today';
import { fromKey } from '@/lib/day-key';

const s = strings({
  pt: { protein: 'Proteína', carbs: 'Hidratos', fat: 'Gordura', distance: 'Distância', time: 'Tempo', energy: 'Energia', ofKcal: (v: string) => `de ${v} kcal`, ofMl: (v: string) => `de ${v} ml` },
  en: { protein: 'Protein', carbs: 'Carbs', fat: 'Fat', distance: 'Distance', time: 'Time', energy: 'Energy', ofKcal: (v: string) => `of ${v} kcal`, ofMl: (v: string) => `of ${v} ml` },
  es: { protein: 'Proteína', carbs: 'Hidratos', fat: 'Grasa', distance: 'Distancia', time: 'Tiempo', energy: 'Energía', ofKcal: (v: string) => `de ${v} kcal`, ofMl: (v: string) => `de ${v} ml` },
  fr: { protein: 'Protéines', carbs: 'Glucides', fat: 'Lipides', distance: 'Distance', time: 'Temps', energy: 'Énergie', ofKcal: (v: string) => `sur ${v} kcal`, ofMl: (v: string) => `sur ${v} ml` },
  de: { protein: 'Eiweiß', carbs: 'Kohlenhydrate', fat: 'Fett', distance: 'Distanz', time: 'Zeit', energy: 'Energie', ofKcal: (v: string) => `von ${v} kcal`, ofMl: (v: string) => `von ${v} ml` },
  it: { protein: 'Proteine', carbs: 'Carboidrati', fat: 'Grassi', distance: 'Distanza', time: 'Tempo', energy: 'Energia', ofKcal: (v: string) => `di ${v} kcal`, ofMl: (v: string) => `di ${v} ml` },
});

export default function HomeTab() {
  const theme = useAppTheme();
  const health = useHealth();
  const styles = useAppThemeStyles(baseStyles);
  const wellness = useWellness();
  const today = useToday();
  const meals = documentsOf(wellness.documents, 'meal').filter(d => d.data.date === today);
  const nutrition = totalNutrients(meals.map(d => d.data));
  const nutritionSettings = documentsOf(wellness.documents, 'nutrition-settings')[0]?.data;
  const nutritionMacros = [
    { key: 'protein', label: s.protein, goal: nutritionSettings?.protein ?? null, color: '#F16F86' },
    { key: 'carbs', label: s.carbs, goal: nutritionSettings?.carbs ?? null, color: '#58A8EA' },
    { key: 'fat', label: s.fat, goal: nutritionSettings?.fat ?? null, color: '#E9C754' },
  ] as const;
  const { activities, settings: activitySettings } = useActivities();
  const monthBounds = periodBounds('month', fromKey(today));
  const activitySummary = summarize(activities.filter(a => a.startedAt >= monthBounds.start && a.startedAt < monthBounds.end));
  const share = (value: number, goal: number | null | undefined) => (goal && goal > 0 ? value / goal : null);
  const macroSegments: Segment[] = nutritionMacros.map(macro => {
    const value = meals.length ? nutrition[macro.key] ?? 0 : 0;
    return { key: macro.key, label: macro.label, color: macro.color, fraction: Math.min(1, share(value, macro.goal) ?? 0), valueText: `${formatNutrient(value, 0)}/${macro.goal ? formatNutrient(macro.goal, 0) : '0'} g` };
  });
  const monthEnergy = activitySummary.calories ?? 0;
  const distanceShare = share(activitySummary.distanceM / 1000, activitySettings.goal);
  const timeShare = share(activitySummary.timeMs / 3_600_000, activitySettings.goalTimeH);
  const energyShare = share(monthEnergy, activitySettings.goalEnergyKcal);
  const activityFractions: [number, number, number] = [Math.min(1, distanceShare ?? 0), Math.min(1, timeShare ?? 0), Math.min(1, energyShare ?? 0)];
  const percentOf = (fraction: number | null) => (fraction === null ? '0%' : `${Math.round(fraction * 100)}%`);
  const activityRows: ActivityRow[] = [
    { key: 'distance', label: s.distance, color: ACTIVITY_COLORS.distance, valueText: `${kilometres(activitySummary.distanceM)} km`, percent: percentOf(distanceShare) },
    { key: 'time', label: s.time, color: ACTIVITY_COLORS.time, valueText: duration(activitySummary.timeMs), percent: percentOf(timeShare) },
    { key: 'energy', label: s.energy, color: ACTIVITY_COLORS.energy, valueText: `${monthEnergy} kcal`, percent: percentOf(energyShare) },
  ];
  const waterToday = documentsOf(wellness.documents, 'water').filter(d => d.data.date === today).reduce((sum, d) => sum + d.data.amountMl, 0);
  const waterGoal = nutritionSettings?.waterMl ?? waterGoalFromKcal(nutritionSettings?.kcal);
  const waterReference = waterGoal ?? 2000;
  const waterFraction = Math.min(1, waterToday / waterReference);
  return (
    <TabScreen style={styles.root}>
      <StatusBar style={theme.statusBar} />
      <BrandHeader />
      <ScribbleScrollView
        onRefresh={() => { void health.refresh({ full: true }); }}
        contentInsetAdjustmentBehavior="automatic"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >

        <HomeBodyRings />

        <View style={styles.summaryRow}>
          <HomeNutritionCard kcalText={formatNutrient(nutrition.kcal ?? 0)} kcalUnit={nutritionSettings?.kcal ? s.ofKcal(formatNutrient(nutritionSettings.kcal)) : 'kcal'} macros={macroSegments} />
          <HomeWaterCard waterText={waterToday.toLocaleString(locale)} waterUnit={s.ofMl(waterReference.toLocaleString(locale))} fraction={waterFraction} />
        </View>
        <HomeActivityCard rows={activityRows} fractions={activityFractions} />
        <HomeStressCard />
        <HomeEnergyCard />
        <CycleHomeCard />
        <HomeHealthMonitor />

      </ScribbleScrollView>
    </TabScreen>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 16 },
  summaryRow: { flexDirection: 'row', gap: 12 },
});
