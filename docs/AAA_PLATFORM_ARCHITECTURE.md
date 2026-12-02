# RAYSTRA AI-Powered Game Generation Platform - Technical Architecture

## 1. Hybrid System Topology
- Control Plane & Instant Runtime (Vercel Next.js 16): Conversational Game Director, 20-Point Blueprint synthesizer, 12-Department dependency DAG, Three.js PBR + UnrealBloom 3D runtime, Automated Pre-Publish QA Gate, and Godot 4.3 ZIP exporter.
- Cloud-First LLM Failover Chain (lib/raystra-ai/provider-router.ts):
  1. Groq (llama-3.3-70b-versatile) - primary low-latency orchestration
  2. Google Gemini (gemini-2.5-flash) - structured blueprints & deep reasoning
  3. OpenRouter / NVIDIA NIM / FreeModel - cloud failover
  4. Ollama - local workstation fallback
  5. RAYSTRA Deterministic Engine - 100% offline guaranteed game generation
- Persistent Database & Versioning (Supabase): raystra_game_projects, raystra_game_versions (v1, v2, ...), raystra_gpu_jobs, and raystra_published_games.
- High-Capacity Object Storage (lib/raystra-engine/storage-cloud.ts): Cloudflare R2 (10 GB/month free, $0 egress) primary with automatic fallback to Supabase Storage (raystra-game-assets bucket).
- External GPU & Headless Compiler (workers/gpu_worker.py): Modal serverless L4 GPU worker (scale-to-zero) for headless Blender .glb optimization, TripoSR synthesis, and Godot 4 headless validation.

## 2. Environment Variables
### Already Configured in .env.local
- SUPABASE_URL, SUPABASE_SECRET_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- GROQ_API_KEY, GROQ_MODEL, GEMINI_API_KEY, GEMINI_MODEL, FREEMODEL_API_KEY
- RAYSTRA_AI_ENABLE_GAMES_PROVIDER=true

### Optional Cloud Storage, Voice & GPU Worker Keys
- ELEVENLABS_API_KEY (optional voice narration; falls back to browser Web Speech)
- R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL
- MODAL_WORKER_URL, RAYSTRA_WORKER_SECRET

## 3. Deploying the Modal GPU Worker
    pip install modal fastapi boto3
    modal token new
    modal deploy workers/gpu_worker.py

Copy the printed *.modal.run HTTPS endpoint into MODAL_WORKER_URL in .env.local and Vercel Project Settings.