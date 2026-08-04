const UTC_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export function parseUtcTimeToMinutes(value: string): number | null {
  const match = UTC_TIME_PATTERN.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function normalizeUtcTime(value: string): string | null {
  const match = UTC_TIME_PATTERN.exec(value.trim());
  if (!match) return null;
  return `${match[1]}:${match[2]}`;
}

export function formatWindowDateLabel(windowDate: Date | string): string {
  const date = typeof windowDate === "string" ? new Date(windowDate) : windowDate;
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = String(date.getUTCFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

export function utcCalendarDate(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function isWithinReceiptWindow(
  settings: {
    receiptsDayOfWeek: number;
    receiptsStartUtc: string;
    receiptsEndUtc: string;
  },
  now: Date = new Date(),
): boolean {
  if (now.getUTCDay() !== settings.receiptsDayOfWeek) {
    return false;
  }

  const startMinutes = parseUtcTimeToMinutes(settings.receiptsStartUtc);
  const endMinutes = parseUtcTimeToMinutes(settings.receiptsEndUtc);
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
    return false;
  }

  const currentMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}
