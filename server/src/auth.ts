import { createLocalJWKSet, createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { ApiError } from './errors.ts';

export type Authenticate = (authorization: string | undefined) => Promise<{ user: string; token: string }>;

const KEPT_MS = 60 * 60_000;

/**
 * Checks the token of Supabase Auth with its public keys, so no request waits for another service. As with the Supabase
 * API, a token stays valid until it ends (one hour), also after signing out.
 */
export function authenticator(authUrl: string, keys?: JWTVerifyGetKey): Authenticate {
  const issuer = `${authUrl}/auth/v1`;
  const remote = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), { timeoutDuration: 5_000, cooldownDuration: 30_000, cacheMaxAge: 600_000 });
  let askAgainAt = 0, readAt = 0;
  // The keys are read again every ten minutes. While Auth does not answer, the ones from before still count for an hour more:
  // by then every session signed with them has ended, and a key that was taken away must not count for ever.
  const kept: JWTVerifyGetKey = async (header, token) => {
    const known = Date.now() - readAt < KEPT_MS ? remote.jwks() : undefined;
    if (known && !remote.fresh && Date.now() < askAgainAt) return createLocalJWKSet(known)(header, token);
    try {
      const key = await remote(header, token);
      readAt = Date.now();
      return key;
    } catch (error) {
      if (!known || error instanceof errors.JWKSNoMatchingKey) throw error;
      askAgainAt = Date.now() + 30_000;
      return createLocalJWKSet(known)(header, token);
    }
  };
  const getKey = keys ?? kept;
  return async authorization => {
    const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(authorization ?? '')?.[1];
    if (!token) throw new ApiError(401, 'unauthorized');
    let claims;
    try {
      claims = (await jwtVerify(token, getKey, { issuer, audience: 'authenticated', algorithms: ['ES256', 'RS256'], requiredClaims: ['sub', 'exp'], clockTolerance: 30 })).payload;
    } catch (error) {
      // Not being able to read the keys is a problem here, not of the session: the app must not ask to sign in again.
      if (error instanceof errors.JWKSTimeout || !(error instanceof errors.JOSEError) || error.code === 'ERR_JOSE_GENERIC') throw new ApiError(503, 'auth_unreachable');
      throw new ApiError(401, 'unauthorized');
    }
    if (claims.role !== 'authenticated' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(claims.sub ?? '')) throw new ApiError(401, 'unauthorized');
    return { user: claims.sub!, token };
  };
}
