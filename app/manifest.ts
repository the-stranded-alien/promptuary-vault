import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Promptuary AI Vault",
    short_name: "AI Vault",
    description: "Prompts, skills and commands for Claude Code, Codex and any LLM.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f3fa",
    theme_color: "#581cf9",
    icons: [{ src: "/promptuary-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
