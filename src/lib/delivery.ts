export const timezoneOptions = [
  "Asia/Manila",
  "America/Los_Angeles",
  "America/New_York",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export function toLocalDateTime(value: string | null, timeZone: string) {
  if (!value) return "";
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export function localDateTimeToIso(value: string, timeZone: string) {
  if (!value) return null;
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  let guess = desired;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const read = (type: string) => Number(parts.find((entry) => entry.type === type)?.value ?? 0);
    guess += desired - Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"));
  }
  return new Date(guess).toISOString();
}

export function deliveryLabel(record: {
  status: string;
  opened_at: string | null;
  scheduled_at: string | null;
  share_token_hash: string | null;
}) {
  if (record.status === "archived") return "Archived";
  if (record.status === "draft") return "Draft";
  if (!record.share_token_hash) return "Link revoked";
  if (record.scheduled_at && Date.parse(record.scheduled_at) > Date.now()) return "Scheduled";
  return record.opened_at ? "Opened" : "Ready to open";
}
