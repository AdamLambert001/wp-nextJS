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
import type { MosKitVariant } from "@/lib/kits/types";

type KitVariantTabsProps = {
  variants: MosKitVariant[];
};

async function copyAceLoadout(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("ACE loadout copied.");
  } catch {
    toast.error("Failed to copy ACE loadout.");
  }
}

export function KitVariantTabs({ variants }: KitVariantTabsProps) {
  const [activeVariantId, setActiveVariantId] = useState(variants[0]?.id ?? "");
  const activeVariant =
    variants.find((variant) => variant.id === activeVariantId) ?? variants[0];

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
      </div>
    </Tabs>
  );
}
