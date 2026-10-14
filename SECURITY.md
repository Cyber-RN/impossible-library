# Impossible Library Security Guide

The Library is designed so that cloud and local AI models are replaceable engines. Identity, prompts, conversations, and memory remain under the Library's control.

## Trust boundaries

- The Library is served over HTTPS on port 3001.
- Remote access should pass through Tailscale, not a public port-forward.
- Ollama must listen only on `127.0.0.1:11434`.
- The browser communicates with the Library server. It never communicates with Ollama directly.
- API keys, passwords, certificates, audit logs, and model-integrity baselines remain local and are ignored by Git.
- The PostgreSQL password is supplied through the local `IMPOSSIBLE_LIBRARY_DB_PASSWORD` environment variable and is never stored in source code.

## Active controls

- A random session token is created whenever the Library server starts.
- The session cookie is `HttpOnly`, `Secure`, and `SameSite=Strict`.
- Login attempts are rate-limited.
- The TLS certificate's approved names are also used as the server's Host allowlist.
- State-changing requests must come from the same trusted HTTPS origin and port.
- JSON request bodies are limited to 64 KB.
- Browser security headers restrict scripts, connections, framing, forms, devices, and referrer data.
- Ollama calls are pinned to `127.0.0.1`, reject redirects, use timeouts, and validate responses.
- The configured Ollama model is checked against a local SHA-256 integrity baseline before inference.
- System-prompt changes are recorded by hash in `server/security-audit.log`. API keys and prompt contents are never written to that log.
- Database queries use parameters rather than inserting user input into SQL strings.

## Ollama maintenance

Check for updates regularly:

```powershell
winget upgrade --id Ollama.Ollama --exact
```

Confirm the listener remains local:

```powershell
Get-NetTCPConnection -LocalPort 11434 -State Listen |
  Select-Object LocalAddress, LocalPort, OwningProcess
```

`LocalAddress` must be `127.0.0.1`. It must never be `0.0.0.0`, `::`, a LAN address, or a Tailscale address.

Persist the safe bind address:

```powershell
[Environment]::SetEnvironmentVariable('OLLAMA_HOST', '127.0.0.1:11434', 'User')
```

## Model-integrity changes

If Cigale reports that the model-integrity check failed, do not immediately approve the change. First determine whether you intentionally updated, pulled, or replaced the model.

After confirming that the change was intentional, trust the current definition:

```powershell
node tools/trust-ollama-model.js llama3.1:latest
```

The trusted baseline contains only the model name, a SHA-256 fingerprint, and the approval time. It does not contain conversation data, prompts, or model files.

## Dependency audit

Run the project audit after installing or updating Node packages:

```powershell
npm run security:audit
```

Investigate high-severity findings before running an automated fix. Confirm which direct dependency introduced the vulnerable package with `npm ls <package-name>`.

## Database credential

Set the PostgreSQL password in the account that runs PM2 before starting the Library:

```powershell
[Environment]::SetEnvironmentVariable(
  'IMPOSSIBLE_LIBRARY_DB_PASSWORD',
  'replace-with-the-local-database-password',
  'User'
)
```

Open a new PowerShell window after setting it, then restart PM2 with refreshed environment variables:

```powershell
Set-Location C:\Users\kresh\impossible-library
pm2 restart impossible-library --update-env
```

Never place the real value in this document, `server/config.example.json`, a PM2 ecosystem file, or any tracked file.

## If compromise is suspected

1. Stop the Library and Ollama.
2. Disconnect the PC from external networks while preserving local evidence.
3. Do not overwrite the security audit log or model-integrity baseline.
4. Record the unexpected behavior and time observed.
5. Inspect recent prompt changes, installed software, Ollama models, Windows events, and network listeners.
6. Rotate cloud API keys if there is evidence that `server/config.json` was accessed.
7. Restore prompts and models only from a known-good source.

