export interface ParsedOAuthCallback {
  code: string | null;
  error: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  tokenHash: string | null;
  type: string | null;
}

function readParamsFromSegment(rawSegment: string, out: URLSearchParams): void {
  const cleaned = rawSegment.replace(/^[?#]/, '').trim();
  if (!cleaned) return;
  const parsed = new URLSearchParams(cleaned);
  parsed.forEach((value, key) => {
    if (!out.has(key) && value !== '') {
      out.set(key, value);
    }
  });
}

function cleanParam(val: string | null): string | null {
  return val && val.trim().length > 0 ? val.trim() : null;
}

/**
 * Extracts PKCE `code`, implicit `access_token` / `refresh_token`, OTP `token_hash` / `type`,
 * or OAuth `error_description` / `error` from a full URL, query string, or hash fragment
 * without throwing on malformed input.
 */
export function parseOAuthCallbackParams(urlOrQuery?: string | null): ParsedOAuthCallback {
  if (!urlOrQuery) {
    return {
      code: null,
      error: null,
      accessToken: null,
      refreshToken: null,
      tokenHash: null,
      type: null,
    };
  }

  const params = new URLSearchParams();
  const raw = urlOrQuery.trim();
  const hashIndex = raw.indexOf('#');
  const withoutHash = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const hashPart = hashIndex >= 0 ? raw.slice(hashIndex + 1) : '';

  const queryIndex = withoutHash.indexOf('?');
  if (queryIndex >= 0) {
    readParamsFromSegment(withoutHash.slice(queryIndex + 1), params);
  } else if (withoutHash.includes('=')) {
    readParamsFromSegment(withoutHash, params);
  }

  if (hashPart) {
    readParamsFromSegment(hashPart, params);
  }

  const oauthError = params.get('error_description') ?? params.get('error') ?? null;

  return {
    code: cleanParam(params.get('code')),
    error: cleanParam(oauthError),
    accessToken: cleanParam(params.get('access_token')),
    refreshToken: cleanParam(params.get('refresh_token')),
    tokenHash: cleanParam(params.get('token_hash')),
    type: cleanParam(params.get('type')),
  };
}
