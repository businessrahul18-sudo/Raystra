import { verifyVerilogSnippet, type EpistemicTag, type VerificationOutcome } from "../raystra-ai/verifier/core";
import { getNodeSpecs, type SiliconConfig } from "./verilog-gen";

export type SiliconPpaVerification = {
  macUnits: number;
  peakOpsPerCycle: number;
  peakTops: number;
  maxAllowedClockMhz: number;
  clockWithinNodeLimit: boolean;
  sramBytesPerMac: number;
  ppaValid: boolean;
};

export type SiliconVerificationReport = {
  verified: boolean;
  epistemicTag: EpistemicTag;
  ppa: SiliconPpaVerification;
  rtl: VerificationOutcome;
};

function buildStructuralRtlStub(config: SiliconConfig): string {
  const dataBits = config.precision === "INT4" ? 4 : config.precision === "FP16" ? 16 : 8;
  return [
    `module ${config.coreName} #(parameter ARRAY_N = ${config.arraySize}, parameter DATA_W = ${dataBits}) (`,
    `  input wire clk,`,
    `  input wire rst_n,`,
    `  input wire [DATA_W-1:0] act_in,`,
    `  input wire [DATA_W-1:0] weight_in,`,
    `  output reg [31:0] acc_out`,
    `);`,
    `  always @(posedge clk or negedge rst_n) begin`,
    `    if (!rst_n) begin`,
    `      acc_out <= 32'd0;`,
    `    end else begin`,
    `      acc_out <= acc_out + (act_in * weight_in);`,
    `    end`,
    `  end`,
    `endmodule`
  ].join("\n");
}

export async function verifySiliconArchitecture(config: SiliconConfig): Promise<SiliconVerificationReport> {
  const nodeSpecs = getNodeSpecs(config.processNode);
  const macUnits = config.arraySize * config.arraySize;
  const peakOpsPerCycle = macUnits * 2;
  const peakTops = Number(((peakOpsPerCycle * config.clockMhz * 1e6) / 1e12).toFixed(4));
  const clockWithinNodeLimit = config.clockMhz > 0 && config.clockMhz <= nodeSpecs.maxClockMhz;
  const sramBytesPerMac = Number(((config.sramKb * 1024) / Math.max(1, macUnits)).toFixed(2));
  const ppaValid = macUnits > 0 && peakTops > 0 && clockWithinNodeLimit;

  const rtlStub = buildStructuralRtlStub(config);
  const rtl = await verifyVerilogSnippet(rtlStub, config.coreName);
  const verified = ppaValid && rtl.verified;

  return {
    verified,
    epistemicTag: verified ? "STRUCTURALLY_VERIFIED_RTL" : "UNCERTAIN",
    ppa: {
      macUnits,
      peakOpsPerCycle,
      peakTops,
      maxAllowedClockMhz: nodeSpecs.maxClockMhz,
      clockWithinNodeLimit,
      sramBytesPerMac,
      ppaValid
    },
    rtl
  };
}