import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { VaultProvider } from "@/components/VaultProvider";
import { getIndex } from "@/lib/content";
import { OG, SITE_URL } from "@/lib/formats";
import { PREFS_KEY } from "@/lib/store";
import "./globals.css";

// next/font downloads the files at build time and serves them from this site: no request to Google at runtime.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "AI Vault", template: "%s · AI Vault" },
  description: "Prompts, skills, commands, workflows and evals for Claude Code, Codex and any LLM. Search, fill in the blanks and copy. Runs in your browser.",
  applicationName: "AI Vault",
  appleWebApp: { title: "AI Vault" },
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" }, apple: "/apple-touch-icon.png" },
  openGraph: OG,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#16142a" },
  ],
};

/** Sets the theme and sidebar classes before first paint, so nothing flashes or jumps. */
const THEME_SCRIPT = `try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(PREFS_KEY)})||"{}"),t=p.theme==="light"||p.theme==="dark"?p.theme:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"),r=document.documentElement;if(t==="dark")r.classList.add("dark");if(p.highContrast===undefined?matchMedia("(prefers-contrast: more)").matches:p.highContrast===true)r.classList.add("high-contrast");if(p.sidebar===false)r.classList.add("nav-hidden");r.style.colorScheme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const index = getIndex();
  return (
    <html lang="en" data-facet="violet" className={`${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <VaultProvider index={index}>
          <AppShell>{children}</AppShell>
        </VaultProvider>
      </body>
    </html>
  );
}
