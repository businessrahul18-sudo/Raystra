import { execFile } from "child_process";
import path from "path";
import { promisify } from "util";
import type { RaystraListing } from "../intent-router";

const execFileAsync = promisify(execFile);

export type EpistemicTag =
  | "VERIFIED_SYMBOLIC"
  | "VERIFIED_DB_GROUNDED"
  | "STRUCTURALLY_VERIFIED_RTL"
  | "VERIFIED_CODE_EXECUTION"
  | "UNVERIFIED_NEURAL"
  | "UNCERTAIN";

export type VerificationOutcome = {
  verified: boolean;
  epistemicTag: EpistemicTag;
  method: "sympy" | "verilog-structural" | "db-grounding" | "code-sandbox" | "none";
  details: Record<string, unknown>;
};

export async function runPythonVerifier(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const scriptPath = path.join(process.cwd(), "scripts", "raystra_verifier.py");
  const candidates = process.platform === "win32" ? ["python", "py"] : ["python3", "python"];

  for (const bin of candidates) {
    try {
      const child = execFileAsync(bin, [scriptPath], { timeout: 15000, maxBuffer: 512 * 1024 });
      child.child.stdin?.write(JSON.stringify(payload));
      child.child.stdin?.end();
      const { stdout } = await child;
      const trimmed = stdout.trim();
      if (trimmed) {
        return JSON.parse(trimmed) as Record<string, unknown>;
      }
    } catch {
      // Try next Python binary candidate
    }
  }

  return {
    ok: false,
    status: "UNCERTAIN",
    reason: "Python/SymPy verifier unavailable in this runtime."
  };
}

export async function verifyMathExpression(expression: string): Promise<VerificationOutcome> {
  const res = await runPythonVerifier({ kind: "math", expression });
  if (res.ok && res.status === "VERIFIED_SYMBOLIC") {
    return {
      verified: true,
      epistemicTag: "VERIFIED_SYMBOLIC",
      method: "sympy",
      details: res
    };
  }
  return {
    verified: false,
    epistemicTag: res.status === "CONTRADICTORY_OR_FALSE" ? "UNCERTAIN" : "UNVERIFIED_NEURAL",
    method: res.ok ? "sympy" : "none",
    details: res
  };
}

function verifyVerilogInTs(code: string, requiredModuleName?: string): Record<string, unknown> {
  const modMatch = code.match(/\bmodule\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
  const hasModule = Boolean(modMatch);
  const moduleName = modMatch?.[1] ?? "";
  const hasEndmodule = /\bendmodule\b/.test(code);
  const begins = (code.match(/\bbegin\b/g) || []).length;
  const ends = (code.match(/\bend\b/g) || []).length;
  const balancedBeginEnd = begins === ends;
  const moduleNameMatched = !requiredModuleName || moduleName === requiredModuleName;
  const valid = hasModule && hasEndmodule && balancedBeginEnd && moduleNameMatched;
  return {
    ok: true,
    runtime: "ts-native",
    status: valid ? "STRUCTURALLY_VERIFIED_RTL" : "RTL_CHECK_FAILED",
    valid,
    moduleName,
    hasModule,
    hasEndmodule,
    moduleNameMatched,
    beginCount: begins,
    endCount: ends,
    balancedBeginEnd
  };
}

export async function verifyVerilogSnippet(code: string, requiredModuleName?: string): Promise<VerificationOutcome> {
  const pyRes = await runPythonVerifier({
    kind: "verilog",
    code,
    requiredModuleName: requiredModuleName ?? ""
  });
  const res = pyRes.ok ? pyRes : verifyVerilogInTs(code, requiredModuleName);
  if (res.ok && res.valid === true) {
    return {
      verified: true,
      epistemicTag: "STRUCTURALLY_VERIFIED_RTL",
      method: "verilog-structural",
      details: res
    };
  }
  return {
    verified: false,
    epistemicTag: "UNCERTAIN",
    method: "verilog-structural",
    details: res
  };
}

export function verifyDbGrounding(listings: RaystraListing[]): VerificationOutcome {
  const count = Array.isArray(listings) ? listings.length : 0;
  return {
    verified: count > 0,
    epistemicTag: count > 0 ? "VERIFIED_DB_GROUNDED" : "UNVERIFIED_NEURAL",
    method: "db-grounding",
    details: { matchedApprovedListings: count }
  };
}