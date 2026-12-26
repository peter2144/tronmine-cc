# Tronmine.cc

Responsive landing page and read-only TRON dashboard foundation. The dashboard does not fabricate balances, mining speed, or rewards. Rewards are described as variable and should only be populated from verified mining-pool records.

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`. A TronLink wallet can be connected read-only; wallet connection is not account authentication and does not unlock private data or transactions. The `/api/config` endpoint only runs on Vercel; local static-server use leaves the Supabase plan catalog disconnected.

## Vercel and Supabase

- Deploy the repository on Vercel. `api/config.js` exposes only the public Supabase URL and publishable key to the browser; `vercel.json` sets baseline browser security headers.
- Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the Vercel project's environment variables. The Vercel endpoint exposes only these public values to load the plan catalog; row-level security remains required.
- Apply `supabase/migrations/20261226120000_verified_activity.sql` to a Supabase project.
- With the Supabase CLI installed, run `supabase login`, then `supabase link --project-ref <project-ref>` and `supabase db push` from the repository root. The project ref is the subdomain in the Supabase project URL.
- In Vercel Project Settings → Environment Variables, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production (and Preview if needed), then redeploy.
- The migration contains plan terms, memberships, source pool events, calculated reward entries, on-chain transaction records, and withdrawal request records.
- Row-level security lets authenticated users read their own records. Client roles have no write access to balances, rewards, mining events, transactions, or withdrawal requests.
- The mining-pool integration is intentionally an adapter placeholder. Implement a server-side adapter for the selected provider, authenticate and validate its records, and insert them using a protected server credential. Never expose a Supabase service-role key in browser code.

## Not production-enabled yet

Wallet sign-in requires a server-verified signed-message challenge and Supabase session integration; connecting an address alone is not authentication. Mining-pool ingestion, TRON transaction monitoring, reward calculations, and transaction execution are not implemented. Deposit and withdrawal actions remain disabled until those services are implemented and audited. The dashboard therefore shows no account balances or reward estimates.
