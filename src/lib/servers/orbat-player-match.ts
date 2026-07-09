import { ORBAT_SLOT_OPEN_ID } from "@/lib/orbat/constants";
import { buildUsersById, loadOrbatSettingsFromDb } from "@/lib/orbat/load";
import type { ServerPlayer, ServerPlayerGroup } from "@/lib/servers/types";

type OrbatPlayerAssignment = {
  assignment: string;
  position: string;
  displayName: string;
  firstName: string;
  lastName: string;
  rank: string;
};

const RANK_PREFIX_PATTERN =
  /^(pvt|pv2|pfc|lcpl|cpl|sgt|ssgt|sgtmaj|wo|cwo|lt|2lt|1lt|capt|maj|col|gen)\.?\s+/i;

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(RANK_PREFIX_PATTERN, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function initials(value: string): string {
  return value
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("");
}

function scorePlayerMatch(playerName: string, assignment: OrbatPlayerAssignment): number {
  const player = normalizeName(playerName);
  const display = normalizeName(assignment.displayName);
  const first = normalizeName(assignment.firstName);
  const last = normalizeName(assignment.lastName);

  if (!player) return 0;
  if (display && player === display) return 100;
  if (display && (player.includes(display) || display.includes(player))) return 80;
  if (first && last && player.includes(first) && player.includes(last)) return 75;
  if (last && player.includes(last)) return 60;

  const playerParts = player.split(" ");
  const playerInitials = initials(player);
  if (last && first && player.includes(last) && playerInitials.includes(first[0] ?? "")) {
    return 70;
  }

  if (display) {
    const displayParts = display.split(" ");
    const sharedParts = displayParts.filter((part) => part.length > 2 && playerParts.includes(part));
    if (sharedParts.length > 0) return 40 + sharedParts.length * 5;
  }

  return 0;
}

function matchPlayer(
  playerName: string,
  assignments: OrbatPlayerAssignment[],
): ServerPlayer {
  let best: OrbatPlayerAssignment | null = null;
  let bestScore = 0;

  for (const assignment of assignments) {
    const score = scorePlayerMatch(playerName, assignment);
    if (score > bestScore) {
      best = assignment;
      bestScore = score;
    }
  }

  if (!best || bestScore < 55) {
    return {
      name: playerName,
      matchedName: null,
      assignment: null,
      position: null,
    };
  }

  return {
    name: playerName,
    matchedName: best.displayName || [best.firstName, best.lastName].filter(Boolean).join(" ") || null,
    assignment: best.assignment,
    position: best.position,
  };
}

export async function loadOrbatPlayerAssignments(): Promise<OrbatPlayerAssignment[]> {
  const orbatSettings = await loadOrbatSettingsFromDb();
  const userIds = new Set<string>();

  for (const category of orbatSettings.categories) {
    for (const group of category.groups) {
      for (const row of group.rows) {
        const userId = row.assignedUserId.trim();
        if (userId && userId !== ORBAT_SLOT_OPEN_ID) {
          userIds.add(userId);
        }
      }
    }
  }

  const usersById = await buildUsersById([...userIds]);
  const assignments: OrbatPlayerAssignment[] = [];

  for (const category of orbatSettings.categories) {
    for (const group of category.groups) {
      for (const row of group.rows) {
        const user = usersById[row.assignedUserId];
        if (!user) continue;

        assignments.push({
          assignment: group.title,
          position: row.position,
          displayName: user.displayName || user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          rank: user.rank,
        });
      }
    }
  }

  return assignments;
}

export function groupPlayersByOrbatAssignment(
  playerNames: string[],
  assignments: OrbatPlayerAssignment[],
): ServerPlayerGroup[] {
  const assignmentOrder = new Map<string, number>();
  const positionOrder = new Map<string, number>();
  const groups = new Map<string, Map<string, ServerPlayer[]>>();

  assignments.forEach((assignment, index) => {
    if (!assignmentOrder.has(assignment.assignment)) {
      assignmentOrder.set(assignment.assignment, index);
    }

    const positionKey = `${assignment.assignment}\0${assignment.position}`;
    if (!positionOrder.has(positionKey)) {
      positionOrder.set(positionKey, index);
    }
  });

  for (const playerName of playerNames) {
    const player = matchPlayer(playerName, assignments);
    const assignment = player.assignment ?? "Unmatched";
    const position = player.position ?? "Players";
    const positions = groups.get(assignment) ?? new Map<string, ServerPlayer[]>();

    positions.set(position, [...(positions.get(position) ?? []), player]);
    groups.set(assignment, positions);
  }

  return [...groups.entries()]
    .map(([assignment, positions]) => ({
      assignment,
      positions: [...positions.entries()]
        .map(([position, players]) => ({ position, players }))
        .sort((a, b) => {
          const aOrder =
            positionOrder.get(`${assignment}\0${a.position}`) ?? Number.MAX_SAFE_INTEGER;
          const bOrder =
            positionOrder.get(`${assignment}\0${b.position}`) ?? Number.MAX_SAFE_INTEGER;

          if (aOrder !== bOrder) return aOrder - bOrder;
          return a.position.localeCompare(b.position);
        }),
    }))
    .sort((a, b) => {
      if (a.assignment === "Unmatched") return 1;
      if (b.assignment === "Unmatched") return -1;
      const aOrder = assignmentOrder.get(a.assignment) ?? Number.MAX_SAFE_INTEGER;
      const bOrder = assignmentOrder.get(b.assignment) ?? Number.MAX_SAFE_INTEGER;

      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.assignment.localeCompare(b.assignment);
    });
}
