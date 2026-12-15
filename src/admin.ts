// The human side:  npm run setup   |   npm run add -- github   (then paste the otpauth:// URI, or pipe it in)
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { client, env, main, must, uuid } from "./lib.ts";
import { totpPath } from "./server.ts";
import { provision } from "./setup.ts";
import { parseOtpauth } from "./totp.ts";

export async function add(account: string, uri: string): Promise<void> {
  const path = totpPath(account);
  parseOtpauth(uri); // refuse junk before it reaches the vault
  must(await client("ONECLAW_API_KEY").secrets.set(uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID"), path, uri, { type: "password" }), `store ${path}`);
}

async function hidden(prompt: string): Promise<string> {
  if (process.stdin.isTTY) process.stderr.write(prompt);
  const mute = new Writable({ write: (_c, _e, done) => done() });
  const rl = createInterface({ input: process.stdin, output: mute, terminal: process.stdin.isTTY });
  try { return (await rl.question("")).trim(); } finally { rl.close(); if (process.stdin.isTTY) process.stderr.write("\n"); }
}

async function run([cmd, account]: string[]): Promise<number> {
  if (cmd === "setup") {
    await provision({ vault: "totp-butler", agent: "totp-butler", description: "Computes 2FA codes, read-only", grant: { pattern: "totp/**", permissions: ["read"] } });
    return 0;
  }
  if (cmd !== "add" || !account) throw new Error("usage: npm run setup | npm run add -- <account>");
  totpPath(account);
  await add(account, await hidden("otpauth:// URI (hidden): "));
  console.log(`${account}: seed stored in 1Claw. Now delete the QR screenshot.`);
  return 0;
}

main(import.meta.url, run);
