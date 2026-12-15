// RFC 6238 one-time codes from an otpauth:// URI (the text inside every 2FA QR code).
import { createHmac } from "node:crypto";

export type Seed = { secret: Buffer; digits: number; period: number; algorithm: string };

export function base32(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[\s=-]/g, "");
  if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error("the seed is not base32");
  let bits = "";
  for (const c of clean) bits += "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from(bits.match(/.{8}/g)?.map((b) => parseInt(b, 2)) ?? []);
}

/** Errors here never quote the input: it holds the seed. */
export function parseOtpauth(uri: string): Seed {
  if (!uri.startsWith("otpauth://totp/")) throw new Error("expected an otpauth://totp/... URI");
  const q = new URL(uri).searchParams;
  const digits = Number(q.get("digits") ?? 6), period = Number(q.get("period") ?? 30);
  const algorithm = (q.get("algorithm") ?? "SHA1").toLowerCase();
  if (![6, 7, 8].includes(digits) || !Number.isInteger(period) || period < 1 || !["sha1", "sha256", "sha512"].includes(algorithm)) throw new Error("unsupported otpauth parameters");
  return { secret: base32(q.get("secret") ?? ""), digits, period, algorithm };
}

export function code(seed: Seed, nowMs = Date.now()): { code: string; seconds_left: number } {
  const t = Math.floor(nowMs / 1000);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(t / seed.period)));
  const mac = createHmac(seed.algorithm, seed.secret).update(counter).digest();
  const n = mac.readUInt32BE(mac[mac.length - 1] & 15) & 0x7fffffff;
  return { code: String(n % 10 ** seed.digits).padStart(seed.digits, "0"), seconds_left: seed.period - (t % seed.period) };
}
