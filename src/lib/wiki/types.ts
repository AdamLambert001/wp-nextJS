import type { RichTextHeading } from "@/lib/rich-text/sanitize";
import type { WikiAccessRole } from "@/lib/wiki/access";

export type WikiDocument = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bodyHtml: string;
  coverImageUrl: string;
  requiredRole: WikiAccessRole;
  needsReview: boolean;
  authorName: string;
  updatedByName: string;
  viewCount: number;
  sortOrder: number;
  updatedAt: string | null;
  headings?: RichTextHeading[];
};

export type WikiSection = {
  id: string;
  title: string;
  slug: string;
  sortOrder: number;
  documents: WikiDocument[];
};

export type WikiCategory = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bodyHtml: string;
  coverImageUrl: string;
  requiredRole: WikiAccessRole;
  sortOrder: number;
  headings?: RichTextHeading[];
  sections: WikiSection[];
};

export type WikiTree = {
  categories: WikiCategory[];
};

export type WikiDocumentPageData = {
  tree: WikiTree;
  document: WikiDocument | null;
  canEdit: boolean;
};
