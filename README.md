# Happy Hunt

Find, filter and compare happy-hour deals in one place. Final prototype (Prototype 3) for the Level 3 Specification.

**Live app:** https://main-skz6--happy-hunt-proto-2.amplify.app/
**API:** https://hb356oi3xmjypxyvx3q6uzjs2m0bvozp.lambda-url.us-east-2.on.aws (try `/health` and `/restaurants`)

## What it does
- **Browse Happy Hours** (public): search by name/type/deal and filter by day, time, distance and food/drink deals. Filters are kept when you return from a restaurant.
- **Restaurant Details** (public): address, schedule, food/drink deals with regular vs. happy-hour prices, last-verified date.
- **Sign In / Register**: Supabase Auth, accessed through the Lambda API. A guest who taps *Save Place* is sent to sign in, returned to that restaurant, and the save completes.
- **Saved Places** (signed-in only): view, open and remove saved restaurants.
- **Report Incorrect Deal** (guest or signed in): stored in the `reports` table.
- **Role behavior:** one customer role. Guest vs. signed-in changes the navigation (Saved Places / account name / Sign out) and enables saving.

**Live data:** Browse, Restaurant Details and Saved Places all read from Supabase; Saved Places is filtered per signed-in user.

**Architecture:** static frontend (AWS Amplify) → API (AWS Lambda with a public Function URL) → Supabase Postgres + Auth.

## Local setup
1. **Supabase:** run `supabase/add_missing.sql` in the SQL editor (adds the `reports` table and a unique constraint on `saved_places`). The six existing tables (`restaurants`, `locations`, `happy_hours`, `deals`, `users`, `saved_places`) are used as they are. From Project Settings → API, copy the project URL and a secret (service role) key.
2. **API (AWS Lambda, deployed through the console):** the class AWS account blocks CloudFormation, so `serverless deploy` is denied.
   ```bash
   mkdir lambda-pkg && cd lambda-pkg
   cp ../backend/handler.js index.js && cp ../backend/package.json .
   npm install --omit=dev
   # zip index.js, package.json and node_modules into function.zip
   ```
   In the Lambda console: upload `function.zip`, set environment variables `SUPABASE_URL` (base URL only, ending in `.supabase.co`) and `SUPABASE_SERVICE_KEY`, set the timeout to 15 s, and create a Function URL with Auth type NONE. CORS headers are sent by the code, so leave the Function URL's own CORS setting off. Never commit the service key. (`backend/serverless.yml` is kept for accounts where Serverless/CloudFormation is allowed.)
3. **Frontend:** set `window.API_URL` in `frontend/config.js` to the Function URL. Run locally with `npx serve frontend`.
4. **Amplify:** connect this GitHub repo. The root `package.json` has a build script that copies `frontend/` into `dist/`, which Amplify publishes. The site is viewable without login.

## Demo instructions
There are no seeded accounts: click **Sign In / Register** and create one (any email, 6+ character password).
Suggested test: Browse → try Day = Friday, "Drink deals" and "Within 3 mi" → open a restaurant → Back (filters remain) → click Save as a guest (redirects to sign in, returns, saves) → Saved Places → Remove → Report Incorrect Deal → Sign out.
The four restaurants are sample data created by the team (fictional businesses with Chico addresses).

## Known issues / incomplete
- AWS CloudFormation is blocked on the class account, so the API was deployed to Lambda through the console instead of `serverless deploy`.
- Distance is measured from a fixed downtown Chico point; no geolocation or map view yet.
- `users.password_hash` from the spec is not used for login; Supabase Auth holds credentials, and a placeholder value is stored in that column.
- `reports` is an extra table beyond the six-entity model; there is no admin screen to review reports.
- Sessions use a ~1 hour Supabase token with no refresh; expiry sends you back to sign in.
- Basic styling; no automated tests; CORS allows any origin for the prototype.
