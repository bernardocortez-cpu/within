/** An answer the app understands: `code` says what happened, never whose data it was about. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message = code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Everything the database can answer, as an HTTP status. The app keeps a record on 4xx and tries again on 5xx. */
export function fromDatabase(error: unknown): ApiError | null {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  // node-postgres reports a lost or refused connection without an SQL state.
  if (typeof code === 'string' && /^(ECONN|ETIMEDOUT|ENOTFOUND|EPIPE|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH)/.test(code)) return new ApiError(503, 'database_unreachable');
  if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) {
    // Bad data, a broken rule, a full account or somebody else's name on it: sending it again changes nothing.
    if (/^2[23]|^P0001$|^42501$/.test(code)) return new ApiError(code === '42501' ? 403 : code === '23503' ? 409 : 400, code, 'The database refused this');
    // Too busy, restarting, or it took too long.
    return new ApiError(503, code, 'The database could not answer');
  }
  if (typeof message === 'string' && /connection (terminated|timeout)|timeout exceeded when trying to connect|Connection ended|read timeout|not queryable/i.test(message)) return new ApiError(503, 'database_unreachable');
  return null;
}
