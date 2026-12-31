import { router } from 'expo-router';
import { AppErrorScreen } from '@/components/app-error-screen';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    title: 'Esta página não existe',
    message: 'O endereço que abriste não corresponde a nenhum ecrã da Within.',
    action: 'Ir para o início',
  },
  en: {
    title: 'This page doesn’t exist',
    message: 'The address you opened doesn’t match any screen in Within.',
    action: 'Go to start',
  },
  es: {
    title: 'Esta página no existe',
    message: 'La dirección que has abierto no corresponde a ninguna pantalla de Within.',
    action: 'Ir al inicio',
  },
  fr: {
    title: 'Cette page n’existe pas',
    message: 'L’adresse que tu as ouverte ne correspond à aucun écran de Within.',
    action: 'Aller à l’accueil',
  },
  de: {
    title: 'Diese Seite gibt es nicht',
    message: 'Die geöffnete Adresse gehört zu keinem Bildschirm in Within.',
    action: 'Zum Start',
  },
  it: {
    title: 'Questa pagina non esiste',
    message: 'L’indirizzo che hai aperto non corrisponde a nessuna schermata di Within.',
    action: 'Vai all’inizio',
  },
});

export default function NotFound() {
  return <AppErrorScreen title={s.title} message={s.message} action={s.action} onAction={() => router.replace('/')} />;
}
