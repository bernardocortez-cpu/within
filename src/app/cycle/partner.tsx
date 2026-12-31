import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, Share, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Action, Body, Card, CycleScreen, Heading, longDate } from '@/components/cycle/ui';
import { useCycleLook } from '@/components/cycle/palette';
import { ScopeSwitches } from '@/components/partner/switches';
import { p as s } from '@/components/partner/strings';
import { useCycle } from '@/features/cycle/use-cycle';
import { createInvite, endShare, setScopes, shareStatus, ShareError } from '@/features/partner/api';
import { formatCode, NO_SCOPES, type Scopes } from '@/features/partner/rules';
import { useServer } from '@/features/partner/use-share';
import { locale } from '@/i18n';
import { dayKey } from '@/lib/day-key';

const when = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export default function CyclePartner() {
  const { loading: cycleLoading, enabled } = useCycle();
  const { owner, data, error, loading, refresh } = useServer(shareStatus);
  const { p } = useCycleLook();
  const [draft, setDraft] = useState<Scopes>(NO_SCOPES);
  // Shown only here and only now: the server keeps the hash.
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (cycleLoading) return <CycleScreen title={s.ownerTitle}><ActivityIndicator /></CycleScreen>;
  if (!owner || !enabled) return <Redirect href="/cycle" />;
  const share = data?.asOwner;
  const scopes: Scopes = share ?? draft;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try { await work(); }
    catch (e) { setMessage(e instanceof ShareError && e.reason === 'unavailable' ? s.unavailable : s.offline); }
    await refresh();
    setBusy(false);
  }
  const create = () => run(async () => {
    const made = await createInvite(owner, scopes);
    if (made.status === 'cycle_off') return setMessage(s.cycleOff);
    setCode(made.status === 'ok' ? made.code : '');
  });
  const change = (next: Scopes) => { setDraft(next); if (share) void run(() => setScopes(next)); };
  const stop = () => run(async () => { await endShare('owner'); setCode(''); });
  // The share sheet says what was chosen; after "Copy" there is nothing else on screen to confirm it.
  const send = async () => {
    const result = await Share.share({ message: s.shareMessage(formatCode(code)) }).catch(() => null);
    if (result?.action === Share.sharedAction && result.activityType === 'com.apple.UIKit.activity.CopyToPasteboard') {
      setCopied(true);
      AccessibilityInfo.announceForAccessibility(s.copied);
    }
  };
  const confirmStop = () => Alert.alert(s.stopTitle, s.stopMessage, [{ text: s.cancel, style: 'cancel' }, { text: s.stop, style: 'destructive', onPress: () => void stop() }]);

  if (loading) return <CycleScreen title={s.ownerTitle}><ActivityIndicator /></CycleScreen>;
  if (error) return <CycleScreen title={s.ownerTitle}>
    <Body>{error === 'unavailable' ? s.unavailable : s.offline}</Body>
    <Action secondary label={s.retry} onPress={() => void refresh()} />
  </CycleScreen>;

  return <CycleScreen title={s.ownerTitle}>
    {share?.state === 'active' ? <Card>
      <Heading>{s.sharingWith(share.name)}</Heading>
      <Body>{s.since(longDate(dayKey(new Date(share.since))))}</Body>
    </Card> : <>
      {share?.state === 'invited' && <Card>
        {code ? <>
          <Heading>{s.codeTitle}</Heading>
          <Text selectable accessibilityLabel={code.split('').join(' ')} style={[styles.code, { color: p.text }]}>{formatCode(code)}</Text>
          <Body>{s.codeHint}</Body>
          <Action label={copied ? s.copied : s.send} onPress={() => void send()} />
        </> : <Body>{s.pending(when(share.expiresAt))}</Body>}
      </Card>}
    </>}
    <ScopeSwitches intro={share?.state === 'active' ? undefined : s.intro} value={scopes} disabled={busy} onChange={change} />
    {!!message && <Body strong>{message}</Body>}
    {share?.state === 'active' ? <Action label={s.stop} disabled={busy} onPress={confirmStop} />
      : !share ? <Action label={s.create} disabled={busy} onPress={() => void create()} />
      : <View style={styles.pair}>
        <Action secondary soft label={s.recreate} disabled={busy} onPress={() => void create()} />
        <Action label={s.cancelInvite} disabled={busy} onPress={() => void stop()} />
      </View>}
  </CycleScreen>;
}

const styles = StyleSheet.create({
  pair: { gap: 8 },
  code: { fontSize: 32, fontWeight: '700', letterSpacing: 2, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
