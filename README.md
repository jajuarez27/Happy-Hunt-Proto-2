# Happy Hunt

Find, filter and compare happy-hour deals in one place. Final prototype for the Level 3 Specification.

**Live app:** [https://main.xxxxxxxx.amplifyapp.com](https://main-skz6--happy-hunt-proto-2.amplify.app/)
**API:** https://hb356oi3xmjypxyvx3q6uzjs2m0bvozp.lambda-url.us-east-2.on.aws (try `/health` and `/restaurants`)

## What it does
- **Browse Happy Hours** (public): search by name/type/deal, filter by day, time, distance and food/drink deals. Filters are kept when you return from a restaurant.
- **Restaurant Details** (public): address, schedule, food/drink deals with regular vs. happy-hour prices, last-verified date.
- **Sign In / Register**: Supabase Auth, proxied through the Lambda API. A guest who taps *Save* is sent to sign in and returned to that restaurant, and the save completes.
- **Saved Places** (signed-in only): view, open and remove saved restaurants.
- **Report Incorrect Deal** (guest or signed in): stored in the `report` table.
- Role behavior: one customer role. Guest vs. signed-in changes the navigation (Saved Places / account / Sign out) and enables saving.

Architecture: static frontend (AWS Amplify) → Lambda API (Serverless Framework, HTTP API) → Supabase Postgres + Auth.

## Local setup
1. **Supabase:** open the SQL editor and run `supabase/add_missing.sql` (adds the `reports` table and a unique constraint on `saved_places`). Your existing tables are used as is. Copy the project URL and the **service_role** key (Settings → API).
2. **API:**
   ```bash
   cd backend && npm install
   export SUPABASE_URL=https://xxxx.supabase.co
   export SUPABASE_SERVICE_KEY=your-service-role-key
   npx serverless deploy        # prints the API URL
   ```
   Never commit the service key or put it in the frontend.
3. **Frontend:** set `window.API_URL` in `frontend/config.js` to the printed URL. Run locally with `npx serve frontend`.
4. **Amplify:** connect the GitHub repo, keep the root `amplify.yml` (publishes `frontend/`, no build step), deploy. Confirm the app is viewable without login.

## Demo instructions
No seeded accounts: click **Sign In / Register** and create one (any email, 6+ char password).
Test: Browse → set "Within 3 mi" / "Drink deals" → open a restaurant → Back (filters remain) → Save as a guest (redirects to sign in, returns, saves) → Saved Places → Remove → Sign out.
The five restaurants are fictional sample data.

## Known issues / incomplete
- AWS CloudFormation is blocked on the class AWS account, so the API was deployed to Lambda through the console instead of `serverless deploy`. The Amplify build uses a small `package.json` that copies `frontend/` into `dist/`.
- Distance is measured from a fixed downtown Chico point; no geolocation or map view yet.
- `users.password_hash` from the spec is not stored; Supabase Auth holds credentials, and `app_user` stores the profile.
- `report` is an extra table beyond the six-entity model; no admin review screen.
- Sessions use a ~1 hour Supabase token with no refresh; expiry sends you back to sign in.
- Basic styling; no automated tests; CORS is open (`*`) for the prototype.
