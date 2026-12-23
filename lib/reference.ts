import type { ReferenceData } from "./types";

/** Renders a reference page as Markdown, for Copy, Download and search. */
export function referenceToMarkdown(title: string, data: ReferenceData): string {
  const out: string[] = [`# ${title}`, ""];
  if (data.intro) out.push(data.intro, "");
  for (const sec of data.sections) {
    if (sec.variant === "text") {
      if (sec.title) out.push(`## ${sec.title}`, "");
      out.push(sec.content, "");
      continue;
    }
    out.push(`## ${sec.title}`, "");
    if (sec.description) out.push(sec.description, "");
    switch (sec.variant) {
      case "commands":
        for (const c of sec.items) {
          out.push(`- \`${c.cmd}\`${c.badge ? ` (${c.badge})` : ""}: ${c.desc}`);
          if (c.example) out.push(`  - Example: \`${c.example}\``);
        }
        break;
      case "shortcuts":
        for (const s of sec.items) out.push(`- ${s.keys.map((k) => `\`${k}\``).join(" + ")}: ${s.action}${s.note ? ` (${s.note})` : ""}`);
        break;
      case "code":
        out.push("```" + sec.language, sec.code, "```");
        if (sec.note) out.push("", sec.note);
        break;
      case "table":
        out.push(`| ${sec.columns.join(" | ")} |`, `| ${sec.columns.map(() => "---").join(" | ")} |`);
        for (const row of sec.rows) out.push(`| ${row.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`);
        break;
      case "steps":
        sec.items.forEach((s, i) => out.push(`${i + 1}. **${s.title}**: ${s.body}`));
        break;
      case "tips":
        for (const t of sec.items) out.push(`- **${t.title}**: ${t.body}`);
        break;
      case "cards":
        for (const c of sec.items) out.push(`- **${c.title}**${c.subtitle ? ` (${c.subtitle})` : ""}: ${c.body}`);
        break;
    }
    out.push("");
  }
  if (data.sources?.length) {
    out.push("## Sources", "", ...data.sources.map((s) => `- [${s.title}](${s.url})`));
    if (data.checked) out.push("", `Checked on ${data.checked}.`);
  }
  return out.join("\n").trimEnd() + "\n";
}
