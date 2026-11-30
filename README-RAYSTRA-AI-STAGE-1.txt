AUREVANT AI — Stage 1 patch

Files included:
- app/layout.tsx (global assistant mounted; metadata corrected)
- app/globals.css (assistant styles appended)
- components/AurevantAssistant.tsx (global chat UI)
- app/api/ai/command/route.ts (server-side command endpoint)
- lib/aurevant-ai/intent-router.ts (AUREVANT-owned intent/action allowlist and optional model adapter)
- .env.aurevant-ai.example (optional adapter variables)

Apply these files to the matching paths in C:\Users\Pc\aurevant. Keep a backup first. Do not replace package.json or package-lock.json; no new dependencies are required.

Current working actions: Marketplace, Sell listing, Buyer dashboard, Seller dashboard, My orders, Login. The Game Studio is deliberately not linked yet because its actual project/editor pipeline has not been implemented; the assistant explains this rather than sending users to a broken route.

The command router runs in rules mode unless an optional OpenAI-compatible model adapter is configured on the server. AUREVANT retains the action allowlist and routing logic. Model integration is not activated by default. Before enabling a public model endpoint, deploy durable rate limiting, abuse controls and authenticated usage accounting.

No database migrations are included in Stage 1. No existing Marketplace pages or business logic are replaced.
