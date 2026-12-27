import { describe, expect, it } from 'vitest';
import { parseOAuthCallbackParams } from '../src';

describe('parseOAuthCallbackParams', () => {
  it('extracts PKCE authorization code from deep links and localhost callback URLs', () => {
    expect(
      parseOAuthCallbackParams('aurarank://auth-callback?code=abc-123&state=xyz'),
    ).toMatchObject({
      code: 'abc-123',
      error: null,
    });

    expect(
      parseOAuthCallbackParams('http://localhost:8081/auth-callback?code=web-code-999'),
    ).toMatchObject({
      code: 'web-code-999',
      error: null,
    });
  });

  it('extracts OAuth error_description or error from query or hash fragments', () => {
    expect(
      parseOAuthCallbackParams(
        'http://localhost:8081/auth-callback?error=access_denied&error_description=User+cancelled+login',
      ),
    ).toMatchObject({
      code: null,
      error: 'User cancelled login',
    });

    expect(
      parseOAuthCallbackParams(
        'http://localhost:8081/auth-callback#error=server_error&error_description=OAuth+failed',
      ),
    ).toMatchObject({
      code: null,
      error: 'OAuth failed',
    });
  });

  it('extracts magic-link tokens and token_hash parameters safely', () => {
    expect(
      parseOAuthCallbackParams(
        'http://localhost:8082/auth-callback#access_token=acc123&refresh_token=ref456&type=magiclink',
      ),
    ).toMatchObject({
      code: null,
      error: null,
      accessToken: 'acc123',
      refreshToken: 'ref456',
      type: 'magiclink',
    });

    expect(
      parseOAuthCallbackParams(
        'http://localhost:8082/auth-callback?token_hash=pkce_hash&type=signup',
      ),
    ).toMatchObject({
      tokenHash: 'pkce_hash',
      type: 'signup',
    });
  });

  it('handles empty or unrelated URLs safely', () => {
    expect(parseOAuthCallbackParams(null)).toEqual({
      code: null,
      error: null,
      accessToken: null,
      refreshToken: null,
      tokenHash: null,
      type: null,
    });
    expect(parseOAuthCallbackParams('http://localhost:8081/')).toEqual({
      code: null,
      error: null,
      accessToken: null,
      refreshToken: null,
      tokenHash: null,
      type: null,
    });
  });
});
