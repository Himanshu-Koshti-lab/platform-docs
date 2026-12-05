#!/usr/bin/env bash
# Sign in to PGaas 0.13.0+ from a script and leave the session in a cookie jar.
# Since 0.13.0 PGaas refuses plain passwords: this encrypts "nonce\npassword" with the server's
# RSA key (RSA-OAEP, SHA-256), the same way the web UI does.
#
#   PGAAS=http://localhost:8090 PGAAS_USER=alice ./pgaas-login.sh /tmp/pgaas.jar   # asks for the password
#   curl -s -b /tmp/pgaas.jar "$PGAAS/api/status?server=orders-service&db=orders"
#
# The password is read from PGAAS_PASSWORD or from the terminal, never from the command line.
# Needs curl, jq and openssl.
set -euo pipefail

PGAAS=${PGAAS:-http://localhost:8090}
jar=${1:?usage: pgaas-login.sh <cookie-jar>}
user=${PGAAS_USER:?set PGAAS_USER}
if [ -z "${PGAAS_PASSWORD:-}" ]; then
  read -rsp "PGaas password for $user: " PGAAS_PASSWORD; echo >&2
fi

work=$(mktemp -d); trap 'rm -rf "$work"' EXIT

# 1. CSRF cookie, 2. challenge: public key (X.509, base64 DER) + single-use nonce, valid 60 s
curl -sf -c "$jar" "$PGAAS/api/auth/csrf" > /dev/null
curl -sf -b "$jar" -c "$jar" "$PGAAS/api/auth/challenge" > "$work/challenge.json"
jq -r .publicKey "$work/challenge.json" | base64 -d > "$work/key.der"
nonce=$(jq -r .nonce "$work/challenge.json")

# 3. Encrypt "nonce\npassword"
credential=$(printf '%s\n%s' "$nonce" "$PGAAS_PASSWORD" |
  openssl pkeyutl -encrypt -pubin -keyform DER -inkey "$work/key.der" \
    -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -pkeyopt rsa_mgf1_md:sha256 |
  base64 -w0)

# 4. Sign in with the XSRF-TOKEN cookie sent back as a header
xsrf=$(awk '$6 == "XSRF-TOKEN" {print $7}' "$jar")
jq -n --arg u "$user" --arg c "$credential" '{username: $u, credential: $c}' |
  curl -sf -b "$jar" -c "$jar" -H "X-XSRF-TOKEN: $xsrf" -H 'Content-Type: application/json' \
    --data @- "$PGAAS/api/auth/login" > /dev/null
echo "signed in as $user; session in $jar" >&2
