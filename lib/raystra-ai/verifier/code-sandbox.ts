import { execFile } from "child_process";
import path from "path";
import { promisify } from "util";
import vm from "vm";
import type { EpistemicTag } from "./core";

const execFileAsync = promisify(execFile);

export type CodeTestCase = {
  args: unknown[];
  expected: unknown;
};

export type CodeVerificationReport = {
  ok: boolean;
  language: "javascript" | "python";
  runtime: string;
  verified: boolean;
  epistemicTag: EpistemicTag;
  passedTests: number;
  totalTests: number;
  results: Array<{ case: number; passed: boolean; expected: unknown; actual?: unknown; error?: string }>;
  durationMs: number;
  error?: string;
};

const JS_FORBIDDEN = /\b(process|require|module|exports|global|globalThis|Function|eval|import|fetch|Buffer|child_process|fs|__proto__|constructor|prototype)\b/;

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function runJsSandbox(code: string, functionName: string, tests: CodeTestCase[]): Omit<CodeVerificationReport, "durationMs"> {
  if (!code.trim() || code.length > 6000) {
    return { ok: false, language: "javascript", runtime: "node-vm-sandbox", verified: false, epistemicTag: "UNCERTAIN", passedTests: 0, totalTests: 0, results: [], error: "Code must be 1–6000 characters." };
  }
  if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(functionName)) {
    return { ok: false, language: "javascript", runtime: "node-vm-sandbox", verified: false, epistemicTag: "UNCERTAIN", passedTests: 0, totalTests: 0, results: [], error: "Invalid functionName." };
  }
  if (JS_FORBIDDEN.test(code)) {
    return { ok: false, language: "javascript", runtime: "node-vm-sandbox", verified: false, epistemicTag: "UNCERTAIN", passedTests: 0, totalTests: 0, results: [], error: "Code rejected by JS sandbox safety filter." };
  }

  try {
    const context = vm.createContext(Object.create(null));
    vm.runInContext(`"use strict";\n${code}`, context, { timeout: 1000 });
    const fn = (context as Record<string, unknown>)[functionName];
    if (typeof fn !== "function") {
      return { ok: false, language: "javascript", runtime: "node-vm-sandbox", verified: false, epistemicTag: "UNCERTAIN", passedTests: 0, totalTests: tests.length, results: [], error: `Function '${functionName}' not found.` };
    }

    const results: CodeVerificationReport["results"] = [];
    let passedTests = 0;
    const limited = tests.slice(0, 12);

    for (let i = 0; i < limited.length; i++) {
      const t = limited[i];
      try {
        (context as Record<string, unknown>).__raystra_args = Array.isArray(t.args) ? t.args : [t.args];
        const actual = vm.runInContext(`${functionName}(...__raystra_args)`, context, { timeout: 500 });
        const passed = deepEqual(actual, t.expected);
        if (passed) passedTests += 1;
        results.push({ case: i + 1, passed, expected: t.expected, actual });
      } catch (err) {
        results.push({ case: i + 1, passed: false, expected: t.expected, error: err instanceof Error ? err.message : "Execution error" });
      }
    }

    const verified = passedTests === limited.length && limited.length > 0;
    return {
      ok: true,
      language: "javascript",
      runtime: "node-vm-sandbox",
      verified,
      epistemicTag: verified ? "VERIFIED_CODE_EXECUTION" : "UNCERTAIN",
      passedTests,
      totalTests: limited.length,
      results
    };
  } catch (err) {
    return {
      ok: false,
      language: "javascript",
      runtime: "node-vm-sandbox",
      verified: false,
      epistemicTag: "UNCERTAIN",
      passedTests: 0,
      totalTests: tests.length,
      results: [],
      error: err instanceof Error ? err.message : "Sandbox execution failed"
    };
  }
}

async function runPythonSandbox(code: string, functionName: string, tests: CodeTestCase[]): Promise<Omit<CodeVerificationReport, "durationMs">> {
  const scriptPath = path.join(process.cwd(), "scripts", "raystra_code_sandbox.py");
  const candidates = process.platform === "win32" ? ["python", "py"] : ["python3", "python"];

  for (const bin of candidates) {
    try {
      const child = execFileAsync(bin, [scriptPath], { timeout: 5000, maxBuffer: 512 * 1024 });
      child.child.stdin?.write(JSON.stringify({ code, functionName, tests: tests.slice(0, 12) }));
      child.child.stdin?.end();
      const { stdout } = await child;
      const parsed = JSON.parse(stdout.trim()) as Record<string, unknown>;
      const verified = parsed.ok === true && parsed.verified === true;
      return {
        ok: Boolean(parsed.ok),
        language: "python",
        runtime: String(parsed.runtime || "python-ast-sandbox"),
        verified,
        epistemicTag: verified ? "VERIFIED_CODE_EXECUTION" : "UNCERTAIN",
        passedTests: Number(parsed.passedTests || 0),
        totalTests: Number(parsed.totalTests || tests.length),
        results: Array.isArray(parsed.results) ? (parsed.results as CodeVerificationReport["results"]) : [],
        error: typeof parsed.error === "string" ? parsed.error : undefined
      };
    } catch {
      // Try next Python binary
    }
  }

  return {
    ok: false,
    language: "python",
    runtime: "python-unavailable",
    verified: false,
    epistemicTag: "UNVERIFIED_NEURAL",
    passedTests: 0,
    totalTests: tests.length,
    results: [],
    error: "Python runtime unavailable in this deployment; use JavaScript mode for live cloud verification."
  };
}

export async function verifyCodeExecution(options: {
  language: "javascript" | "python";
  code: string;
  functionName: string;
  tests: CodeTestCase[];
}): Promise<CodeVerificationReport> {
  const started = Date.now();
  const base =
    options.language === "python"
      ? await runPythonSandbox(options.code, options.functionName, options.tests)
      : runJsSandbox(options.code, options.functionName, options.tests);
  return { ...base, durationMs: Date.now() - started };
}