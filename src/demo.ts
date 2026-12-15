// End to end, live: a pretend website enrols 2FA, the seed goes to 1Claw, and an MCP client logs in with codes only.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { randomBytes } from "node:crypto";
import { add } from "./admin.ts";
import { env, main } from "./lib.ts";
import { code, parseOtpauth } from "./totp.ts";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

async function run(): Promise<number> {
  const secret = [...randomBytes(32)].map((b) => B32[b % 32]).join("");
  const uri = `otpauth://totp/Shop:andrei?secret=${secret}&issuer=Shop`;
  const website = (c: string) => [0, -30_000].some((d) => code(parseOtpauth(uri), Date.now() + d).code === c); // like real sites: this window or the last
  await add("shop", uri);
  console.log("website   2FA enabled. Seed stored in 1Claw as totp/shop.\n");

  // The MCP server gets the read-only agent key and nothing else.
  const mcp = new Client({ name: "demo", version: "0.1.0" });
  const serverEnv = Object.fromEntries(["PATH", "ONECLAW_VAULT_ID", "ONECLAW_AGENT_API_KEY"].map((k) => [k, env(k)]));
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ["src/server.ts"], env: serverEnv }));
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = (await mcp.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
    console.log(`agent     ${name} ${JSON.stringify(args)}\nbutler    ${r.isError ? "REFUSED  " : ""}${r.content[0].text.split("\n")[0]}\n`);
    return r;
  };
  try {
    console.log(`butler    my tools: ${(await mcp.listTools()).tools.map((t) => t.name).join(", ")}. That is the whole menu.\n`);
    await call("list_accounts", {});
    const got = JSON.parse((await call("get_code", { account: "shop" })).content[0].text) as { code: string };
    const ok = website(got.code);
    console.log(`website   ${ok ? "code accepted, welcome back" : "wrong code"}\n`);
    const r1 = await call("get_seed", { account: "shop" });
    const r2 = await call("get_code", { account: "../prod/db-password" });
    return ok && r1.isError && r2.isError ? 0 : 1;
  } finally {
    await mcp.close();
  }
}

main(import.meta.url, run);
