import { NextResponse } from "next/server";
import { verifyCodeExecution, type CodeTestCase } from "@/lib/raystra-ai/verifier/code-sandbox";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const language = body?.language === "python" ? "python" : "javascript";
    const code = typeof body?.code === "string" ? body.code : "";
    const functionName = typeof body?.functionName === "string" ? body.functionName.trim() : "";
    const tests = Array.isArray(body?.tests) ? (body.tests as CodeTestCase[]) : [];

    if (!code.trim() || !functionName || tests.length === 0) {
      return NextResponse.json(
        { error: "Provide language ('javascript' | 'python'), code, functionName, and at least one test case." },
        { status: 400 }
      );
    }

    const report = await verifyCodeExecution({ language, code, functionName, tests });
    return NextResponse.json(report);
  } catch (error) {
    console.error("RAYSTRA code verifier error:", error);
    return NextResponse.json({ error: "Sandboxed code verification failed." }, { status: 500 });
  }
}