# Saviora Edge Redirect Worker (`dashboard.saviora.app`)

Because the old testing server for `dashboard.saviora.app` is disconnected, requests to `dashboard.saviora.app` never reach the production Next.js / MySQL server. This Cloudflare Worker intercepts `dashboard.saviora.app/*` directly at the Cloudflare Edge and returns genuine HTTP `301`, `302`, or `410 Gone` responses without needing an origin server.

## Step 1: Configure DNS in Cloudflare (No Origin Server Needed)

1. Open **Cloudflare Dashboard → saviora.app → DNS → Records**.
2. Add or update the DNS record for `dashboard`:
   - **Type:** `AAAA`
   - **Name:** `dashboard`
   - **IPv6 address:** `100::` *(Cloudflare standard discard/placeholder address for Worker-only subdomains)*
   - **Proxy status:** **Proxied (Orange Cloud)**

## Step 2: Create KV Namespace & Deploy the Worker

```bash
cd cloudflare/redirect-worker
npx wrangler login
npx wrangler kv namespace create SAVIORA_REDIRECTS_KV
```

1. Paste the generated KV `id` into `wrangler.toml` under `[[kv_namespaces]]`.
2. Optional fallback secret (if you also want the Worker to pull directly from `/api/redirects/edge-manifest`):
   ```bash
   npx wrangler secret put REDIRECT_EDGE_TOKEN
   ```
3. Deploy:
   ```bash
   npx wrangler deploy
   ```

## Step 3: Enable Automatic Sync from Saviora CMS

Add these variables to your production Saviora `.env`:

```env
CLOUDFLARE_API_TOKEN=your_cloudflare_api_token_with_kv_write
CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
CLOUDFLARE_KV_NAMESPACE_ID=your_kv_namespace_id
REDIRECT_EDGE_TOKEN=your_shared_bearer_secret
```

Whenever an admin creates, edits, toggles, or deletes a redirect in **Admin → Website Settings → URL Redirects**, Saviora automatically pushes the updated manifest to Cloudflare KV (or you can click **Cloudflare Edge → Sync Now** or export the **Cloudflare Bulk Redirect CSV**).

## Step 4: Verify Real HTTP Status Codes

```bash
# 1. Retired marketing page on dashboard.saviora.app -> 301 to saviora.app
curl -I https://dashboard.saviora.app/free-tools/salary-calculator
# Expected: HTTP/2 301  |  location: https://saviora.app/free-tools/salary-calculator

# 2. Retired blog filter URL -> 301 directly to canonical /blog
curl -I "https://dashboard.saviora.app/blog?category=personal-finance"
# Expected: HTTP/2 301  |  location: https://saviora.app/blog

# 3. Retired / non-existing dashboard path -> 410 Gone
curl -I https://dashboard.saviora.app/old-retired-test-page
# Expected: HTTP/2 410  |  x-robots-tag: noindex, nofollow
```
