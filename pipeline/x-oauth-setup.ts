import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encryptRefreshToken } from './xClient.ts';

/**
 * OAuth 2.0 PKCE + Rotating Refresh Token Setup Tool for ALTKAT (@AltKatIst).
 *
 * Works with X Developer Apps created on or after December 1, 2026 (where OAuth 2.0
 * is required for user authentication). Encrypts the resulting @AltKatIst refresh
 * token with AES-256-GCM into `data/x-oauth-token.enc` and optionally saves
 * X_CLIENT_ID, X_CLIENT_SECRET, and X_TOKEN_ENCRYPTION_KEY directly to GitHub Secrets.
 *
 * Usage:
 *   X_CLIENT_ID=... X_CLIENT_SECRET=... npm run x:auth -- --set-gh-secrets=ztrkkgn/altkat-ist --expect-user=AltKatIst
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const TOKEN_ENC_PATH = path.join(ROOT_DIR, 'data', 'x-oauth-token.enc');

const PORT = Number(process.env.X_AUTH_PORT || 8787);
const CALLBACK_URL = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = 'tweet.read tweet.write users.read offline.access';

function base64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function exchangeOAuth2Code(
  clientId: string,
  clientSecret: string,
  code: string,
  codeVerifier: string
) {
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: CALLBACK_URL,
    code_verifier: codeVerifier,
  });

  const res = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`OAuth 2.0 token değişimi başarısız (HTTP ${res.status}): ${raw}`);
  }

  return JSON.parse(raw) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };
}

async function fetchAuthorizedUser(accessToken: string) {
  const res = await fetch('https://api.x.com/2/users/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`users/me doğrulaması başarısız (HTTP ${res.status}): ${raw}`);
  }
  const parsed = JSON.parse(raw) as {
    data?: { id: string; name: string; username: string };
  };
  if (!parsed.data?.username) {
    throw new Error(`Beklenmeyen users/me yanıtı: ${raw}`);
  }
  return parsed.data;
}

function setGitHubSecret(repo: string, name: string, value: string) {
  execFileSync('gh', ['secret', 'set', name, '--repo', repo], {
    input: value,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
}

async function main() {
  const ghRepoArg = process.argv
    .find((a) => a.startsWith('--set-gh-secrets='))
    ?.split('=')[1];
  const expectUser = process.argv
    .find((a) => a.startsWith('--expect-user='))
    ?.split('=')[1];

  let clientId = process.env.X_CLIENT_ID?.trim() || '';
  let clientSecret = process.env.X_CLIENT_SECRET?.trim() || '';

  if (!clientId || !clientSecret) {
    const rl = readline.createInterface({ input, output });
    if (!clientId) clientId = (await rl.question('X OAuth 2.0 Client ID: ')).trim();
    if (!clientSecret) clientSecret = (await rl.question('X OAuth 2.0 Client Secret: ')).trim();
    rl.close();
  }

  if (!clientId || !clientSecret) {
    throw new Error('X_CLIENT_ID ve X_CLIENT_SECRET gerekli.');
  }

  const codeVerifier = base64Url(crypto.randomBytes(48));
  const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier).digest());
  const state = base64Url(crypto.randomBytes(24));

  const authParams = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: CALLBACK_URL,
    scope: SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  const authorizeUrl = `https://x.com/i/oauth2/authorize?${authParams.toString()}`;

  console.log(`\n[ALTKAT X OAUTH2] Callback sunucusu dinliyor: ${CALLBACK_URL}`);
  console.log(`AUTHORIZE_URL=${authorizeUrl}\n`);

  await new Promise<void>((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
        if (reqUrl.pathname !== '/callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        const errorParam = reqUrl.searchParams.get('error');
        const code = reqUrl.searchParams.get('code');
        const returnedState = reqUrl.searchParams.get('state');

        if (errorParam) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<h1>Yetkilendirme reddedildi: ${errorParam}</h1>`);
          server.close();
          reject(new Error(`OAuth 2.0 reddedildi: ${errorParam}`));
          return;
        }

        if (!code || returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Geçersiz OAuth 2.0 callback state/code.');
          return;
        }

        const tokenData = await exchangeOAuth2Code(clientId, clientSecret, code, codeVerifier);
        if (!tokenData.access_token || !tokenData.refresh_token) {
          throw new Error('access_token veya refresh_token alınamadı (offline.access iznini kontrol edin).');
        }

        const user = await fetchAuthorizedUser(tokenData.access_token);
        if (expectUser && user.username.toLowerCase() !== expectUser.toLowerCase()) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            `<h1>Yanlış X hesabı (@${user.username})! Lütfen @${expectUser} hesabına geçip tekrar deneyin.</h1>`
          );
          server.close();
          reject(
            new Error(
              `Yanlış hesap yetkilendirildi: @${user.username} (beklenen: @${expectUser})`
            )
          );
          return;
        }

        const encryptionKeyHex =
          process.env.X_TOKEN_ENCRYPTION_KEY?.trim() || crypto.randomBytes(32).toString('hex');
        const encryptedPayload = encryptRefreshToken(
          tokenData.refresh_token,
          encryptionKeyHex,
          user.username
        );

        await fs.mkdir(path.dirname(TOKEN_ENC_PATH), { recursive: true });
        await fs.writeFile(
          TOKEN_ENC_PATH,
          `${JSON.stringify(encryptedPayload, null, 2)}\n`,
          'utf-8'
        );

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><html lang="tr"><body style="background:#0A0A09;color:#EDE8DC;font-family:monospace;padding:40px;">
          <div style="border:2px solid #FF2E17;padding:24px;max-width:560px;">
            <div style="color:#D4FF00;font-weight:bold;">ALTKAT // İST — OAUTH 2.0 BAĞLANDI</div>
            <h1 style="margin:12px 0;">@${user.username} YETKİLENDİRİLDİ</h1>
            <p>Şifreli refresh token kaydedildi. Bu sekmeyi kapatabilirsin.</p>
          </div></body></html>`);

        console.log(`[ALTKAT X OAUTH2] Doğrulanan hesap: @${user.username} (ID: ${user.id})`);
        console.log(`[ALTKAT X OAUTH2] Şifreli token kaydedildi: data/x-oauth-token.enc`);

        if (ghRepoArg) {
          console.log(`[ALTKAT X OAUTH2] GitHub Secrets ayarlanıyor -> ${ghRepoArg}`);
          setGitHubSecret(ghRepoArg, 'X_CLIENT_ID', clientId);
          setGitHubSecret(ghRepoArg, 'X_CLIENT_SECRET', clientSecret);
          setGitHubSecret(ghRepoArg, 'X_TOKEN_ENCRYPTION_KEY', encryptionKeyHex);
          console.log('[ALTKAT X OAUTH2] 3 GitHub Secret başarıyla kaydedildi! (Secret değerleri ekrana basılmadı.)');
        } else {
          console.log('GitHub Secrets için X_CLIENT_ID, X_CLIENT_SECRET ve X_TOKEN_ENCRYPTION_KEY değerlerini ekleyin.');
        }

        server.close();
        resolve();
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('OAuth 2.0 işlemi sırasında hata oluştu.');
        server.close();
        reject(err);
      }
    });

    server.listen(PORT, '127.0.0.1');
  });
}

main().catch((err) => {
  console.error('[ALTKAT X OAUTH2] Hata:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
