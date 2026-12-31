import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput } from 'react-native';
import { useCycleLook } from '@/components/cycle/palette';
import { Action, Body, Card, CycleScreen, Heading } from '@/components/cycle/ui';
import { SharedScreen } from '@/components/partner/shared-screen';
import { p as s } from '@/components/partner/strings';
import { acceptCode, endShare, ShareError } from '@/features/partner/api';
import { readShared } from '@/features/partner/use-partner-cycle';
import { completeCode, formatCode } from '@/features/partner/rules';
import { useServer } from '@/features/partner/use-share';

export default function Partner() {
  const { data, error, loading, refresh } = useServer(readShared);
  const { p, dark } = useCycleLook();
  const danger = dark ? '#FF8A8F' : '#C62F3A';
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try { await work(); }
    catch (e) { setMessage(e instanceof ShareError && e.reason === 'unavailable' ? s.unavailable : s.offline); }
    await refresh();
    setBusy(false);
  }
  const accept = () => run(async () => {
    const result = await acceptCode(code);
    if (result === 'ok') return setCode('');
    setMessage(result === 'too_many' ? s.tooMany : result === 'own_code' ? s.ownCode : result === 'already_partner' ? s.alreadyPartner : s.invalid);
  });
  const leave = () => Alert.alert(s.leaveTitle, s.leaveMessage, [{ text: s.cancel, style: 'cancel' }, { text: s.leave, style: 'destructive', onPress: () => void run(() => endShare('partner')) }]);

  if (loading) return <CycleScreen title={s.partnerTitle}><ActivityIndicator /></CycleScreen>;
  if (error || !data) return <CycleScreen title={s.partnerTitle}>
    <Body>{error === 'unavailable' ? s.unavailable : s.offline}</Body>
    <Action secondary label={s.retry} onPress={() => void refresh()} />
  </CycleScreen>;

  if (!data.status.asPartner) return <CycleScreen title={s.partnerTitle}>
    <Card>
      <Heading>{s.enter}</Heading>
      <Body>{s.codeWhat}</Body>
      <TextInput accessibilityLabel={s.codeLabel} value={formatCode(code)} onChangeText={v => { setCode(v); setMessage(''); }} autoCapitalize="characters" autoCorrect={false} autoComplete="off"
        placeholder="XXXXX-XXXXX" placeholderTextColor={p.secondaryText} style={[styles.input, { borderColor: message ? danger : p.border, color: p.text }]} />
      {!!message && <Text accessibilityRole="alert" style={[styles.error, { color: danger }]}>{message}</Text>}
      <Body>{s.consent}</Body>
    </Card>
    <Action label={s.accept} disabled={busy || !completeCode(code)} onPress={() => void accept()} />
  </CycleScreen>;

  if (data.view) return <SharedScreen view={data.view} message={message} busy={busy} onLeave={leave} />;
  return <CycleScreen title={s.of(data.status.asPartner.name)}>
    <Body>{s.noEstimate}</Body>
    {!!message && <Body strong>{message}</Body>}
    <Action label={s.leave} disabled={busy} onPress={leave} />
  </CycleScreen>;
}

const styles = StyleSheet.create({
  error: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, fontSize: 24, fontWeight: '600', letterSpacing: 2, textAlign: 'center' },
});
