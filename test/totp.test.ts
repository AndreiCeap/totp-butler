import { test } from "node:test";
import assert from "node:assert/strict";
import { mockApi, VAULT } from "./mock.ts";
import { base32, code, parseOtpauth } from "../src/totp.ts";
import { getCode, listAccounts, totpPath } from "../src/server.ts";
import { add } from "../src/admin.ts";

const B32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // RFC 6238 test seed: "12345678901234567890"
const uri = (extra = "") => `otpauth://totp/x?secret=${B32}${extra}`;
const GET = `GET /v1/vaults/${VAULT}/secrets/totp/shop`;

test("RFC 6238 appendix B vectors (SHA1, 8 digits)", () => {
  const seed = parseOtpauth(uri("&digits=8"));
  for (const [t, want] of [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]] as const)
    assert.equal(code(seed, t * 1000).code, want);
});

test("RFC 6238 vectors for SHA256 and SHA512", () => {
  const at59 = (algorithm: string, len: number) => code({ secret: Buffer.from("1234567890".repeat(7).slice(0, len)), digits: 8, period: 30, algorithm }, 59_000).code;
  assert.equal(at59("sha256", 32), "46119246");
  assert.equal(at59("sha512", 64), "90693936");
});

test("seconds_left, and base32 with spaces and lower case", () => {
  assert.equal(code(parseOtpauth(uri()), 59_000).seconds_left, 1);
  assert.equal(code(parseOtpauth(uri()), 60_000).seconds_left, 30);
  assert.equal(base32("gezd gnbv gy3t qojq").toString(), "1234567890");
});

test("bad URIs are refused, and the error never contains the seed", () => {
  for (const bad of ["hello", uri("&digits=3"), uri("&period=0"), uri("&algorithm=MD5"), "otpauth://totp/x", "otpauth://totp/x?secret=SEED1890", `otpauth://hotp/x?secret=${B32}`])
    assert.throws(() => parseOtpauth(bad), (e: Error) => !e.message.includes(B32) && !e.message.includes("SEED1890"));
});

test("account names cannot leave totp/", () => {
  assert.equal(totpPath("github-work"), "totp/github-work");
  for (const bad of ["../prod", "a/b", "", "A", "a.b", "**"]) assert.throws(() => totpPath(bad));
});

test("get_code returns digits and time, never the seed", async () => {
  mockApi({ [GET]: () => [200, { value: uri() }] });
  const out = await getCode("shop");
  assert.match(out.code, /^\d{6}$/);
  assert.deepEqual(Object.keys(out), ["account", "code", "seconds_left"]);
  assert.ok(!JSON.stringify(out).includes(B32));
});

test("a 403 and a 402 come back as errors", async () => {
  mockApi({ [GET]: () => [403, { detail: "no policy" }] });
  await assert.rejects(getCode("shop"), /HTTP 403 no policy/);
  mockApi({ [GET]: () => [402, {  detail: "quota" }] });
  await assert.rejects(getCode("shop"), /402 quota or payment/);
});

test("list_accounts uses metadata only; add validates before storing", async () => {
  let calls = mockApi({ [`GET /v1/vaults/${VAULT}/secrets`]: () => [200, { secrets: [{ path: "totp/shop" }, { path: "totp/bank" }] }] });
  assert.deepEqual(await listAccounts(), ["shop", "bank"]);
  calls = mockApi({ [`PUT /v1/vaults/${VAULT}/secrets/totp/shop`]: () => [200, { version: 1 }] });
  await assert.rejects(add("shop", "junk"));
  assert.equal(calls.length, 0);
  await add("shop", uri());
  assert.equal(calls.at(-1)!.body.value, uri());
});
