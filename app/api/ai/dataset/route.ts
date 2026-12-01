import { NextResponse } from "next/server";
import seedTasks from "../../../../datasets/seed-tasks.json";
import manifest from "../../../../datasets/manifest.json";

export async function GET() {
  return NextResponse.json({
    pipeline: "RAYSTRA-RLVR-v1",
    manifest,
    seedTaskCount: Array.isArray(seedTasks) ? seedTasks.length : 0,
    seedTasks,
    trainingTargets: {
      sftScript: "training/train_raystra_lora.py",
      dpoScript: "training/train_raystra_dpo.py",
      mergeScript: "training/merge_adapter.py",
      ollamaModelfile: "training/Modelfile.raystra"
    }
  });
}