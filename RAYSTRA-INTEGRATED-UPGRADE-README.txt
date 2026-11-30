AUREVANT INTEGRATED SOURCE UPGRADE
==================================

This archive contains the full source tree supplied for review, with the integrated changes below.
It intentionally does NOT contain .env files, node_modules, .next, or .git.

CHANGES INCLUDED
----------------
1. Login and signup:
   - Successful password login and signup with an active session now return to the AUREVANT company homepage (/).
   - /login?mode=signup opens the account creation form directly.
   - Existing Supabase auth and profile upsert logic is retained.

2. Company homepage:
   - Preserves the new AUREVANT company-level homepage at /.
   - Marketplace entry opens /marketplace, which retains the original luxury marketplace landing hero and its Discover assets section.
   - Games Studio entry opens /games-studio.
   - Added responsive mobile navigation, improved motion, hover/focus states, and reduced-motion support.
   - Fixed visible mojibake/encoding artifacts in the new company and Games Studio pages.

3. Marketplace:
   - Removed illustrative hardcoded sample assets from live marketplace results.
   - Only approved listings loaded from the Supabase listings API are presented as live opportunities.
   - Seller verification labels are based on the listing's actual seller verification status.
   - Category choices remain available; collections are derived from loaded listings.
   - Empty state now distinguishes no approved live listings from a filter mismatch.
   - Existing listing details, enquiry, watchlist, filters and checkout code is retained.

4. Games Studio:
   - Added an interactive Game Concept Lab.
   - Users can create a structured concept brief in the browser, copy it, or reset the form.
   - The interface clearly explains that this is a planning tool, not full game-code generation or publishing.

5. AUREVANT AI:
   - Game Studio intent is checked before generic discovery intent, so "Explore Games Studio" is not misread as a marketplace search.
   - When no matching approved listing exists, the assistant offers an optional button to browse the marketplace.
   - Existing grounded-listing behaviour and user-controlled navigation are retained.

6. Metadata:
   - Updated company-level page title and description.

IMPORTANT LIMITATIONS
---------------------
- No claim is made that full AI game generation, playable game builds, automated testing, or publishing are implemented.
- Actual AI language generation requires valid provider configuration in the user's local .env.local:
  AUREVANT_AI_BASE_URL
  AUREVANT_AI_API_KEY
  AUREVANT_AI_MODEL
- Supabase-backed features require the user's existing valid local environment variables and database policies.
- Checkout remains the existing sandbox workflow unless a real payment provider is separately integrated and verified.
- This archive does not add the Deal Room feature.

INSTALLATION (WINDOWS POWERSHELL)
---------------------------------
1. Stop the running Next.js server with Ctrl+C in its terminal.
2. Make a backup of your existing project folder.
3. Extract this ZIP into C:\Users\Pc\aurevant and choose "Replace files" if prompted.
   Do NOT delete or replace your .env.local file.
4. Open PowerShell:

   cd C:\Users\Pc\aurevant
   npm.cmd run build

5. If build succeeds, start the development server:

   npm.cmd run dev

6. Open http://localhost:3000

PRODUCTION TEST
---------------
After a successful build, stop the dev server and run:

   npm.cmd run start

Then verify:
- /
- /login
- /login?mode=signup
- /marketplace (old marketplace landing hero)
- /games-studio (concept brief tool)
- /buyer-dashboard
- /seller-dashboard
- /my-orders
- /admin

AUTHENTICATION NOTE
-------------------
A signup requiring email confirmation cannot establish a logged-in session until the user confirms their email. In that case, the app correctly stays on the sign-in page and asks the user to confirm their address.

VALIDATION NOTE
---------------
Changed TS/TSX files were syntax-transpiled successfully with the TypeScript compiler. A complete Next.js production build could not be run in this packaging environment because dependency installation did not complete. Run the build locally after extraction; do not upgrade Next.js or alter existing dependencies as part of this installation.
