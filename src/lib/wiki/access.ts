import type { AccessContext } from "@/lib/rbac/types";
import { effectiveSrAdmin } from "@/lib/sr-settings/permissions";

export const WikiAccessRole = {
  PUBLIC: "public",
  ADMIN: "admin",
  ZEUS: "zeus",
  SQUAD_LEADER: "squad_leader",
  TRAINER: "trainer",
  RECRUITER: "recruiter",
} as const;

export type WikiAccessRole = (typeof WikiAccessRole)[keyof typeof WikiAccessRole];

export const WIKI_ACCESS_ROLE_OPTIONS: readonly {
  value: WikiAccessRole;
  label: string;
  description: string;
}[] = [
  {
    value: WikiAccessRole.PUBLIC,
    label: "Public",
    description: "Visible to everyone.",
  },
  {
    value: WikiAccessRole.ADMIN,
    label: "Admin only",
    description: "Visible to panel admins and SR admins.",
  },
  {
    value: WikiAccessRole.ZEUS,
    label: "Zeus",
    description: "Visible to Zeus users and admins.",
  },
  {
    value: WikiAccessRole.SQUAD_LEADER,
    label: "Squad Leader",
    description: "Visible to squad leaders, team leads, trainers, and admins.",
  },
  {
    value: WikiAccessRole.TRAINER,
    label: "Trainer",
    description: "Visible to trainers and admins.",
  },
  {
    value: WikiAccessRole.RECRUITER,
    label: "Recruiter",
    description: "Visible to recruiters and admins.",
  },
] as const;

const WIKI_ACCESS_ROLE_SET = new Set<string>(
  WIKI_ACCESS_ROLE_OPTIONS.map((option) => option.value),
);

export function normalizeWikiAccessRole(value: unknown): WikiAccessRole {
  return typeof value === "string" && WIKI_ACCESS_ROLE_SET.has(value)
    ? (value as WikiAccessRole)
    : WikiAccessRole.PUBLIC;
}

export function canViewWikiRole(access: AccessContext, requiredRole: string): boolean {
  const role = normalizeWikiAccessRole(requiredRole);
  if (role === WikiAccessRole.PUBLIC) return true;
  if (!access.authenticated) return false;
  if (effectiveSrAdmin(access.flags)) return true;

  switch (role) {
    case WikiAccessRole.ADMIN:
      return false;
    case WikiAccessRole.ZEUS:
      return access.flags.srZeus;
    case WikiAccessRole.SQUAD_LEADER:
      return access.flags.srSquadLeader || access.flags.srTrainer;
    case WikiAccessRole.TRAINER:
      return access.flags.srTrainer;
    case WikiAccessRole.RECRUITER:
      return access.flags.srRecruiter;
    default:
      return true;
  }
}
