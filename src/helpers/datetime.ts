export const buildISODateTime = (dateStr: string, timeStr: string) => {
  const date = new Date(`${dateStr}T${timeStr}:00`);
  return date.toISOString();
};

export const addMinutesToISO = (iso: string, minutes: number) => {
  const date = new Date(iso);
  date.setMinutes(date.getMinutes() + minutes);
  return date.toISOString();
};

export const subtractMinutesFromISO = (iso: string, minutes: number) => {
  return addMinutesToISO(iso, -minutes);
};

export const formatISOToTimeLabel = (iso: string) => iso.slice(11, 16);
