"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { KitCard } from "@/components/orbat/kits/kit-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { requestJson } from "@/lib/client/request-json";
import type { KitsResponse, MosKit } from "@/lib/kits/types";
import type { SrCapabilities } from "@/lib/sr-settings/types";
import { toast } from "@/lib/toast";

type KitListBoardProps = {
  initialKits: MosKit[];
};

type VariantForm = {
  key: string;
  id?: string;
  displayName: string;
  aceCopy: string;
};

type KitForm = {
  id?: string;
  displayName: string;
  description: string;
  availableTo: string;
  cerReq: string;
  variants: VariantForm[];
};

type CapabilitiesResponse = SrCapabilities & { ok: boolean; message?: string };

const EMPTY_FORM: KitForm = {
  displayName: "",
  description: "",
  availableTo: "",
  cerReq: "",
  variants: [],
};

function newKey(): string {
  return crypto.randomUUID();
}

function newVariant(): VariantForm {
  return {
    key: newKey(),
    displayName: "Standard",
    aceCopy: "",
  };
}

function kitToForm(kit?: MosKit): KitForm {
  if (!kit) {
    return {
      ...EMPTY_FORM,
      variants: [newVariant()],
    };
  }

  return {
    id: kit.id,
    displayName: kit.displayName,
    description: kit.description,
    availableTo: kit.availableTo,
    cerReq: kit.cerReq,
    variants:
      kit.variants.length > 0
        ? kit.variants.map((variant) => ({
            key: variant.id,
            id: variant.id,
            displayName: variant.displayName,
            aceCopy: variant.aceCopy,
          }))
        : [newVariant()],
  };
}

function formToPayload(form: KitForm) {
  return {
    id: form.id,
    displayName: form.displayName,
    description: form.description,
    availableTo: form.availableTo,
    cerReq: form.cerReq,
    variants: form.variants.map((variant) => ({
      id: variant.id,
      displayName: variant.displayName,
      aceCopy: variant.aceCopy,
    })),
  };
}

export function KitListBoard({ initialKits }: KitListBoardProps) {
  const [kits, setKits] = useState(initialKits);
  const [capabilities, setCapabilities] = useState<SrCapabilities | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<KitForm>(() => kitToForm());

  const canEdit = Boolean(capabilities?.canEditMosKits);
  const editing = Boolean(form.id);
  const sortedKits = useMemo(
    () => [...kits].sort((a, b) => a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName)),
    [kits],
  );

  async function refreshKits() {
    const data = await requestJson<KitsResponse>("/api/kits");
    setKits(data.kits ?? []);
  }

  useEffect(() => {
    requestJson<CapabilitiesResponse>("/api/sr-settings/capabilities")
      .then((data) => setCapabilities(data))
      .catch(() => setCapabilities(null));
  }, []);

  function openCreateDialog() {
    setForm(kitToForm());
    setDialogOpen(true);
  }

  function openEditDialog(kit: MosKit) {
    setForm(kitToForm(kit));
    setDialogOpen(true);
  }

  function updateVariant(index: number, patch: Partial<VariantForm>) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, ...patch } : variant,
      ),
    }));
  }

  function moveVariant(index: number, direction: -1 | 1) {
    setForm((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.variants.length) return current;
      const variants = [...current.variants];
      const [moved] = variants.splice(index, 1);
      variants.splice(target, 0, moved);
      return { ...current, variants };
    });
  }

  function removeVariant(index: number) {
    setForm((current) => {
      if (current.variants.length <= 1) return current;
      return {
        ...current,
        variants: current.variants.filter((_, variantIndex) => variantIndex !== index),
      };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await requestJson<KitsResponse>("/api/kits", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formToPayload(form)),
      });
      if (!response.kit) throw new Error("Missing kit response");
      await refreshKits();
      setDialogOpen(false);
      toast.success(editing ? "MOS kit updated." : "MOS kit created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save MOS kit");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(kit: MosKit) {
    if (!window.confirm(`Delete ${kit.displayName}? This also removes its weapon variants.`)) {
      return;
    }

    setLoading(true);
    try {
      await requestJson<KitsResponse>("/api/kits", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: kit.id }),
      });
      await refreshKits();
      toast.success("MOS kit deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete MOS kit");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {kits.length === 0
            ? "No MOS kits have been added yet."
            : `${kits.length} MOS kit${kits.length === 1 ? "" : "s"} available.`}
        </p>
        {canEdit ? (
          <Button type="button" onClick={openCreateDialog}>
            <PlusIcon />
            Create Kit
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Updating kit list...
        </div>
      ) : null}

      {sortedKits.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {sortedKits.map((kit) => (
            <KitCard
              key={kit.id}
              kit={kit}
              canEdit={canEdit}
              onEdit={openEditDialog}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
          MOS kits will appear here once an editor creates them.
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <form onSubmit={handleSubmit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit MOS Kit" : "Create MOS Kit"}</DialogTitle>
              <DialogDescription>
                Add the shared MOS details, then create one or more weapon variants with
                their own ACE copy strings.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="kit-display-name">Display Name</Label>
                <Input
                  id="kit-display-name"
                  value={form.displayName}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, displayName: event.target.value }))
                  }
                  placeholder="Rifleman"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="kit-available-to">Available To</Label>
                <Input
                  id="kit-available-to"
                  value={form.availableTo}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, availableTo: event.target.value }))
                  }
                  placeholder="All infantry"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="kit-description">Purpose of Role</Label>
              <Textarea
                id="kit-description"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                placeholder="Short role description..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="kit-certifications">Certifications / Restrictions</Label>
              <Textarea
                id="kit-certifications"
                value={form.cerReq}
                onChange={(event) =>
                  setForm((current) => ({ ...current, cerReq: event.target.value }))
                }
                placeholder="Required training, restrictions, or notes..."
                rows={2}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label>Weapon Variants</Label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      variants: [...current.variants, newVariant()],
                    }))
                  }
                >
                  <PlusIcon />
                  Add Variant
                </Button>
              </div>

              {form.variants.map((variant, index) => (
                <div key={variant.key} className="grid gap-3 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-medium">Variant {index + 1}</div>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => moveVariant(index, -1)}
                        disabled={index === 0}
                        aria-label="Move variant up"
                      >
                        <ArrowUpIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => moveVariant(index, 1)}
                        disabled={index === form.variants.length - 1}
                        aria-label="Move variant down"
                      >
                        <ArrowDownIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeVariant(index)}
                        disabled={form.variants.length <= 1}
                        aria-label="Remove variant"
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`variant-${variant.key}-name`}>Display Name</Label>
                    <Input
                      id={`variant-${variant.key}-name`}
                      value={variant.displayName}
                      onChange={(event) =>
                        updateVariant(index, { displayName: event.target.value })
                      }
                      placeholder="Standard"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`variant-${variant.key}-ace`}>ACE Copy</Label>
                    <Textarea
                      id={`variant-${variant.key}-ace`}
                      value={variant.aceCopy}
                      onChange={(event) => updateVariant(index, { aceCopy: event.target.value })}
                      placeholder="ACE loadout code..."
                      rows={4}
                      required
                    />
                  </div>
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Kit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
