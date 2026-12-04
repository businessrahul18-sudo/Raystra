"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} style={{ color: "#f8fafc", fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          style={{
            background: "rgba(56, 189, 248, 0.14)",
            border: "1px solid rgba(56, 189, 248, 0.3)",
            borderRadius: 6,
            padding: "1px 6px",
            fontSize: "0.9em",
            color: "#bae6fd",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key="{idx}">{part}</React.Fragment>;
  });
}

export default function RaystraMarkdown({ content }: { content: string }) {
  const normalized = content.replace(/\r\n/g, "\n").trim();
  const segments = normalized.split(/(```[\s\S]*?```)/g);

  return (
    <div style={{ display: "grid", gap: 12, fontSize: 15, lineHeight: 1.68, color: "#e2e8f0" }}>
      {segments.map((seg, sIdx) => {
        if (seg.startsWith("```") && seg.endsWith("```")) {
          const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
          return (
            <pre
              key={sIdx}
              style={{
                margin: 0,
                padding: "14px 16px",
                borderRadius: 12,
                background: "rgba(2, 6, 23, 0.92)",
                border: "1px solid rgba(56, 189, 248, 0.28)",
                overflowX: "auto",
                fontSize: 13,
                lineHeight: 1.55,
                color: "#e0f2fe",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
              }}
            >
              <code>{inner}</code>
            </pre>
          );
        }

        const lines = seg.split("\n");
        const blocks: React.ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i].trim();
          if (!line) {
            i++;
            continue;
          }

          // Markdown Table
          if (line.startsWith("|") && line.endsWith("|") && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
            const headers = line.slice(1, -1).split("|").map((c) => c.trim());
            i += 2;
            const rows: string[][] = [];
            while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
              rows.push(lines[i].trim().slice(1, -1).split("|").map((c) => c.trim()));
              i++;
            }
            blocks.push(
              <div
                key={`tbl-${sIdx}-${i}`}
                style={{
                  overflowX: "auto",
                  borderRadius: 12,
                  border: "1px solid rgba(148, 163, 184, 0.22)",
                  background: "rgba(15, 23, 42, 0.72)",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5, textAlign: "left" }}>
                  <thead>
                    <tr style={{ background: "rgba(56, 189, 248, 0.12)", borderBottom: "1px solid rgba(148, 163, 184, 0.24)" }}>
                      {headers.map((h, hIdx) => (
                        <th key={hIdx} style={{ padding: "10px 12px", color: "#f8fafc", fontWeight: 700 }}>
                          {renderInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, rIdx) => (
                      <tr key={rIdx} style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.12)" }}>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} style={{ padding: "9px 12px", color: "#cbd5e1", verticalAlign: "top" }}>
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          // Headings
          if (line.startsWith("### ")) {
            blocks.push(
              <h4 key={`h4-${sIdx}-${i}`} style={{ margin: "6px 0 0", fontSize: 16, fontWeight: 700, color: "#bae6fd" }}>
                {renderInline(line.slice(4))}
              </h4>
            );
            i++;
            continue;
          }
          if (line.startsWith("## ")) {
            blocks.push(
              <h3 key={`h3-${sIdx}-${i}`} style={{ margin: "8px 0 0", fontSize: 18, fontWeight: 800, color: "#f8fafc" }}>
                {renderInline(line.slice(3))}
              </h3>
            );
            i++;
            continue;
          }
          if (line.startsWith("# ")) {
            blocks.push(
              <h2 key={`h2-${sIdx}-${i}`} style={{ margin: "8px 0 0", fontSize: 20, fontWeight: 800, color: "#dfc27b" }}>
                {renderInline(line.slice(2))}
              </h2>
            );
            i++;
            continue;
          }

          // Bullet list
          if (/^[-*•]\s+/.test(line)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
              i++;
            }
            blocks.push(
              <ul key={`ul-${sIdx}-${i}`} style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
                {items.map((it, idx) => (
                  <li key={idx} style={{ color: "#e2e8f0" }}>
                    {renderInline(it)}
                  </li>
                ))}
              </ul>
            );
            continue;
          }

          // Numbered list
          if (/^\d+\.\s+/.test(line)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
              i++;
            }
            blocks.push(
              <ol key={`ol-${sIdx}-${i}`} style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 6 }}>
                {items.map((it, idx) => (
                  <li key={idx} style={{ color: "#e2e8f0" }}>
                    {renderInline(it)}
                  </li>
                ))}
              </ol>
            );
            continue;
          }

          // Paragraph
          blocks.push(
            <p key={`p-${sIdx}-${i}`} style={{ margin: 0, color: "#e2e8f0" }}>
              {renderInline(line)}
            </p>
          );
          i++;
        }

        return <React.Fragment key={sIdx}>{blocks}</React.Fragment>;
      })}
    </div>
  );
}