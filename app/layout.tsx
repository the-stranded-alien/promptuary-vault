import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { VaultProvider } from "@/components/VaultProvider";
import { getIndex } from "@/lib/content";
import { SITE_URL } from "@/lib/formats";
import { PREFS_KEY } from "@/lib/store";
import "./globals.css";

// next/font downloads the files at build time and serves them from this site: no request to Google at runtime.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Promptuary AI Vault", template: "%s · Promptuary AI Vault" },
  description: "Prompts, skills, commands, workflows and evals for Claude Code, Codex and any LLM. Search, fill in the blanks and copy. Runs in your browser.",
  applicationName: "Promptuary AI Vault",
  openGraph: { siteName: "Promptuary AI Vault", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f3fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0c1a" },
  ],
};

/** Sets theme classes before first paint so there's no flash of the wrong theme. */
const THEME_SCRIPT = `try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(PREFS_KEY)})||"{}"),t=p.theme==="light"||p.theme==="dark"?p.theme:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"),r=document.documentElement;if(t==="dark")r.classList.add("dark");if(p.highContrast===true)r.classList.add("high-contrast");r.style.colorScheme=t}catch(e){}
if("serviceWorker"in navigator&&location.hostname!=="localhost")addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})`;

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
