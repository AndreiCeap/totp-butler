// MCP server with two tools. The model can ask for the current 6 digits. There is no tool that returns the seed.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { client, env, main, must, uuid } from "./lib.ts";
import { code, parseOtpauth } from "./totp.ts";

export const ACCOUNT = /^[a-z0-9][a-z0-9-]{0,40}$/; // becomes a vault path, so no slashes or dots
export const totpPath = (account: string) => {
  if (!ACCOUNT.test(account)) throw new Error("account must be lowercase letters, digits and dashes");
  return `totp/${account}`;
};
const vaultId = () => uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID");

export async function listAccounts(): Promise<string[]> {
  const { secrets } = must(await client("ONECLAW_AGENT_API_KEY").secrets.list(vaultId(), "totp/", { latest: true }), "list accounts");
  return [...new Set(secrets.map((s) => s.path.replace(/^totp\//, "")))];
}

/** Read the seed, compute the code, drop the seed. Every call is one `secret.read` in the 1Claw audit log. */
export async function getCode(account: string) {
  const path = totpPath(account);
  const secret = must(await client("ONECLAW_AGENT_API_KEY").secrets.get(vaultId(), path), `read ${path}`);
  return { account, ...code(parseOtpauth(secret.value)) };
}

const reply = (fn: () => Promise<unknown>) =>
  fn().then(
    (v) => ({ content: [{ type: "text" as const, text: JSON.stringify(v) }] }),
    (e: Error) => ({ isError: true, content: [{ type: "text" as const, text: e.message }] }),
  );

async function run(): Promise<number> {
  const server = new McpServer({ name: "totp-butler", version: "0.1.0" });
  server.registerTool("list_accounts", { description: "Names of the accounts that have a 2FA code", inputSchema: {} }, () => reply(listAccounts));
  server.registerTool(
    "get_code",
    { description: "The current one-time 2FA code for an account, and how many seconds it stays valid", inputSchema: { account: z.string().describe("a name from list_accounts") } },
    ({ account }) => reply(() => getCode(account)),
  );
  await server.connect(new StdioServerTransport());
  return new Promise(() => {}); // until the client closes stdin
}

main(import.meta.url, run);
