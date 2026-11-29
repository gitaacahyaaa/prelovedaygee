# PRELOVEDAY GEE — Supabase foundation

There was no existing app or framework in this folder, so this is a Vite + React storefront with a protected `/admin` page. Manage categories, products, photos, availability, publishing, and basic store text there; the public catalog groups products into a separate expanding-card row for each category. Supabase remains the database and photo storage behind the site.

## Files

- `supabase/migrations/202611270001_initial_store.sql` — categories and nested subcategories, products, ordered product images, public brand settings, optional signed-in wishlist, and RLS rules.
- `supabase/migrations/202611270002_admin_storage.sql` — public delivery for product photos and admin-only upload/update/delete rules.
- `supabase/migrations/202611270003_product_display_order.sql` — per-category product order controlled from the admin form.
- `supabase/migrations/202611270004_homepage_assets.sql` — public image bucket with admin-only upload rights for homepage photos.
- `src/lib/supabase.ts` — Supabase browser client configured from environment variables.
- `src/lib/catalog.ts` — public catalog query, available-only product detail query, and WhatsApp URL helper that refuses sold items.
- `src/App.tsx`, `src/Admin.tsx`, `src/components/ExpandingCards.tsx`, `src/styles.css`, and `src/admin.css` — responsive storefront and admin page. Catalog cards expand horizontally on desktop and vertically on phones; SOLD items remain visible without order links.
- `vercel.json` — lets the `/admin` page open directly after Vercel deployment.
- `package.json` — Vite, React, Supabase, and development scripts.
- `.env.example` — required browser-safe environment variable names and optional WhatsApp number.

## Supabase setup

1. Create a Supabase project and open its SQL Editor.
2. Paste and run the migration files in numeric order. If migrations 1–3 are already applied, run only `supabase/migrations/202611270004_homepage_assets.sql` to enable homepage photo uploads.
3. In **Authentication → Users**, create your admin login. Copy that user's UUID.
4. In the SQL Editor, grant that account admin access:

   ```sql
   insert into public.admin_users (user_id)
   values ('YOUR_AUTH_USER_UUID');
   ```

   Only a project owner using the Supabase dashboard or trusted server should do this. The app has no self-signup path into the admin list.
5. Open your local website at `/admin` and sign in with the admin email and password. Manage catalog products, categories, display order, homepage text, and homepage photos from the admin page. The storage migrations enable photo uploads from the website.

## Environment and client setup

Copy `.env.example` to `.env.local` and fill in the Project URL and publishable/anon key from **Project Settings → API**. These values are safe for browser use because RLS protects the tables. Never use `service_role` or a secret key in frontend code or a `VITE_` variable.

Copy `.env.example` to `.env.local` and set your WhatsApp number without a plus sign or spaces. Install dependencies with `npm install`, then start the site with `npm run dev`. The WhatsApp number saved in admin settings takes priority over the environment fallback.

## Vercel

Import this project into Vercel and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under the project's Environment Variables. Add `VITE_WHATSAPP_NUMBER` only as a fallback if you have not set it in admin settings. Redeploy after saving environment variables. Do not add a Supabase service-role key to Vercel's frontend variables.

## Access and sold-item behavior

- Visitors can read active categories, published catalog cards, and public settings. The `catalog_products` view exposes only the cover image and card fields for sold items; it returns description, size, and the full image list only while an item is available. Direct reads of the underlying product tables are restricted to admins.
- Only authenticated user IDs added to `admin_users` can change catalog and brand content. RLS checks every write.
- The `catalog_products` view hides sold-item description, size, and extra photos. The detail query filters to `available`, and the storefront omits the WhatsApp order link for sold listings.
- The optional wishlist table is private per signed-in user. For a guest wishlist, store product IDs in browser local storage instead of opening public writes.

## Quick check

Run `npm run dev`, open `/admin`, and sign in with the Supabase admin account. Add a category, product, and photos there, then check the public catalog. A sold product should remain visible with its SOLD overlay and no order link.
