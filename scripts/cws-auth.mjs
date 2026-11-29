#!/usr/bin/env node
// One-time Chrome Web Store API authorization.
//
//   node scripts/cws-auth.mjs ~/Downloads/client_secret_XXXX.json
//
// Reads the OAuth "Desktop app" client JSON from Google Cloud, opens Google's consent
// page in your browser, catches the redirect on 127.0.0.1, and saves the client ID,
// client secret, and refresh token to ~/.config/nonews/cws.env (mode 600).
// Nothing secret is printed.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, chmodSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { execFile } from "node:child_process";

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error("Usage: node scripts/cws-auth.mjs <path to client_secret_*.json>");
  process.exit(1);
}
const json = JSON.parse(readFileSync(file, "utf8"));
const client = json.installed || json.web;
if (!client?.client_id || !client?.client_secret) {
  console.error("That file doesn't look like an OAuth client JSON (expected an \"installed\" block).");
  process.exit(1);
}

const SCOPE = "https://www.googleapis.com/auth/chromewebstore";
const verifier = randomBytes(48).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");
const state = randomBytes(16).toString("hex");

const server = createServer();
server.listen(0, "127.0.0.1", () => {
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: client.client_id,
    redirect_uri: redirect,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  console.log("Sign in as the Chrome Web Store publisher account and click Allow:");
  console.log(url.href);
  if (!process.env.NO_OPEN) execFile("open", [url.href]);

  server.on("request", async (req, res) => {
    const q = new URL(req.url, redirect).searchParams;
    if (!q.get("code") && !q.get("error")) { res.end(); return; }
    const done = (msg, code = 0) => {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(`<p style="font:16px system-ui;margin:3em">${msg} You can close this tab.</p>`);
      server.close();
      console.log(msg);
      process.exitCode = code;
    };
    if (q.get("error")) return done(`Authorization failed: ${q.get("error")}.`, 1);
    if (q.get("state") !== state) return done("Authorization failed: state mismatch.", 1);
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: q.get("code"),
        client_id: client.client_id,
        client_secret: client.client_secret,
        redirect_uri: redirect,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    const t = await r.json();
    if (!t.refresh_token) return done(`Token exchange failed: ${t.error || r.status}.`, 1);
    const dir = join(homedir(), ".config", "nonews");
    mkdirSync(dir, { recursive: true });
    const out = join(dir, "cws.env");
    writeFileSync(out, [
      `CWS_CLIENT_ID=${client.client_id}`,
      `CWS_CLIENT_SECRET=${client.client_secret}`,
      `CWS_REFRESH_TOKEN=${t.refresh_token}`,
      "",
    ].join("\n"), { mode: 0o600 });
    chmodSync(out, 0o600);
    done(`Saved credentials to ${out}.`);
  });
});
