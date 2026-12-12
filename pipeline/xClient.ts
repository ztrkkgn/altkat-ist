import crypto from 'node:crypto';

/**
 * Zero-dependency X (Twitter) API v2 publisher using OAuth 1.0a HMAC-SHA1.
 * Compatible with X Developer Free Tier (POST /2/tweets — up to 500 posts/month).
 *
 * Required environment variables:
 * - X_API_KEY
 * - X_API_SECRET
 * - X_ACCESS_TOKEN
 * - X_ACCESS_TOKEN_SECRET
 */

export interface XCredentials {
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
}

export interface PublishedTweetResult {
  id: string;
  text: string;
  url: string;
}

export function getXCredentialsFromEnv(): XCredentials | null {
  const apiKey = process.env.X_API_KEY?.trim();
  const apiSecret = process.env.X_API_SECRET?.trim();
  const accessToken = process.env.X_ACCESS_TOKEN?.trim();
  const accessTokenSecret = process.env.X_ACCESS_TOKEN_SECRET?.trim();

  if (!apiKey || !apiSecret || !accessToken || !accessTokenSecret) {
    return null;
  }
  return { apiKey, apiSecret, accessToken, accessTokenSecret };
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
  creds: XCredentials,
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

export async function postTweetV2(
  text: string,
  creds: XCredentials,
  replyToTweetId?: string
): Promise<PublishedTweetResult> {
  const endpoint = 'https://api.x.com/2/tweets';
  const authHeader = buildOAuth1Header('POST', endpoint, creds);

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
  creds: XCredentials
): Promise<PublishedTweetResult[]> {
  const results: PublishedTweetResult[] = [];
  let prevId: string | undefined;

  for (const text of texts) {
    const posted = await postTweetV2(text, creds, prevId);
    results.push(posted);
    prevId = posted.id;
  }

  return results;
}
