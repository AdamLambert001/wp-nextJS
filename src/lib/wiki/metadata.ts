import type { Metadata } from "next";
import { siteConfig } from "@/lib/site-config";

type WikiMetadataInput = {
  title: string;
  summary?: string | null;
  coverImageUrl?: string | null;
  fallbackDescription: string;
};

export function buildWikiMetadata({
  title,
  summary,
  coverImageUrl,
  fallbackDescription,
}: WikiMetadataInput): Metadata {
  const cleanTitle = title.trim() || "Wiki";
  const description = summary?.trim() || fallbackDescription;
  const images = coverImageUrl?.trim() ? [{ url: coverImageUrl.trim() }] : undefined;

  return {
    title: `${cleanTitle} — Wiki — ${siteConfig.siteTitle}`,
    description,
    openGraph: {
      title: cleanTitle,
      description,
      type: "article",
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: cleanTitle,
      description,
      images,
    },
  };
}

export function restrictedWikiMetadata(): Metadata {
  return {
    title: `Wiki — ${siteConfig.siteTitle}`,
    description: "This wiki page does not exist or you do not have permission to view it.",
  };
}
