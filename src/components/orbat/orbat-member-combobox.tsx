"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ORBAT_SLOT_OPEN_ID } from "@/lib/orbat/constants";
import { memberSearchHaystack, resolveOrbatDisplayName } from "@/lib/orbat/display";
import type { OrbatMemberOption, OrbatUserSummary } from "@/lib/orbat/types";
import { ChevronsUpDown } from "lucide-react";

type MemberChoice = {
  value: string;
  label: string;
  hay: string;
};

type OrbatMemberComboboxProps = {
  value: string;
  members: OrbatMemberOption[];
  usersById?: Record<string, OrbatUserSummary>;
  onChange: (value: string) => void;
  disabled?: boolean;
};

function buildChoices(
  members: OrbatMemberOption[],
  usersById: Record<string, OrbatUserSummary>,
  currentValue: string,
): MemberChoice[] {
  const choices: MemberChoice[] = [
    {
      value: ORBAT_SLOT_OPEN_ID,
      label: "Unassigned (OPEN)",
      hay: "unassigned open vacant",
    },
    { value: "", label: "Closed", hay: "closed empty" },
  ];
  const seen = new Set([ORBAT_SLOT_OPEN_ID, ""]);

  for (const member of members) {
    const id = String(member.id ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const label = resolveOrbatDisplayName(member);
    choices.push({
      value: id,
      label,
      hay: `${memberSearchHaystack({
        id,
        displayName: member.displayName,
        firstName: member.firstName,
        lastName: member.lastName,
        rank: member.rank,
      })} ${id}`.toLowerCase(),
    });
  }

  const current = String(currentValue ?? "").trim();
  if (current && current !== ORBAT_SLOT_OPEN_ID && !seen.has(current)) {
    const cached = usersById[current];
    choices.push({
      value: current,
      label: cached ? resolveOrbatDisplayName(cached) : "",
      hay: cached
        ? memberSearchHaystack(cached).toLowerCase()
        : current.toLowerCase(),
    });
  }

  return choices;
}

function labelForValue(value: string, choices: MemberChoice[]): string {
  const match = choices.find((choice) => choice.value === value);
  return match?.label ?? "";
}

export function OrbatMemberCombobox({
  value,
  members,
  usersById = {},
  onChange,
  disabled = false,
}: OrbatMemberComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const choices = useMemo(
    () => buildChoices(members, usersById, value),
    [members, usersById, value],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return choices;
    return choices.filter((choice) => choice.hay.includes(needle));
  }, [choices, query]);

  const selectedLabel = labelForValue(value, choices);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }

    requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className="h-8 w-full min-w-[11rem] max-w-[22rem] justify-between font-normal"
          />
        }
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent className="w-[var(--anchor-width)] min-w-[12rem] p-2" align="start">
        <Input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search members…"
          className="mb-2 h-8"
        />
        <div className="max-h-56 overflow-y-auto">
          {filtered.length ? (
            filtered.map((choice) => (
              <button
                key={`${choice.value}:${choice.label}`}
                type="button"
                className="flex w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                onClick={() => {
                  onChange(choice.value);
                  setOpen(false);
                  setQuery("");
                }}
              >
                {choice.label}
              </button>
            ))
          ) : (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">No matches</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
