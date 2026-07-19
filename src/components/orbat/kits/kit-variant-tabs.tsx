"use client";

import { useState } from "react";
import { CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/motion-tabs";
import { toast } from "@/lib/toast";
import type { MosKitUniversalNote, MosKitVariant } from "@/lib/kits/types";

type KitVariantTabsProps = {
  variants: MosKitVariant[];
  universalNotes: string;
  universalNoteRows: MosKitUniversalNote[];
};

async function copyAceLoadout(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("ACE loadout copied.");
  } catch {
    toast.error("Failed to copy ACE loadout.");
  }
}

function NotesBlock({ title, value }: { title: string; value: string }) {
  const note = value.trim();
  if (!note) return null;

  return (
    <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <div className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{note}</div>
    </div>
  );
}

function UniversalNotesTable({ rows }: { rows: MosKitUniversalNote[] }) {
  if (rows.length === 0) return null;

  return (
    <div className="overflow-x-auto rounded-lg border border-border/70">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="w-1/4 border-r border-border/70 px-3 py-2 font-medium">
              Subtype
            </th>
            <th className="w-2/5 border-r border-border/70 px-3 py-2 font-medium">
              What&apos;s allowed
            </th>
            <th className="px-3 py-2 font-medium">Notes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border/70 align-top">
              <td className="border-r border-border/70 px-3 py-2 font-medium">
                {row.subtype || "-"}
              </td>
              <td className="whitespace-pre-wrap border-r border-border/70 px-3 py-2">
                {row.allowedItems || "-"}
              </td>
              <td className="whitespace-pre-wrap px-3 py-2 text-muted-foreground">
                {row.notes || "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function KitVariantTabs({
  variants,
  universalNotes,
  universalNoteRows,
}: KitVariantTabsProps) {
  const [activeVariantId, setActiveVariantId] = useState(variants[0]?.id ?? "");
  const activeVariant =
    variants.find((variant) => variant.id === activeVariantId) ?? variants[0];
  const hasNotes = Boolean(
    universalNoteRows.length > 0 || universalNotes.trim() || activeVariant?.notes.trim(),
  );

  if (variants.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
        No weapon variants have been added yet.
      </div>
    );
  }

  return (
    <Tabs
      value={activeVariant.id}
      onValueChange={setActiveVariantId}
      className="gap-3"
    >
      <div className="max-w-full overflow-x-auto pb-1">
        <TabsList className="h-auto min-w-max flex-nowrap justify-start">
          {variants.map((variant) => (
            <TabsTrigger
              key={variant.id}
              value={variant.id}
              className="min-h-8 shrink-0"
            >
              {variant.displayName}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <div className="w-full rounded-lg border border-border/80 bg-background/60 p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Weapon Variant
            </div>
            <div className="truncate font-medium">{activeVariant.displayName}</div>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0"
            onClick={() => copyAceLoadout(activeVariant.aceCopy)}
            disabled={!activeVariant.aceCopy}
          >
            <CopyIcon />
            Copy ACE
          </Button>
        </div>
        <div className="mt-3 grid gap-3">
          {activeVariant.equipment.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-border/70">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="w-1/3 border-r border-border/70 px-3 py-2 font-medium">
                      Slot
                    </th>
                    <th className="px-3 py-2 font-medium">Allowed item(s)</th>
                  </tr>
                </thead>
                <tbody>
                  {activeVariant.equipment.map((item) => (
                    <tr key={item.id} className="border-t border-border/70 align-top">
                      <td className="border-r border-border/70 px-3 py-2 font-medium">
                        {item.slot || "-"}
                      </td>
                      <td className="whitespace-pre-wrap px-3 py-2">
                        {item.allowedItems || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
              No equipment table has been added for this variant.
            </div>
          )}
          {hasNotes ? (
            <div className="grid gap-3">
              <UniversalNotesTable rows={universalNoteRows} />
              {universalNoteRows.length === 0 ? (
                <NotesBlock title="Universal Notes" value={universalNotes} />
              ) : null}
              <NotesBlock title="Variant Notes" value={activeVariant.notes} />
            </div>
          ) : null}
        </div>
      </div>
    </Tabs>
  );
}
