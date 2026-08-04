"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  SearchIcon,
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

type EquipmentForm = {
  key: string;
  id?: string;
  slot: string;
  allowedItems: string;
  notes: string;
};

type UniversalNoteForm = {
  key: string;
  id?: string;
  subtype: string;
  allowedItems: string;
  notes: string;
};

type VariantForm = {
  key: string;
  id?: string;
  displayName: string;
  aceCopy: string;
  notes: string;
  equipment: EquipmentForm[];
};

type KitForm = {
  id?: string;
  displayName: string;
  description: string;
  availableTo: string;
  cerReq: string;
  universalNotes: string;
  universalNoteRows: UniversalNoteForm[];
  variants: VariantForm[];
};

type CapabilitiesResponse = SrCapabilities & { ok: boolean; message?: string };

const EMPTY_FORM: KitForm = {
  displayName: "",
  description: "",
  availableTo: "",
  cerReq: "",
  universalNotes: "",
  universalNoteRows: [],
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
    notes: "",
    equipment: [],
  };
}

function newEquipmentRow(slot = ""): EquipmentForm {
  return {
    key: newKey(),
    slot,
    allowedItems: "",
    notes: "",
  };
}

function newUniversalNoteRow(): UniversalNoteForm {
  return {
    key: newKey(),
    subtype: "",
    allowedItems: "",
    notes: "",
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
    universalNotes: kit.universalNotes,
    universalNoteRows: kit.universalNoteRows.map((row) => ({
      key: row.id,
      id: row.id,
      subtype: row.subtype,
      allowedItems: row.allowedItems,
      notes: row.notes,
    })),
    variants:
      kit.variants.length > 0
        ? kit.variants.map((variant) => ({
            key: variant.id,
            id: variant.id,
            displayName: variant.displayName,
            aceCopy: variant.aceCopy,
            notes: variant.notes,
            equipment: variant.equipment.map((item) => ({
              key: item.id,
              id: item.id,
              slot: item.slot,
              allowedItems: item.allowedItems,
              notes: item.notes,
            })),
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
    universalNotes: form.universalNotes,
    universalNoteRows: form.universalNoteRows.map((row) => ({
      id: row.id,
      subtype: row.subtype,
      allowedItems: row.allowedItems,
      notes: row.notes,
    })),
    variants: form.variants.map((variant) => ({
      id: variant.id,
      displayName: variant.displayName,
      aceCopy: variant.aceCopy,
      notes: variant.notes,
      equipment: variant.equipment.map((item) => ({
        id: item.id,
        slot: item.slot,
        allowedItems: item.allowedItems,
        notes: item.notes,
      })),
    })),
  };
}

function kitMatchesSearch(kit: MosKit, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;

  const haystack = [
    kit.displayName,
    kit.description,
    kit.availableTo,
    kit.cerReq,
    ...kit.variants.map((variant) => variant.displayName),
    ...kit.variants.flatMap((variant) =>
      variant.equipment.flatMap((item) => [item.slot, item.allowedItems]),
    ),
    ...kit.universalNoteRows.flatMap((row) => [
      row.subtype,
      row.allowedItems,
      row.notes,
    ]),
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(normalized);
}

export function KitListBoard({ initialKits }: KitListBoardProps) {
  const [kits, setKits] = useState(initialKits);
  const [capabilities, setCapabilities] = useState<SrCapabilities | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [form, setForm] = useState<KitForm>(() => kitToForm());

  const canEdit = Boolean(capabilities?.canEditMosKits);
  const editing = Boolean(form.id);
  const sortedKits = useMemo(
    () => [...kits].sort((a, b) => a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName)),
    [kits],
  );
  const filteredKits = useMemo(
    () => sortedKits.filter((kit) => kitMatchesSearch(kit, searchQuery)),
    [sortedKits, searchQuery],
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

  function updateUniversalNote(index: number, patch: Partial<UniversalNoteForm>) {
    setForm((current) => ({
      ...current,
      universalNoteRows: current.universalNoteRows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    }));
  }

  function addUniversalNoteRow() {
    setForm((current) => ({
      ...current,
      universalNoteRows: [...current.universalNoteRows, newUniversalNoteRow()],
    }));
  }

  function moveUniversalNoteRow(index: number, direction: -1 | 1) {
    setForm((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.universalNoteRows.length) return current;
      const universalNoteRows = [...current.universalNoteRows];
      const [moved] = universalNoteRows.splice(index, 1);
      universalNoteRows.splice(target, 0, moved);
      return { ...current, universalNoteRows };
    });
  }

  function removeUniversalNoteRow(index: number) {
    setForm((current) => ({
      ...current,
      universalNoteRows: current.universalNoteRows.filter(
        (_, rowIndex) => rowIndex !== index,
      ),
    }));
  }

  function updateEquipment(
    variantIndex: number,
    itemIndex: number,
    patch: Partial<EquipmentForm>,
  ) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, currentVariantIndex) => {
        if (currentVariantIndex !== variantIndex) return variant;
        return {
          ...variant,
          equipment: variant.equipment.map((item, currentItemIndex) =>
            currentItemIndex === itemIndex ? { ...item, ...patch } : item,
          ),
        };
      }),
    }));
  }

  function addEquipmentRow(variantIndex: number) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, currentVariantIndex) =>
        currentVariantIndex === variantIndex
          ? { ...variant, equipment: [...variant.equipment, newEquipmentRow()] }
          : variant,
      ),
    }));
  }

  function moveEquipmentRow(variantIndex: number, itemIndex: number, direction: -1 | 1) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, currentVariantIndex) => {
        if (currentVariantIndex !== variantIndex) return variant;
        const target = itemIndex + direction;
        if (target < 0 || target >= variant.equipment.length) return variant;
        const equipment = [...variant.equipment];
        const [moved] = equipment.splice(itemIndex, 1);
        equipment.splice(target, 0, moved);
        return { ...variant, equipment };
      }),
    }));
  }

  function removeEquipmentRow(variantIndex: number, itemIndex: number) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, currentVariantIndex) =>
        currentVariantIndex === variantIndex
          ? {
              ...variant,
              equipment: variant.equipment.filter(
                (_, currentItemIndex) => currentItemIndex !== itemIndex,
              ),
            }
          : variant,
      ),
    }));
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
            : searchQuery.trim()
              ? `${filteredKits.length} of ${kits.length} MOS kit${kits.length === 1 ? "" : "s"} shown.`
              : `${kits.length} MOS kit${kits.length === 1 ? "" : "s"} available.`}
        </p>
        {canEdit ? (
          <Button type="button" onClick={openCreateDialog}>
            <PlusIcon />
            Create Kit
          </Button>
        ) : null}
      </div>

      <div className="relative mb-6">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search kits, variants, slots, or notes..."
          className="pl-9"
          aria-label="Search MOS kits"
        />
      </div>

      {loading ? (
        <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Updating kit list...
        </div>
      ) : null}

      {filteredKits.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {filteredKits.map((kit) => (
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
          {kits.length === 0
            ? "MOS kits will appear here once an editor creates them."
            : "No kits match your search."}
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

            <div className="space-y-3 rounded-lg border border-border/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">Universal Notes</div>
                  <div className="text-xs text-muted-foreground">
                    Shared rows shown for every weapon variant.
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addUniversalNoteRow}
                >
                  <PlusIcon />
                  Add Note
                </Button>
              </div>
              {form.universalNoteRows.length > 0 ? (
                <div className="grid gap-3">
                  {form.universalNoteRows.map((row, rowIndex) => (
                    <div
                      key={row.key}
                      className="grid gap-3 rounded-lg border border-border/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Universal Note {rowIndex + 1}
                        </div>
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => moveUniversalNoteRow(rowIndex, -1)}
                            disabled={rowIndex === 0}
                            aria-label="Move universal note up"
                          >
                            <ArrowUpIcon />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => moveUniversalNoteRow(rowIndex, 1)}
                            disabled={rowIndex === form.universalNoteRows.length - 1}
                            aria-label="Move universal note down"
                          >
                            <ArrowDownIcon />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => removeUniversalNoteRow(rowIndex)}
                            aria-label="Remove universal note"
                          >
                            <Trash2Icon />
                          </Button>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-2">
                          <Label htmlFor={`universal-note-${row.key}-subtype`}>
                            Subtype
                          </Label>
                          <Input
                            id={`universal-note-${row.key}-subtype`}
                            value={row.subtype}
                            onChange={(event) =>
                              updateUniversalNote(rowIndex, {
                                subtype: event.target.value,
                              })
                            }
                            placeholder="Sidearm"
                          />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor={`universal-note-${row.key}-allowed`}>
                            What&apos;s allowed
                          </Label>
                          <Textarea
                            id={`universal-note-${row.key}-allowed`}
                            value={row.allowedItems}
                            onChange={(event) =>
                              updateUniversalNote(rowIndex, {
                                allowedItems: event.target.value,
                              })
                            }
                            placeholder="M6C, M6C/S"
                            rows={2}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`universal-note-${row.key}-notes`}>Notes</Label>
                        <Textarea
                          id={`universal-note-${row.key}-notes`}
                          value={row.notes}
                          onChange={(event) =>
                            updateUniversalNote(rowIndex, { notes: event.target.value })
                          }
                          placeholder="Shared notes or restrictions..."
                          rows={2}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                  No universal note rows yet. Add shared subtype, allowed item, and
                  note rows that apply to every weapon variant.
                </div>
              )}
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
                  <div className="space-y-2">
                    <Label htmlFor={`variant-${variant.key}-notes`}>Variant Notes</Label>
                    <Textarea
                      id={`variant-${variant.key}-notes`}
                      value={variant.notes}
                      onChange={(event) =>
                        updateVariant(index, { notes: event.target.value })
                      }
                      placeholder="Notes specific to this weapon variant..."
                      rows={3}
                    />
                  </div>
                  <div className="space-y-3 rounded-lg border border-border/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">Equipment Table</div>
                        <div className="text-xs text-muted-foreground">
                          Rows shown in this weapon variant&apos;s compact table.
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => addEquipmentRow(index)}
                      >
                        <PlusIcon />
                        Add Row
                      </Button>
                    </div>
                    {variant.equipment.length > 0 ? (
                      <div className="grid gap-3">
                        {variant.equipment.map((item, itemIndex) => (
                          <div
                            key={item.key}
                            className="grid gap-3 rounded-lg border border-border/70 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Row {itemIndex + 1}
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => moveEquipmentRow(index, itemIndex, -1)}
                                  disabled={itemIndex === 0}
                                  aria-label="Move equipment row up"
                                >
                                  <ArrowUpIcon />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => moveEquipmentRow(index, itemIndex, 1)}
                                  disabled={itemIndex === variant.equipment.length - 1}
                                  aria-label="Move equipment row down"
                                >
                                  <ArrowDownIcon />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => removeEquipmentRow(index, itemIndex)}
                                  aria-label="Remove equipment row"
                                >
                                  <Trash2Icon />
                                </Button>
                              </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-3">
                              <div className="space-y-2">
                                <Label htmlFor={`equipment-${item.key}-slot`}>Slot</Label>
                                <Input
                                  id={`equipment-${item.key}-slot`}
                                  value={item.slot}
                                  onChange={(event) =>
                                    updateEquipment(index, itemIndex, {
                                      slot: event.target.value,
                                    })
                                  }
                                  placeholder="Helmet"
                                />
                              </div>
                              <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor={`equipment-${item.key}-allowed`}>
                                  Allowed item(s)
                                </Label>
                                <Textarea
                                  id={`equipment-${item.key}-allowed`}
                                  value={item.allowedItems}
                                  onChange={(event) =>
                                    updateEquipment(index, itemIndex, {
                                      allowedItems: event.target.value,
                                    })
                                  }
                                  placeholder="CH252D Helmet Basic"
                                  rows={2}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                        No equipment rows yet. Add rows for helmet, vest, primary weapon,
                        radio, GPS, or any other kit slots you want to show.
                      </div>
                    )}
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
