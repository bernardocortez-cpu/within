import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey, untilTomorrow } from '@/lib/day-key';

/**
 * Today, as in the records. Tabs stay mounted for days, and the React Compiler calculates `dayKey()` or `new Date()` written
 * straight in a component only once: whatever depends on the day must take it from here. It changes as midnight passes, not up to
 * a minute later, so nothing is recorded in the day before; the check every minute is for a change of time zone.
 */
export function useToday() {
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      setToday(dayKey());
      clearTimeout(timer);
      timer = setTimeout(check, Math.min(60_000, untilTomorrow()));
    };
    check();
    const app = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    return () => { app.remove(); clearTimeout(timer); };
  }, []);
  return today;
}
