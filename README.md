# Rohan Auto Garage — Phase 1.1 PWA

A modern 2-wheeler garage management PWA with a guided one-step-at-a-time service workflow and Supabase-ready backend.

## What changed
- Rohan Auto Garage branding and redesigned UI
- Guided workflow: Customer → Vehicle → Service → Parts → Bill & Payment
- Back / Continue navigation between steps
- Common 2-wheeler spare-part catalog built in (searchable)
- Inventory stock is reduced automatically when a service is completed
- Customer visits increase when a service is completed
- Local demo mode works without Supabase; data is stored in browser localStorage
- PWA manifest + service worker via vite-plugin-pwa
- Supabase Postgres schema included in `supabase/schema.sql`

## Run locally
Requires Node.js 20+.

```bash
npm install
npm run dev
```
Open the URL Vite prints (normally http://localhost:5173).

## Supabase connection
Create a Supabase project, run `supabase/schema.sql` in SQL Editor, then create `.env.local`:

```env
VITE_SUPABASE_URL=your_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
```

Restart `npm run dev`. Supabase is configured from the browser with the publishable key. Do not expose any service-role/secret key in this app.

## Deploy
Build with `npm run build`. Deploy the `dist/` folder to a static host such as Vercel/Netlify/Cloudflare Pages. The PWA manifest/service worker are included in the build.
