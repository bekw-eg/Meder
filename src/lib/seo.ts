import type { Metadata } from "next";

// Keep public search results on the main domain, including for preview builds.
export const publicOrigin = "https://meder.kz";
export const publicPaths = ["/", "/demo", "/communicator", "/privacy"] as const;

export function publicMetadata(path: typeof publicPaths[number], title: string, description: string): Metadata {
  const url = publicOrigin + path;
  const social = { title: `${title} · Meder`, description };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...social, url, siteName: "Meder", type: "website" },
    twitter: { ...social, card: "summary_large_image" },
  };
}
