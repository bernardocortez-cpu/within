import { useCycle } from '../cycle/use-cycle';
import { sharedView, shareStatus } from './api';
import { useServer } from './use-share';

export const readShared = async () => { const status = await shareStatus(); return { status, view: status.asPartner ? await sharedView() : null }; };

/**
 * For someone who follows a partner's cycle and has no period of their own recorded: the app then shows the partner's
 * cycle, always by the partner's name. `partner` is null for everyone else, and while the server has not confirmed it.
 */
export function usePartnerCycle() {
  const own = useCycle();
  const { data } = useServer(readShared);
  const share = data?.status.asPartner ?? null;
  const ownPeriods = own.enabled && own.summary.periods.length > 0;
  return { share, ownPeriods, partner: share && !ownPeriods ? { name: share.name, view: data?.view ?? null } : null };
}
