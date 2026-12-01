// Loads secrets from vault-manager at startup (Node 18+, built-in fetch).
// Needs VAULT_URL, VAULT_CLIENT_ID and VAULT_CLIENT_SECRET in the environment.
// Set VAULT_ENABLED=false to skip the vault (tests, offline work) and use plain env vars instead.

async function loadSecrets(keys = []) {
  if (process.env.VAULT_ENABLED === 'false') return {};

  const { VAULT_URL, VAULT_CLIENT_ID, VAULT_CLIENT_SECRET } = process.env;
  if (!VAULT_URL || !VAULT_CLIENT_ID || !VAULT_CLIENT_SECRET) {
    throw new Error('VAULT_URL, VAULT_CLIENT_ID and VAULT_CLIENT_SECRET must be set');
  }

  const res = await fetch(`${VAULT_URL}/api/v1/secrets/fetch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Vault-Client-Id': VAULT_CLIENT_ID,
      'X-Vault-Client-Secret': VAULT_CLIENT_SECRET,
    },
    body: JSON.stringify({ keys }),              // [] = every secret of this app and environment
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Vault returned ${res.status}: ${await res.text()}`);

  const { secrets, missing } = await res.json();
  if (missing.length) throw new Error(`Secrets missing in vault: ${missing.join(', ')}`);
  return secrets;
}

// Fetch once, copy into process.env, so the rest of the app (db.js, etc.) reads plain env vars.
// Values already set in the environment are overwritten: the vault wins, as in Spring.
async function loadSecretsIntoEnv(keys = []) {
  const secrets = await loadSecrets(keys);
  Object.assign(process.env, secrets);
  return Object.keys(secrets);                 // key names only, safe to log
}

module.exports = { loadSecrets, loadSecretsIntoEnv };
