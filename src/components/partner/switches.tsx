import { StyleSheet, Switch, Text, View } from 'react-native';
import { Body, Card, Heading } from '@/components/cycle/ui';
import { CYCLE_COLOR, useCycleLook } from '@/components/cycle/palette';
import type { Scopes } from '@/features/partner/rules';
import { p as s } from './strings';

const ORDER: (keyof Scopes)[] = ['fertile', 'symptoms', 'pill', 'sex'];

export function ScopeSwitches({ intro, value, disabled, onChange }: { intro?: string; value: Scopes; disabled: boolean; onChange: (value: Scopes) => void }) {
  const { p } = useCycleLook();
  return <Card>
    {!!intro && <><Heading>{s.introTitle}</Heading>
    <Body>{intro}</Body></>}
    <Heading>{s.always}</Heading>
    <Body>{s.alwaysText}</Body>
    <Heading>{s.choose}</Heading>
    {ORDER.map(key => <View key={key} style={styles.row}>
      <Text style={[styles.label, { color: p.text }]}>{s[key]}</Text>
      <Switch trackColor={{ true: CYCLE_COLOR }} accessibilityLabel={s[key]} value={value[key]} disabled={disabled} onValueChange={on => onChange({ fertile: value.fertile, symptoms: value.symptoms, pill: value.pill, sex: value.sex, [key]: on })} />
    </View>)}
    <Body>{s.recentOnly}</Body>
  </Card>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1, fontSize: 15, lineHeight: 21 },
});
