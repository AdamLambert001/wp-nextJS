import type { Metadata } from "next";
import { siteConfig } from "@/lib/site-config";

type WikiMetadataInput = {
  title: string;
  categoryTitle?: string | null;
  summary?: string | null;
  coverImageUrl?: string | null;
  fallbackDescription: string;
};

export function buildWikiMetadata({
  title,
  categoryTitle,
  summary,
  coverImageUrl,
  fallbackDescription,
}: WikiMetadataInput): Metadata {
  const cleanTitle = title.trim() || "Wiki";
  const cleanCategoryTitle = categoryTitle?.trim();
  const fullTitle = cleanCategoryTitle
    ? `${siteConfig.siteTitle} - ${cleanCategoryTitle} - ${cleanTitle}`
    : `${cleanTitle} — Wiki — ${siteConfig.siteTitle}`;
  const description = summary?.trim() || fallbackDescription;
  const images = coverImageUrl?.trim() ? [{ url: coverImageUrl.trim() }] : undefined;

  return {
    title: fullTitle,
    description,
    openGraph: {
      title: fullTitle,
      description,
      type: "article",
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: fullTitle,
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
