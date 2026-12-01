import { runBenchmarkSuite } from "../lib/raystra-ai/verifier/harness";

async function main() {
  const report = await runBenchmarkSuite();
  console.log(JSON.stringify(report, null, 2));
  if (report.passed < Math.max(4, Math.floor(report.total * 0.6))) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
