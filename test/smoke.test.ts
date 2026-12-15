// The one live test (ONECLAW_SMOKE=1). About 6 API calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { client, env } from "../src/lib.ts";
import { add } from "../src/admin.ts";
import { getCode, listAccounts } from "../src/server.ts";

test("live: store a fake seed, list it, get a code, clean up", { skip: process.env.ONECLAW_SMOKE !== "1" }, async () => {
  await add("smoke", "otpauth://totp/x?secret=GEZDGNBVGY3TQOJQ");
  assert.ok((await listAccounts()).includes("smoke"));
  assert.match((await getCode("smoke")).code, /^\d{6}$/);
  await client("ONECLAW_API_KEY").secrets.delete(env("ONECLAW_VAULT_ID"), "totp/smoke");
});
