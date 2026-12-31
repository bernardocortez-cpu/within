import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { authClient } from '@/features/auth/client';
import { useAuth } from '@/features/auth/provider';
import { AppThemeContext, themes, type AppearancePreference, type ColorScheme } from './app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: { signInAgain: 'Inicia sessão novamente para guardar esta preferência.' },
  en: { signInAgain: 'Sign in again to save this preference.' },
  es: { signInAgain: 'Vuelve a iniciar sesión para guardar esta preferencia.' },
  fr: { signInAgain: 'Reconnecte-toi pour enregistrer cette préférence.' },
  de: { signInAgain: 'Melde dich erneut an, um diese Einstellung zu speichern.' },
  it: { signInAgain: 'Accedi di nuovo per salvare questa preferenza.' },
});

function readPreference(value: unknown): AppearancePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const systemScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const userId = session?.user.id;
  const metadataPreference = session?.user.user_metadata?.horus_appearance;
  const storedPreference = readPreference(metadataPreference);
  const [optimisticPreference, updateOptimisticPreference] = useState<{
    userId: string;
    base: AppearancePreference;
    value: AppearancePreference;
  } | null>(null);
  const appearance = optimisticPreference && optimisticPreference.userId === userId && optimisticPreference.base === storedPreference
    ? optimisticPreference.value
    : storedPreference;
  const scheme: ColorScheme = appearance === 'system' ? systemScheme : appearance;
  const theme = themes[scheme];

  useEffect(() => {
    Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  }, [appearance]);

  const setAppearance = useCallback(async (next: AppearancePreference) => {
    if (!session) {
      throw new Error(s.signInAgain);
    }

    updateOptimisticPreference({ userId: session.user.id, base: storedPreference, value: next });
    try {
      const { error } = await authClient().updateUser({ data: { horus_appearance: next } });
      if (error) throw error;
    } catch (error) {
      updateOptimisticPreference(null);
      throw error;
    }
  }, [session, storedPreference]);

  const value = useMemo(() => ({ appearance, scheme, theme, setAppearance }), [appearance, scheme, theme, setAppearance]);
  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}
