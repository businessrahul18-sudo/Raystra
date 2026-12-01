import { NextResponse } from "next/server";
import { runBenchmarkSuite, verifyMathExpression, verifyVerilogSnippet } from "@/lib/raystra-ai/verifier/harness";

export async function GET() {
  try {
    const report = await runBenchmarkSuite();
    return NextResponse.json(report);
  } catch (error) {
    console.error("RAYSTRA evaluation suite error:", error);
    return NextResponse.json({ error: "Failed to run RAYSTRA evaluation suite." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (typeof body?.mathExpression === "string" && body.mathExpression.trim()) {
      const outcome = await verifyMathExpression(body.mathExpression.trim().slice(0, 500));
      return NextResponse.json({ verification: outcome });
    }
    if (typeof body?.verilogCode === "string" && body.verilogCode.trim()) {
      const outcome = await verifyVerilogSnippet(body.verilogCode.trim().slice(0, 12000));
      return NextResponse.json({ verification: outcome });
    }
    const report = await runBenchmarkSuite();
    return NextResponse.json(report);
  } catch (error) {
    console.error("RAYSTRA verifier POST error:", error);
    return NextResponse.json({ error: "Verification request failed." }, { status: 400 });
  }
}
