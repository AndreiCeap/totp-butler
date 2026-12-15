# totp-butler

> **Threat:** you hand an AI agent your 2FA seed, and it (or whoever tricks it) can make valid codes forever. **Result:** the agent gets six digits that die in 30 seconds.

**An MCP server that hands out 2FA codes and never the seed.** The seeds live in [1Claw](https://1claw.co). The server has two tools, `list_accounts` and `get_code`. There is no tool that returns a seed, so there is nothing to prompt-inject your way into.

![totp-butler demo: a code is accepted, a request for the seed is refused](docs/demo.gif)

## How 1Claw is used

| What | File | 1Claw endpoint |
|---|---|---|
| Store the `otpauth://` URI from the QR code | `src/admin.ts` `add` | `PUT /v1/vaults/:id/secrets/totp/<account>` |
| `get_code`: read the seed, compute, drop it | `src/server.ts` `getCode` | `GET /v1/vaults/:id/secrets/totp/<account>` |
| `list_accounts`: names only | `src/server.ts` `listAccounts` | `GET /v1/vaults/:id/secrets?prefix=totp/` |
| The server's own key: read-only on `totp/**`, 5-minute tokens | `src/setup.ts` | `POST /v1/agents`, `POST /v1/vaults/:id/policies` |

Each code handed out is one `secret.read` in your 1Claw audit log, so you can see when the agent logged in somewhere.

## Run it

```bash
npm install
cp .env.example .env               # your human 1ck_ key, for setup and add
npm run setup
npm run add -- github              # paste the otpauth:// URI, input is hidden
npm run demo                       # live end to end: enrol, log in, get refused
```

MCP client config:

```json
{ "mcpServers": { "totp-butler": {
  "command": "node",
  "args": ["--env-file=/path/to/totp-butler/.env", "/path/to/totp-butler/src/server.ts"]
} } }
```

Remove `ONECLAW_API_KEY` from that `.env` once your accounts are added: the server does not need it.

## Limits

- The server process does hold the seed for a moment. The model does not. An agent that can run shell commands on the same machine could read the `.env` file itself: run the server elsewhere, or keep that agent away from it.
- An agent with codes can still log in as you while it has access. Revoke the 1Claw agent and the codes stop.
- TOTP only (SHA-1, SHA-256, SHA-512; 6 to 8 digits), no HOTP.

## Tests

```bash
npm test          # RFC 6238 vectors, path traversal, errors never quote a seed
npm run smoke     # one live run with a fake seed
```

Needs Node 22.18+. MIT.
