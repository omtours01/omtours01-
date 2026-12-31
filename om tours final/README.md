# OM Tours & Travels

A zero-dependency Node.js public website and admin CMS for OM Tours & Travels.

## Local development

```bash
cd "/Users/avishkarnamdeoamte/Documents/OM Tours and Travels"
npm start
```

Open `http://localhost:8000`. Public pages use hash routes. Open `/` or `#fleet` for the public site and `#admin` for the CMS.

## Default local admin

- Email: `admin@omtours.in`
- Password: `admin123`

The password is stored as a salted SHA-256 demo credential. Change it before production use. The current JSON backend is intended for local/Vercel demos and serverless-compatible persistence only; use the included Supabase schema for durable production storage.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase-schema.sql` in the SQL editor.
3. Create the Supabase Auth user for the site admin (`omtoursandtravel01@gmail.com`) in **Authentication → Users**. The app login uses the site's Supabase Auth credentials, not the password for the Supabase dashboard/account.
4. Assign `app_metadata.role` as `ADMIN` or `SUPER_ADMIN` to that auth user using a trusted server-side Supabase Admin API call. Do not put an account password or service-role key in website code.
5. Run `cp .env.example .env`, then set `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from Supabase **Project Settings → API**. The service-role/secret key must stay server-side only.
6. Run `supabase-schema.sql` before connecting the app. It creates the tables and inserts starter vehicle, service, destination and website settings records. Existing local JSON data is not automatically copied to Supabase.
7. Restart the Node server. When all three variables are configured, this app uses Supabase Auth and PostgREST for admin login and website records; with no `.env`, it runs against local JSON data.
8. Configure the same three variables in your hosting provider's server-side environment settings. Do not use client-side (`VITE_`/`NEXT_PUBLIC_`) prefixes for the service-role key.

The project URL is already placed in `.env.example`. The account password shared in chat is not written into any project file; rotate it if it is your current Supabase account password.

## Deployment

### Netlify

Import the project into Netlify. The included `netlify.toml` configures the static publish directory, the `netlify/functions/api.js` serverless function, `/api/*` routing, and the SPA fallback. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in Netlify's environment variables.

## Database behavior

The local API persists data to `db/om_tours_data.json`. Vehicle, pricing, booking, review, service, destination and website settings operations do not require source-code edits.
