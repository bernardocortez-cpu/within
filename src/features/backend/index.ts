import { supabase } from '../auth/client';
import { direct } from './direct';
import { withFallback } from './fallback';
import { serverBackend } from './server';
import type { Backend } from './types';

const url = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
// Plain http only reaches a server on the same computer as the simulator.
const server = url && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$)/.test(url) ? withFallback(serverBackend(url), direct, Date.now, async () => (await supabase?.auth.getSession())?.data.session?.user.id ?? null) : null;

export const backend: Backend = server ?? direct;
/** How many records go in one request. One at a time without the server, as Supabase's API takes them. */
export const recordsPerRequest = () => (server?.usesServer() ? 25 : 1);
