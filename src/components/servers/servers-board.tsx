"use client";

import { type FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import {
  ChevronDownIcon,
  ClipboardListIcon,
  CopyIcon,
  GlobeIcon,
  PencilIcon,
  PlusIcon,
  UsersIcon,
} from "lucide-react";
import {
  addServerAction,
  captureJoinReceiptsAction,
  editServerAction,
  refreshServerStatusAction,
} from "@/app/servers/actions";
import { isWithinReceiptWindow } from "@/lib/servers/receipt-window";
import type { ServerJoinReceiptDay } from "@/lib/servers/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import type { ServerCardData, ServerStatus } from "@/lib/servers/types";
import { cn } from "@/lib/utils";

type ServersBoardProps = {
  initialServers: ServerCardData[];
  canAddServers: boolean;
};

type ServerFormState = {
  name: string;
  address: string;
  port: string;
  category: string;
  description: string;
  receiptsEnabled: boolean;
  receiptsDayOfWeek: string;
  receiptsStartUtc: string;
  receiptsEndUtc: string;
};

const RECEIPT_DAY_OPTIONS = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
] as const;

const DEFAULT_RECEIPT_FORM = {
  receiptsEnabled: false,
  receiptsDayOfWeek: "4",
  receiptsStartUtc: "18:00",
  receiptsEndUtc: "22:00",
} as const;

const RECEIPT_CAPTURE_INTERVAL_MS = 30 * 60 * 1000;

function checkedAtLabel(value: string): string {
  return `${new Date(value).toISOString().slice(11, 19)} UTC`;
}

function playerLabel(status: ServerStatus): string {
  if (status.players === null) {
    return "Unknown";
  }

  if (status.maxPlayers === null) {
    return String(status.players);
  }

  return `${status.players}/${status.maxPlayers}`;
}

function fullAddress(server: ServerCardData): string {
  return `${server.address}:${server.port}`;
}

async function copyAddress(address: string) {
  try {
    await navigator.clipboard.writeText(address);
    toast.success("Server IP copied.");
  } catch {
    toast.error("Failed to copy server IP.");
  }
}

function serverToForm(server: ServerCardData): ServerFormState {
  return {
    name: server.name,
    address: server.address,
    port: String(server.port),
    category: server.category,
    description: server.description,
    receiptsEnabled: server.receiptsEnabled,
    receiptsDayOfWeek: String(server.receiptsDayOfWeek),
    receiptsStartUtc: server.receiptsStartUtc,
    receiptsEndUtc: server.receiptsEndUtc,
  };
}

function formToActionInput(form: ServerFormState) {
  return {
    name: form.name,
    address: form.address,
    port: Number(form.port),
    category: form.category,
    description: form.description,
    receiptsEnabled: form.receiptsEnabled,
    receiptsDayOfWeek: Number(form.receiptsDayOfWeek),
    receiptsStartUtc: form.receiptsStartUtc,
    receiptsEndUtc: form.receiptsEndUtc,
  };
}

function CategoryInput({
  value,
  onChange,
  disabled,
  categories,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  categories: string[];
  id: string;
}) {
  const listId = `${id}-options`;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Category</Label>
      <Input
        id={id}
        list={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Main"
        disabled={disabled}
      />
      <datalist id={listId}>
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
    </div>
  );
}

function ServerCard({
  server,
  canEdit,
  categories,
  onSaved,
  onRefreshed,
}: {
  server: ServerCardData;
  canEdit: boolean;
  categories: string[];
  onSaved: (server: ServerCardData) => void;
  onRefreshed: (data: { status: ServerStatus; joinReceipts: ServerJoinReceiptDay[] }) => void;
}) {
  const [refreshing, startRefresh] = useTransition();
  const [editing, setEditing] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  const [openReceiptDates, setOpenReceiptDates] = useState<Set<string>>(() => new Set());
  const status = server.status;
  const address = fullAddress(server);
  const hasPlayerGroups = status.playerGroups.length > 0;

  function toggleReceiptDate(date: string) {
    setOpenReceiptDates((current) => {
      const next = new Set(current);
      if (next.has(date)) {
        next.delete(date);
      } else {
        next.add(date);
      }
      return next;
    });
  }

  function handleRefresh() {
    startRefresh(async () => {
      const result = await refreshServerStatusAction(server.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      onRefreshed(result.data);
    });
  }

  return (
    <Card
      className={cn(
        "bg-background/95",
        status.online
          ? "bg-[linear-gradient(90deg,rgba(34,197,94,0.18),rgba(34,197,94,0.05)_38%,transparent)]"
          : "bg-[linear-gradient(90deg,rgba(239,68,68,0.18),rgba(239,68,68,0.05)_38%,transparent)]",
      )}
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <CardTitle className="truncate">{server.name}</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <CardDescription>{address}</CardDescription>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => void copyAddress(address)}
                aria-label={`Copy ${address}`}
              >
                <CopyIcon />
              </Button>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                status.online
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/40 bg-red-500/10 text-red-300",
              )}
            >
              <GlobeIcon />
              {status.online ? "Online" : "Offline"}
            </Badge>
            {canEdit ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditing(true)}
              >
                <PencilIcon />
                Edit
              </Button>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {server.description ? (
          <p className="text-sm leading-relaxed text-muted-foreground">{server.description}</p>
        ) : null}

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-muted-foreground">Players</p>
            <p className="mt-1 text-lg font-semibold">{playerLabel(status)}</p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-muted-foreground">Ping</p>
            <p className="mt-1 text-lg font-semibold">
              {status.ping === null ? "Unknown" : `${status.ping} ms`}
            </p>
          </div>
        </div>

        {status.map ? (
          <p className="text-sm text-muted-foreground">Map: {status.map}</p>
        ) : null}
        {status.queryPort ? (
          <p className="text-sm text-muted-foreground">Query port: {status.queryPort}</p>
        ) : null}
        {!status.online && status.message ? (
          <p className="text-sm text-muted-foreground">{status.message}</p>
        ) : null}

        <div className="rounded-lg border border-border/70 bg-background/40">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm"
            onClick={() => setPlayersOpen((current) => !current)}
          >
            <span className="flex items-center gap-2 font-medium">
              <UsersIcon className="size-4" />
              Current players
            </span>
            <ChevronDownIcon
              className={cn("size-4 transition-transform duration-300", playersOpen && "rotate-180")}
            />
          </button>
          <div
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
              playersOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="grid gap-3 border-t border-border/70 p-3 sm:grid-cols-2 lg:grid-cols-3">
                {hasPlayerGroups ? (
                  status.playerGroups.map((group) => (
                    <div key={group.assignment} className="rounded-lg bg-muted/35 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {group.assignment}
                      </p>
                      <div className="mt-3 space-y-3">
                        {group.positions.map((positionGroup) => (
                          <div
                            key={`${group.assignment}:${positionGroup.position}`}
                            className="space-y-1.5"
                          >
                            <p className="text-xs font-medium text-muted-foreground">
                              {positionGroup.position}
                            </p>
                            {positionGroup.players.map((player) => (
                              <div
                                key={`${group.assignment}:${positionGroup.position}:${player.name}`}
                                className="text-sm"
                              >
                                <p className="font-medium">{player.name}</p>
                                {player.matchedName && player.matchedName !== player.name ? (
                                  <p className="text-xs text-muted-foreground">
                                    Matched: {player.matchedName}
                                  </p>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {status.online
                      ? "No player names returned by the server."
                      : "Player list unavailable while the server is offline."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {server.receiptsEnabled ? (
          <div className="rounded-lg border border-border/70 bg-background/40">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm"
              onClick={() => setReceiptsOpen((current) => !current)}
            >
              <span className="flex items-center gap-2 font-medium">
                <ClipboardListIcon className="size-4" />
                Join receipts
              </span>
              <ChevronDownIcon
                className={cn(
                  "size-4 transition-transform duration-300",
                  receiptsOpen && "rotate-180",
                )}
              />
            </button>
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                receiptsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="space-y-2 border-t border-border/70 p-3">
                  {server.joinReceipts.length > 0 ? (
                    server.joinReceipts.map((day) => {
                      const dayOpen = openReceiptDates.has(day.date);
                      return (
                        <div
                          key={day.date}
                          className="rounded-lg border border-border/60 bg-muted/25"
                        >
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm"
                            onClick={() => toggleReceiptDate(day.date)}
                          >
                            <span className="font-medium">{day.label}</span>
                            <span className="flex items-center gap-2 text-xs text-muted-foreground">
                              {day.entries.length}{" "}
                              {day.entries.length === 1 ? "player" : "players"}
                              <ChevronDownIcon
                                className={cn(
                                  "size-4 transition-transform duration-300",
                                  dayOpen && "rotate-180",
                                )}
                              />
                            </span>
                          </button>
                          <div
                            className={cn(
                              "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                              dayOpen
                                ? "grid-rows-[1fr] opacity-100"
                                : "grid-rows-[0fr] opacity-0",
                            )}
                          >
                            <div className="min-h-0 overflow-hidden">
                              <div className="grid gap-3 border-t border-border/60 p-3 sm:grid-cols-2 lg:grid-cols-3">
                                {day.playerGroups.map((group) => (
                                  <div
                                    key={`${day.date}:${group.assignment}`}
                                    className="rounded-lg bg-background/50 p-3"
                                  >
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                      {group.assignment}
                                    </p>
                                    <div className="mt-3 space-y-3">
                                      {group.positions.map((positionGroup) => (
                                        <div
                                          key={`${day.date}:${group.assignment}:${positionGroup.position}`}
                                          className="space-y-1.5"
                                        >
                                          <p className="text-xs font-medium text-muted-foreground">
                                            {positionGroup.position}
                                          </p>
                                          {positionGroup.players.map((player) => (
                                            <div
                                              key={`${day.date}:${group.assignment}:${positionGroup.position}:${player.name}`}
                                              className="text-sm"
                                            >
                                              <p className="font-medium">{player.name}</p>
                                              {player.matchedName &&
                                              player.matchedName !== player.name ? (
                                                <p className="text-xs text-muted-foreground">
                                                  Matched: {player.matchedName}
                                                </p>
                                              ) : null}
                                            </div>
                                          ))}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No receipts recorded for this window yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Checked {checkedAtLabel(status.checkedAt)}</p>
          <Button type="button" variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
            {refreshing ? "Checking..." : "Refresh"}
          </Button>
        </div>
      </CardContent>
      {canEdit && editing ? (
        <EditServerDialog
          server={server}
          categories={categories}
          open={editing}
          onOpenChange={setEditing}
          onSaved={onSaved}
        />
      ) : null}
    </Card>
  );
}

function EditServerDialog({
  server,
  categories,
  open,
  onOpenChange,
  onSaved,
}: {
  server: ServerCardData;
  categories: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (server: ServerCardData) => void;
}) {
  const [saving, startSave] = useTransition();
  const [form, setForm] = useState<ServerFormState>(() => serverToForm(server));

  function updateForm(patch: Partial<ServerFormState>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startSave(async () => {
      const result = await editServerAction(server.id, formToActionInput(form));

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Server updated.");
      onSaved(result.data);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit server</DialogTitle>
          <DialogDescription>
            Update the displayed card name, address, port, category, or join receipts.
          </DialogDescription>
        </DialogHeader>
        <ServerDetailsForm
          form={form}
          categories={categories}
          disabled={saving}
          submitLabel={saving ? "Saving..." : "Save changes"}
          onSubmit={handleSubmit}
          onFormChange={updateForm}
        />
      </DialogContent>
    </Dialog>
  );
}

function ServerDetailsForm({
  form,
  categories,
  disabled,
  submitLabel,
  onSubmit,
  onFormChange,
}: {
  form: ServerFormState;
  categories: string[];
  disabled: boolean;
  submitLabel: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFormChange: (patch: Partial<ServerFormState>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="server-name">Server card name</Label>
        <Input
          id="server-name"
          value={form.name}
          onChange={(event) => onFormChange({ name: event.target.value })}
          placeholder="Main Operations"
          disabled={disabled}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="server-address">IP or hostname</Label>
        <Input
          id="server-address"
          value={form.address}
          onChange={(event) => onFormChange({ address: event.target.value })}
          placeholder="123.45.67.89"
          disabled={disabled}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="server-port">Port</Label>
        <Input
          id="server-port"
          type="number"
          min={1}
          max={65535}
          value={form.port}
          onChange={(event) => onFormChange({ port: event.target.value })}
          placeholder="2302"
          disabled={disabled}
          required
        />
      </div>
      <CategoryInput
        id="server-category"
        value={form.category}
        onChange={(value) => onFormChange({ category: value })}
        categories={categories}
        disabled={disabled}
      />
      <div className="space-y-2">
        <Label htmlFor="server-description">Description <span className="text-muted-foreground">(optional)</span></Label>
        <Textarea
          id="server-description"
          value={form.description}
          onChange={(event) => onFormChange({ description: event.target.value })}
          placeholder="Short note about this server, modset, or purpose."
          disabled={disabled}
          rows={3}
        />
      </div>

      <div className="space-y-3 rounded-lg border border-border/70 p-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <Checkbox
            checked={form.receiptsEnabled}
            onCheckedChange={(checked) =>
              onFormChange({ receiptsEnabled: checked === true })
            }
            disabled={disabled}
          />
          Track join receipts
        </label>
        {form.receiptsEnabled ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-1">
              <Label htmlFor="receipts-day">Day of week (UTC)</Label>
              <NativeSelect
                id="receipts-day"
                value={form.receiptsDayOfWeek}
                onChange={(event) =>
                  onFormChange({ receiptsDayOfWeek: event.target.value })
                }
                disabled={disabled}
                className="w-full"
              >
                {RECEIPT_DAY_OPTIONS.map((day) => (
                  <NativeSelectOption key={day.value} value={day.value}>
                    {day.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="receipts-start">Start (UTC)</Label>
              <Input
                id="receipts-start"
                type="time"
                value={form.receiptsStartUtc}
                onChange={(event) =>
                  onFormChange({ receiptsStartUtc: event.target.value })
                }
                disabled={disabled}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="receipts-end">End (UTC)</Label>
              <Input
                id="receipts-end"
                type="time"
                value={form.receiptsEndUtc}
                onChange={(event) =>
                  onFormChange({ receiptsEndUtc: event.target.value })
                }
                disabled={disabled}
                required
              />
            </div>
          </div>
        ) : null}
      </div>

      <DialogFooter className="-mx-0 -mb-0 rounded-none border-t-0 bg-transparent p-0">
        <Button type="submit" disabled={disabled}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

function AddServerDialog({
  categories,
  onAdded,
}: {
  categories: string[];
  onAdded: (server: ServerCardData) => void;
}) {
  const [saving, startSave] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ServerFormState>({
    name: "",
    address: "",
    port: "",
    category: "Main",
    description: "",
    ...DEFAULT_RECEIPT_FORM,
  });

  function updateForm(patch: Partial<ServerFormState>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startSave(async () => {
      const result = await addServerAction(formToActionInput(form));

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success("Server added.");
      setForm({
        name: "",
        address: "",
        port: "",
        category: form.category || "Main",
        description: "",
        ...DEFAULT_RECEIPT_FORM,
      });
      onAdded(result.data);
      setOpen(false);
    });
  }

  return (
    <>
      <div className="flex justify-end">
        <Button type="button" onClick={() => setOpen(true)}>
          <PlusIcon />
          Add Server
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Server</DialogTitle>
            <DialogDescription>
              Add an Arma 3 server card. GameDig will check the configured port and Arma query port.
            </DialogDescription>
          </DialogHeader>
        <ServerDetailsForm
          form={form}
          categories={categories}
          disabled={saving}
          submitLabel={saving ? "Adding..." : "Add Server"}
          onSubmit={handleSubmit}
          onFormChange={updateForm}
        />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ServersBoard({ initialServers, canAddServers }: ServersBoardProps) {
  const [servers, setServers] = useState(initialServers);
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    () => new Set(initialServers.map((server) => server.category || "Other")),
  );

  const categories = useMemo(() => {
    const values = new Set(servers.map((server) => server.category || "Other"));
    values.add("Main");
    values.add("Other");
    return [...values].sort((a, b) => a.localeCompare(b));
  }, [servers]);

  const groupedServers = useMemo(
    () =>
      categories
        .map((category) => ({
          category,
          servers: servers.filter((server) => (server.category || "Other") === category),
        }))
        .filter((group) => group.servers.length > 0),
    [categories, servers],
  );

  const hasActiveReceiptWindow = useMemo(
    () =>
      servers.some(
        (server) => server.receiptsEnabled && isWithinReceiptWindow(server),
      ),
    [servers],
  );

  useEffect(() => {
    if (!hasActiveReceiptWindow) return;

    let cancelled = false;

    async function capture() {
      const result = await captureJoinReceiptsAction();
      if (cancelled || !result.ok) return;

      setServers((current) =>
        current.map((server) => {
          const joinReceipts = result.data.joinReceiptsByServerId[server.id];
          return joinReceipts ? { ...server, joinReceipts } : server;
        }),
      );
    }

    void capture();
    const intervalId = window.setInterval(() => {
      void capture();
    }, RECEIPT_CAPTURE_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [hasActiveReceiptWindow]);

  function addServer(server: ServerCardData) {
    setServers((current) => [...current, server]);
    setOpenCategories((current) => new Set(current).add(server.category || "Other"));
  }

  function saveServer(savedServer: ServerCardData) {
    setServers((current) =>
      current.map((server) => (server.id === savedServer.id ? savedServer : server)),
    );
    setOpenCategories((current) => new Set(current).add(savedServer.category || "Other"));
  }

  function updateRefreshed(
    id: string,
    data: { status: ServerStatus; joinReceipts: ServerJoinReceiptDay[] },
  ) {
    setServers((current) =>
      current.map((server) =>
        server.id === id
          ? { ...server, status: data.status, joinReceipts: data.joinReceipts }
          : server,
      ),
    );
  }

  function toggleCategory(category: string) {
    setOpenCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {canAddServers ? <AddServerDialog categories={categories} onAdded={addServer} /> : null}

      <div className="space-y-3">
        {groupedServers.map((group) => {
          const open = openCategories.has(group.category);

          return (
            <section key={group.category} className="rounded-xl border border-border/80 bg-card/40">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                onClick={() => toggleCategory(group.category)}
              >
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{group.category}</h2>
                  <p className="text-sm text-muted-foreground">
                    {group.servers.length} server{group.servers.length === 1 ? "" : "s"}
                  </p>
                </div>
                <ChevronDownIcon
                  className={cn("size-5 transition-transform duration-300", open && "rotate-180")}
                />
              </button>
              <div
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                  open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="space-y-3 p-4 pt-0">
                    {group.servers.map((server) => (
                      <ServerCard
                        key={server.id}
                        server={server}
                        canEdit={canAddServers}
                        categories={categories}
                        onSaved={saveServer}
                        onRefreshed={(data) => updateRefreshed(server.id, data)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {!canAddServers && servers.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No servers configured</CardTitle>
            <CardDescription>
              An admin with server control access can add the first server card.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}
    </div>
  );
}
