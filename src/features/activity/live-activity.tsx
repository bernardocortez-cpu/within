import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { activityBackgroundTint, background, frame, font, foregroundStyle, monospacedDigit, multilineTextAlignment, padding, resizable, shapes } from '@expo/ui/swift-ui/modifiers';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { createLiveActivity, type LiveActivityEnvironment, widgetsDirectory } from 'expo-widgets';
import { duration, elapsedMs, pace, type Activity } from './model';
import { activityLiveSnapshot, shouldEndActivityLiveActivity } from './live-activity-state';
import { strings } from '@/i18n';

const s = strings({
  pt: { noFolder: 'A pasta partilhada dos widgets não está disponível.', noLogo: 'Não foi possível carregar o logótipo Within.', labels: { time: 'Tempo', averagePacePerKm: 'Ritmo médio (/km)', distanceKm: 'Distância (km)', islandTime: 'TEMPO', averagePace: 'Ritmo médio' } },
  en: { noFolder: 'The shared widgets folder is not available.', noLogo: 'Could not load the Within logo.', labels: { time: 'Time', averagePacePerKm: 'Avg pace (/km)', distanceKm: 'Distance (km)', islandTime: 'TIME', averagePace: 'Avg pace' } },
  es: { noFolder: 'La carpeta compartida de widgets no está disponible.', noLogo: 'No se ha podido cargar el logotipo de Within.', labels: { time: 'Tiempo', averagePacePerKm: 'Ritmo medio (/km)', distanceKm: 'Distancia (km)', islandTime: 'TIEMPO', averagePace: 'Ritmo medio' } },
  fr: { noFolder: 'Le dossier partagé des widgets n’est pas disponible.', noLogo: 'Impossible de charger le logo Within.', labels: { time: 'Temps', averagePacePerKm: 'Allure moy. (/km)', distanceKm: 'Distance (km)', islandTime: 'TEMPS', averagePace: 'Allure moyenne' } },
  de: { noFolder: 'Der gemeinsame Widget-Ordner ist nicht verfügbar.', noLogo: 'Das Within-Logo konnte nicht geladen werden.', labels: { time: 'Zeit', averagePacePerKm: 'Ø Pace (/km)', distanceKm: 'Distanz (km)', islandTime: 'ZEIT', averagePace: 'Ø Pace' } },
  it: { noFolder: 'La cartella condivisa dei widget non è disponibile.', noLogo: 'Impossibile caricare il logo Within.', labels: { time: 'Tempo', averagePacePerKm: 'Passo medio (/km)', distanceKm: 'Distanza (km)', islandTime: 'TEMPO', averagePace: 'Passo medio' } },
});

type RunLiveProps = {
  timerStartMs: number;
  timerPauseMs: number | null;
  elapsed: string;
  distance: string;
  pace: string;
  sportSymbol: 'figure.run' | 'figure.walk' | 'bicycle';
  logoUri: string;
  // The widget runs on its own and cannot read the app's texts, so they travel with the data.
  labels: { time: string; averagePacePerKm: string; distanceKm: string; islandTime: string; averagePace: string };
};

function RunLiveActivity(props: RunLiveProps, _environment: LiveActivityEnvironment) {
  'widget';
  const primary = '#FFFFFF';
  const secondary = '#D1D5DB';
  const label = (text: string) => <Text modifiers={[font({ size: 11 }), foregroundStyle(secondary)]}>{text}</Text>;
  const elapsedModifiers = [font({ size: 24, weight: 'bold' }), foregroundStyle(primary), monospacedDigit(), multilineTextAlignment('center'), frame({ width: 106, alignment: 'center' })];
  const compactElapsedModifiers = [font({ size: 12, weight: 'bold' }), foregroundStyle(primary), monospacedDigit()];
  const timerInterval = {
    lower: new Date(props.timerStartMs),
    upper: new Date(props.timerStartMs + 7 * 24 * 60 * 60 * 1000),
  };
  // While recording iOS counts the time itself; paused, the text is fixed.
  const time = (modifiers: typeof elapsedModifiers) => props.timerPauseMs === null
    ? <Text stopwatchStartDate={timerInterval.lower} timerInterval={timerInterval} countsDown={false} modifiers={modifiers} />
    : <Text modifiers={modifiers}>{props.elapsed}</Text>;

  return {
    banner: (
      <VStack alignment="center" spacing={0} modifiers={[activityBackgroundTint('#111318')]}>
        <VStack alignment="center" spacing={9} modifiers={[padding({ all: 16 }), frame({ minWidth: 340, maxWidth: 360 }), background('#111318', shapes.roundedRectangle({ cornerRadius: 26 }))]}>
          <Image uiImage={props.logoUri} modifiers={[resizable(), frame({ width: 84, height: 28 })]} />
          <HStack alignment="center" spacing={0}>
            <VStack alignment="center" spacing={2} modifiers={[frame({ width: 106, alignment: 'center' })]}>{time(elapsedModifiers)}{label(props.labels.time)}</VStack>
            <VStack alignment="center" spacing={2} modifiers={[frame({ width: 106, alignment: 'center' })]}><Text modifiers={[font({ size: 23, weight: 'bold' }), foregroundStyle(primary), monospacedDigit(), frame({ width: 106, alignment: 'center' })]}>{props.pace}</Text>{label(props.labels.averagePacePerKm)}</VStack>
            <VStack alignment="center" spacing={2} modifiers={[frame({ width: 106, alignment: 'center' })]}><Text modifiers={[font({ size: 23, weight: 'bold' }), foregroundStyle(primary), monospacedDigit(), frame({ width: 106, alignment: 'center' })]}>{props.distance}</Text>{label(props.labels.distanceKm)}</VStack>
          </HStack>
        </VStack>
        <Text modifiers={[frame({ width: 340, height: 4 }), background('#FFFFFF')]}>{' '}</Text>
      </VStack>
    ),
    compactLeading: <Image systemName={props.sportSymbol} color="#FFFFFF" />,
    compactTrailing: time(compactElapsedModifiers),
    minimal: <Image systemName={props.sportSymbol} color="#FFFFFF" />,
    expandedLeading: (
      <VStack modifiers={[padding({ all: 8 })]}>
        <Text modifiers={[font({ size: 21, weight: 'bold' }), foregroundStyle(primary), monospacedDigit()]}>{props.distance}</Text>
        <Text modifiers={[font({ size: 10 }), foregroundStyle(secondary)]}>km</Text>
      </VStack>
    ),
    expandedTrailing: (
      <VStack modifiers={[padding({ all: 8 })]}>
        {time(elapsedModifiers)}
        <Text modifiers={[font({ size: 10 }), foregroundStyle(secondary)]}>{props.labels.islandTime}</Text>
      </VStack>
    ),
    expandedBottom: (
      <HStack alignment="center" modifiers={[padding({ all: 8 })]}>
        <Spacer />
        <Text modifiers={[font({ size: 12 }), foregroundStyle(secondary)]}>{props.labels.averagePace} · {props.pace} /km</Text>
        <Spacer />
      </HStack>
    ),
  };
}

const RunActivity = createLiveActivity<RunLiveProps>('WithinRunActivity', RunLiveActivity);
let sharedLogoUri: Promise<string> | null = null;

function getSharedLogoUri() {
  if (!sharedLogoUri) {
    sharedLogoUri = (async () => {
      if (!widgetsDirectory) throw new Error(s.noFolder);
      const asset = await Asset.fromModule(require('../../../assets/images/wordmark-white-live-activity.png')).downloadAsync();
      if (!asset.localUri) throw new Error(s.noLogo);
      const logo = new File(widgetsDirectory, 'wordmark-white-live-activity.png');
      await new File(asset.localUri).copy(logo, { overwrite: true });
      return logo.uri;
    })().catch(error => {
      // The next update tries again.
      sharedLogoUri = null;
      throw error;
    });
  }
  return sharedLogoUri;
}

function liveProps(activity: Activity, logoUri: string): RunLiveProps {
  const now = Date.now();
  const elapsed = elapsedMs(activity, now);
  const snapshot = activityLiveSnapshot(activity, elapsed, now);
  return {
    timerStartMs: snapshot.timerStartMs,
    timerPauseMs: snapshot.timerPauseMs,
    elapsed: duration(elapsed),
    distance: snapshot.distance,
    pace: activity.distanceKnown === false ? '—' : pace(elapsed, activity.distanceM),
    sportSymbol: snapshot.sportSymbol,
    logoUri,
    labels: s.labels,
  };
}

/** Takes it off the lock screen, when the workout it shows no longer exists. */
export async function endRunLiveActivity() {
  await Promise.all(RunActivity.getInstances().map(instance => instance.end('immediate')));
}

/** ActivityKit is best-effort; a Live Activity failure must never stop GPS recording. */
export async function syncRunLiveActivity(activity: Activity) {
  try {
    const instances = RunActivity.getInstances();
    if (shouldEndActivityLiveActivity(activity)) {
      await Promise.all(instances.map(instance => instance.end('immediate')));
      return;
    }
    const props = liveProps(activity, await getSharedLogoUri());
    if (instances.length) {
      await Promise.all(instances.slice(1).map(instance => instance.end('immediate')));
      await instances[0].update(props);
    } else {
      RunActivity.start(props, 'within://activity/record');
    }
  } catch (error) {
    console.warn('Within Live Activity:', error);
  }
}
