# Kilo Code ↔ Azure gpt-5.6-luna — Fix Guide

## Root cause (confirmed by reading Kilo's own config + source)

Your endpoint **isn't legacy Azure OpenAI** — it's an **Azure AI Foundry (OpenAI-v1-compatible)** endpoint.
Kilo's built-in **"Azure" provider** only speaks the legacy dialect:

```
https://<resource>.openai.azure.com/openai/deployments/<deployment>/chat/completions?api-version=...
```

But your Foundry endpoint speaks the **OpenAI v1** dialect:

```
https://azure-paid-model-resource.services.ai.azure.com/openai/v1/chat/completions
Authorization: Bearer <key>
```

That mismatch is why Kilo fails even though the key is correct.

### Two config bugs Kilo saved for you
1. **Wrong base URL** (in `~/.local/share/kilo/auth.json`):
   - Saved: `https://azure-paid-model-resource.services.ai.azure.com/api/projects/azure_paid_model`
   - Needed: `https://azure-paid-model-resource.services.ai.azure.com/openai/v1`
2. **Wrong provider** (`azure/gpt-5.6-luna` in `kilo.jsonc`): must use Kilo's **"OpenAI Compatible"** provider, not "Azure".

---

## What has already been fixed (I edited it directly)
- **Corrected the stored base URL** in `~/.local/share/kilo/auth.json`:
  - Was: `https://azure-paid-model-resource.services.ai.azure.com/api/projects/azure_paid_model`
  - Now: `https://azure-paid-model-resource.services.ai.azure.com/openai/v1`
- Verified the file is still valid JSON (full dump above the edit), and created `auth.json.bak` as a backup.

👉 **You still need to do one thing:** **fully restart VS Code** (File → Close Folder, or Ctrl+Shift+P → "Developer: Reload Window") so Kilo re-reads the corrected config from disk. Then test with: `Reply with exactly: PONG`.

## If it still fails after restart
Kilo may cache its provider config in memory or use a separate custom-provider store (not `auth.json`). In that case, re-create the provider through the UI:
1. Kilo settings → API Provider → **"OpenAI Compatible"**
   (⚠️ NOT "Azure" — that expects legacy `*.openai.azure.com` endpoints)
2. Base URL: `https://azure-paid-model-resource.services.ai.azure.com/openai/v1`
3. API Key: your key
4. Model: `gpt-5.6-luna`
5. Save, then test `Reply with exactly: PONG`.

## Notes
- The `azure/` prefix in `kilo.jsonc` must be removed / replaced; the OpenAI Compatible provider uses the bare model id `gpt-5.6-luna`.
- Keep a backup: `auth.json.bak` was created before any edits.
- **NEVER** commit your real API key to a repo (`.gitignore` already excludes `.env`).