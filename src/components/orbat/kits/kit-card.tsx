"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KitVariantTabs } from "@/components/orbat/kits/kit-variant-tabs";
import type { MosKit } from "@/lib/kits/types";

type KitCardProps = {
  kit: MosKit;
  canEdit: boolean;
  onEdit: (kit: MosKit) => void;
  onDelete: (kit: MosKit) => void;
};

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/40 p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 whitespace-pre-wrap text-sm">{value || "-"}</div>
    </div>
  );
}

export function KitCard({ kit, canEdit, onEdit, onDelete }: KitCardProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-lg">{kit.displayName}</CardTitle>
        <CardDescription>{kit.variants.length} weapon variant(s)</CardDescription>
        {canEdit ? (
          <CardAction className="flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(kit)}
              aria-label={`Edit ${kit.displayName}`}
            >
              <PencilIcon />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(kit)}
              aria-label={`Delete ${kit.displayName}`}
            >
              <Trash2Icon />
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4">
        <InfoBlock label="Available To" value={kit.availableTo} />
        <InfoBlock label="Purpose of Role" value={kit.description} />
        <InfoBlock label="Certifications / Restrictions" value={kit.cerReq} />
        <KitVariantTabs
          variants={kit.variants}
          universalNotes={kit.universalNotes}
          universalNoteRows={kit.universalNoteRows}
        />
      </CardContent>
    </Card>
  );
}
