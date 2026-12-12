import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Zero-dependency X (Twitter) API v2 publisher supporting BOTH:
 * 1. OAuth 2.0 Confidential Client + Rotating Refresh Token (required for apps created >= Dec 1, 2026)
 *    with AES-256-GCM encrypted token persistence (`data/x-oauth-token.enc`) for GitHub Actions.
 * 2. Legacy OAuth 1.0a HMAC-SHA1 (for older pre-Dec 2026 apps).
 */

export interface XCredentialsOAuth1 {
  kind: 'oauth1';
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
}

export interface XCredentialsOAuth2 {
  kind: 'oauth2';
  clientId: string;
  clientSecret: string;
  encryptionKeyHex?: string;
  directRefreshToken?: string;
  tokenFilePath: string;
}

export type XAuthConfig = XCredentialsOAuth2 | XCredentialsOAuth1;

export interface PublishedTweetResult {
  id: string;
  text: string;
  url: string;
}

export interface EncryptedTokenPayload {
  version: 1;
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
  username?: string;
  rotatedAt: string;
}

export function encryptRefreshToken(
  refreshToken: string,
  encryptionKeyHex: string,
  username?: string
): EncryptedTokenPayload {
  const key = Buffer.from(encryptionKeyHex.trim(), 'hex');
  if (key.length !== 32) {
    throw new Error('X_TOKEN_ENCRYPTION_KEY must be a 64-char hex string (32 bytes).');
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(refreshToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    version: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    username,
    rotatedAt: new Date().toISOString(),
  };
}

export function decryptRefreshToken(
  payload: EncryptedTokenPayload,
  encryptionKeyHex: string
): string {
  const key = Buffer.from(encryptionKeyHex.trim(), 'hex');
  if (key.length !== 32) {
    throw new Error('X_TOKEN_ENCRYPTION_KEY must be a 64-char hex string (32 bytes).');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(payload.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function getXAuthConfigFromEnv(rootDir: string): XAuthConfig | null {
  // Prefer OAuth 2.0 Confidential Client (apps created >= Dec 1, 2026)
  const clientId = process.env.X_CLIENT_ID?.trim();
  const clientSecret = process.env.X_CLIENT_SECRET?.trim();
  const encryptionKeyHex = process.env.X_TOKEN_ENCRYPTION_KEY?.trim();
  const directRefreshToken = process.env.X_OAUTH2_REFRESH_TOKEN?.trim();

  if (clientId && clientSecret && (encryptionKeyHex || directRefreshToken)) {
    return {
      kind: 'oauth2',
      clientId,
      clientSecret,
      encryptionKeyHex,
      directRefreshToken,
      tokenFilePath: path.join(rootDir, 'data', 'x-oauth-token.enc'),
    };
  }

  // Legacy OAuth 1.0a fallback
  const apiKey = process.env.X_API_KEY?.trim();
  const apiSecret = process.env.X_API_SECRET?.trim();
  const accessToken = process.env.X_ACCESS_TOKEN?.trim();
  const accessTokenSecret = process.env.X_ACCESS_TOKEN_SECRET?.trim();

  if (apiKey && apiSecret && accessToken && accessTokenSecret) {
    return {
      kind: 'oauth1',
      apiKey,
      apiSecret,
      accessToken,
      accessTokenSecret,
    };
  }

  return null;
}

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

export function buildOAuth1Header(
  method: string,
  url: string,
  creds: {
    apiKey: string;
    apiSecret: string;
    accessToken: string;
    accessTokenSecret: string;
  },
  options?: { nonce?: string; timestamp?: string }
): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: creds.apiKey,
    oauth_nonce: options?.nonce ?? crypto.randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: options?.timestamp ?? Math.floor(Date.now() / 1000).toString(),
    oauth_token: creds.accessToken,
    oauth_version: '1.0',
  };

  const parsedUrl = new URL(url);
  const allParams: Array<[string, string]> = [];
  for (const [k, v] of parsedUrl.searchParams.entries()) {
    allParams.push([percentEncode(k), percentEncode(v)]);
  }
  for (const [k, v] of Object.entries(oauthParams)) {
    allParams.push([percentEncode(k), percentEncode(v)]);
  }

  allParams.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));

  const paramString = allParams.map(([k, v]) => `${k}=${v}`).join('&');
  const baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`;
  const signatureBase = [
    method.toUpperCase(),
    percentEncode(baseUrl),
    percentEncode(paramString),
  ].join('&');

  const signingKey = `${percentEncode(creds.apiSecret)}&${percentEncode(
    creds.accessTokenSecret
  )}`;
  const signature = crypto
    .createHmac('sha1', signingKey)
    .update(signatureBase)
    .digest('base64');

  const headerEntries: Record<string, string> = {
    ...oauthParams,
    oauth_signature: signature,
  };

  const headerValue = Object.keys(headerEntries)
    .sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(headerEntries[k])}"`)
    .join(', ');

  return `OAuth ${headerValue}`;
}

async function resolveOAuth2AccessToken(cfg: XCredentialsOAuth2): Promise<string> {
  let currentRefreshToken = cfg.directRefreshToken || '';
  let existingUsername: string | undefined;

  if (cfg.encryptionKeyHex) {
    try {
      const raw = await fs.readFile(cfg.tokenFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as EncryptedTokenPayload;
      currentRefreshToken = decryptRefreshToken(parsed, cfg.encryptionKeyHex);
      existingUsername = parsed.username;
    } catch (err) {
      if (!currentRefreshToken) {
        throw new Error(
          `Şifreli OAuth 2.0 refresh token okunamadı (${cfg.tokenFilePath}): ${
            err instanceof Error ? err.message : 'bilinmeyen'
          }`
        );
      }
    }
  }

  if (!currentRefreshToken) {
    throw new Error('OAuth 2.0 refresh token bulunamadı.');
  }

  const basicAuth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: currentRefreshToken,
  });

  const res = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`X OAuth 2.0 token yenileme hatası (HTTP ${res.status}): ${errBody}`);
  }

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
  };

  if (!data.access_token) {
    throw new Error('X OAuth 2.0 token yanıtında access_token yok.');
  }

  // Persist rotated refresh token immediately (X refresh tokens are single-use!)
  if (data.refresh_token && cfg.encryptionKeyHex) {
    const encrypted = encryptRefreshToken(
      data.refresh_token,
      cfg.encryptionKeyHex,
      existingUsername
    );
    await fs.writeFile(cfg.tokenFilePath, `${JSON.stringify(encrypted, null, 2)}\n`, 'utf-8');
  }

  return data.access_token;
}

async function postSingleTweet(
  text: string,
  authHeader: string,
  replyToTweetId?: string
): Promise<PublishedTweetResult> {
  const endpoint = 'https://api.x.com/2/tweets';
  const body: Record<string, unknown> = { text };
  if (replyToTweetId) {
    body.reply = { in_reply_to_tweet_id: replyToTweetId };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`X API v2 HTTP ${res.status}: ${errText}`);
  }

  const payload = (await res.json()) as {
    data?: { id: string; text: string };
  };

  if (!payload.data?.id) {
    throw new Error('X API v2 yanıtında tweet ID bulunamadı.');
  }

  return {
    id: payload.data.id,
    text: payload.data.text,
    url: `https://x.com/AltKatIst/status/${payload.data.id}`,
  };
}

export async function postThreadV2(
  texts: string[],
  authConfig: XAuthConfig
): Promise<PublishedTweetResult[]> {
  const results: PublishedTweetResult[] = [];
  let prevId: string | undefined;

  if (authConfig.kind === 'oauth2') {
    const accessToken = await resolveOAuth2AccessToken(authConfig);
    const bearerHeader = `Bearer ${accessToken}`;
    for (const text of texts) {
      const posted = await postSingleTweet(text, bearerHeader, prevId);
      results.push(posted);
      prevId = posted.id;
    }
    return results;
  }

  for (const text of texts) {
    const oauth1Header = buildOAuth1Header('POST', 'https://api.x.com/2/tweets', authConfig);
    const posted = await postSingleTweet(text, oauth1Header, prevId);
    results.push(posted);
    prevId = posted.id;
  }

  return results;
}
