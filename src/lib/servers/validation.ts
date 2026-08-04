import { normalizeUtcTime, parseUtcTimeToMinutes } from "@/lib/servers/receipt-window";

export type ServerFormInput = {
  name: string;
  address: string;
  port: number;
  category: string;
  description: string;
  receiptsEnabled: boolean;
  receiptsDayOfWeek: number;
  receiptsStartUtc: string;
  receiptsEndUtc: string;
};

function requireString(value: unknown, fieldName: string): string {
  if (typeof value !== "string") {
    throw new Error(`${fieldName} is required.`);
  }

  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${fieldName} is required.`);
  }

  return trimmed;
}

function parseUtcTime(value: unknown, fieldName: string): string {
  if (typeof value !== "string") {
    throw new Error(`${fieldName} is required.`);
  }

  const normalized = normalizeUtcTime(value);
  if (!normalized) {
    throw new Error(`${fieldName} must be a UTC time in HH:mm format.`);
  }

  return normalized;
}

export function parseServerFormInput(input: unknown): ServerFormInput {
  if (!input || typeof input !== "object") {
    throw new Error("Server details are required.");
  }

  const record = input as Record<string, unknown>;
  const name = requireString(record.name, "Server name");
  const address = requireString(record.address, "Server IP or hostname");
  const port = Number(record.port);
  const category =
    typeof record.category === "string" && record.category.trim()
      ? record.category.trim()
      : "Other";
  const description =
    typeof record.description === "string" ? record.description.trim() : "";
  const receiptsEnabled = Boolean(record.receiptsEnabled);
  const receiptsDayOfWeek = Number(record.receiptsDayOfWeek ?? 4);
  const receiptsStartUtc = receiptsEnabled
    ? parseUtcTime(record.receiptsStartUtc ?? "18:00", "Receipt start time")
    : typeof record.receiptsStartUtc === "string" &&
        normalizeUtcTime(record.receiptsStartUtc) !== null
      ? (normalizeUtcTime(record.receiptsStartUtc) as string)
      : "18:00";
  const receiptsEndUtc = receiptsEnabled
    ? parseUtcTime(record.receiptsEndUtc ?? "22:00", "Receipt end time")
    : typeof record.receiptsEndUtc === "string" &&
        normalizeUtcTime(record.receiptsEndUtc) !== null
      ? (normalizeUtcTime(record.receiptsEndUtc) as string)
      : "22:00";

  if (name.length > 80) {
    throw new Error("Server name must be 80 characters or fewer.");
  }

  if (address.length > 255 || /[:/\\\s]/.test(address)) {
    throw new Error("Enter an IP address or hostname without a protocol, path, or spaces.");
  }

  if (category.length > 60) {
    throw new Error("Category must be 60 characters or fewer.");
  }

  if (description.length > 500) {
    throw new Error("Description must be 500 characters or fewer.");
  }

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("Port must be a number between 1 and 65535.");
  }

  if (
    !Number.isInteger(receiptsDayOfWeek) ||
    receiptsDayOfWeek < 0 ||
    receiptsDayOfWeek > 6
  ) {
    throw new Error("Receipt day of week must be between Sunday and Saturday.");
  }

  const startMinutes = parseUtcTimeToMinutes(receiptsStartUtc);
  const endMinutes = parseUtcTimeToMinutes(receiptsEndUtc);
  if (
    startMinutes !== null &&
    endMinutes !== null &&
    endMinutes <= startMinutes
  ) {
    throw new Error("Receipt end time must be after the start time (same UTC day).");
  }

  return {
    name,
    address,
    port,
    category,
    description,
    receiptsEnabled,
    receiptsDayOfWeek,
    receiptsStartUtc,
    receiptsEndUtc,
  };
}
