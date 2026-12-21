export function formatRM(cents: number): string {
  return `RM ${(cents / 100).toFixed(2)}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatHHMM(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function getQuickPickupSlots(now = new Date()): Array<{
  label: string;
  timeHHMM: string;
}> {
  const offsets = [10, 20, 30, 45];
  return offsets.map((mins) => {
    const dt = new Date(now.getTime() + mins * 60_000);
    return {
      label: `+${mins} min`,
      timeHHMM: formatHHMM(dt),
    };
  });
}

export function getDefaultPickupTime(now = new Date()): string {
  const dt = new Date(now.getTime() + 15 * 60_000);
  return formatHHMM(dt);
}

export function validatePickupTime(
  timeHHMM: string,
  now = new Date()
): { valid: boolean; error?: string; isoTimestamp?: string } {
  const trimmed = timeHHMM.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please select a pickup time.' };
  }

  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) {
    return { valid: false, error: 'Enter a valid 24-hour time (HH:MM).' };
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  const candidate = new Date(now);
  candidate.setHours(hours, minutes, 0, 0);

  // Reject times more than 1 minute in the past
  if (candidate.getTime() < now.getTime() - 60_000) {
    return {
      valid: false,
      error: `Pickup time (${trimmed}) has already passed. Choose an upcoming time.`,
    };
  }

  return {
    valid: true,
    isoTimestamp: candidate.toISOString(),
  };
}

export function formatOrderTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
