import { START_HOUR, END_HOUR, SLOT_MINUTES } from "../constants/timeline";
import { SECTORS, TABLES } from "../data/reservations";
import { ISODateTime, SectorWithTables, TimeSlot } from "../types/reservation";

export const BASE_SLOT_WIDTH = 44;

const TIMELINE_START_MINUTES = START_HOUR * 60;

export const getMinutesIntoTimeline = (isoDate: ISODateTime) => {
  const timestamp = new Date(isoDate);
  const hours = timestamp.getHours();
  const minutes = timestamp.getMinutes();
  const dayOffset = hours < START_HOUR ? 24 * 60 : 0;
  const totalMinutes = hours * 60 + minutes + dayOffset;
  return Math.max(0, totalMinutes - TIMELINE_START_MINUTES);
};

const formatTimeLabel = (isoDate: ISODateTime) => {
  const timestamp = new Date(isoDate);
  const hours = timestamp.getHours().toString().padStart(2, "0");
  const minutes = timestamp.getMinutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
};

export const buildTimeSlots = (slotWidth = BASE_SLOT_WIDTH) => {
  const slots: TimeSlot[] = [];
  const totalMinutes = (END_HOUR - START_HOUR) * 60;
  const totalSlots = totalMinutes / SLOT_MINUTES;

  for (let i = 0; i <= totalSlots; i++) {
    const minutes = i * SLOT_MINUTES;
    const hours = START_HOUR + Math.floor(minutes / 60);
    const mins = minutes % 60;
    const isHour = mins === 0;
    const isHalfHour = mins === 30;
    const isQuarter = mins === 15 || mins === 45;

    let label = "";
    if (isHour) {
      label = `${hours.toString().padStart(2, "0")}:00`;
    } else if (isHalfHour) {
      label = `${hours.toString().padStart(2, "0")}:30`;
    }

    slots.push({
      time: `${hours.toString().padStart(2, "0")}:${mins
        .toString()
        .padStart(2, "0")}`,
      isHour,
      isHalfHour,
      isQuarter,
      label,
      position: i * slotWidth,
    });
  }

  return slots;
};

export const computeCurrentTimeOffset = (slotWidth: number) => {
  const now = new Date();
  const currentHours = now.getHours() + now.getMinutes() / 60;

  if (currentHours < START_HOUR || currentHours > END_HOUR) {
    return 0;
  }

  const offsetMinutes = (currentHours - START_HOUR) * 60;
  const slotIndex = offsetMinutes / SLOT_MINUTES;
  return slotIndex * slotWidth;
};

// calculateReservationOffset maps an ISO start time into the x-position of the
// grid. We normalize the time to minutes from START_HOUR, convert to slots, then
// scale by the current slotWidth so drag math and rendering stay in sync.
export const calculateReservationOffset = (
  startTime: ISODateTime,
  slotWidth = BASE_SLOT_WIDTH,
) => {
  const minutesIntoTimeline = getMinutesIntoTimeline(startTime);
  const slotIndex = minutesIntoTimeline / SLOT_MINUTES;
  return slotIndex * slotWidth;
};

export const calculateReservationWidth = (
  durationMinutes: number,
  slotWidth = BASE_SLOT_WIDTH,
) => {
  const slots = durationMinutes / SLOT_MINUTES;
  return Math.max(0, slots * slotWidth);
};

export const formatReservationTimeRange = (
  startTime: ISODateTime,
  endTime: ISODateTime,
) => `${formatTimeLabel(startTime)} - ${formatTimeLabel(endTime)}`;

export const buildSectorsWithTables = () => {
  return SECTORS.map((sector) => ({
    ...sector,
    tables: TABLES.filter((table) => table.sectorId === sector.id).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    ),
  })) as SectorWithTables[];
};

export const pixelToMinutes = (pixels: number, slotWidth = BASE_SLOT_WIDTH) => {
  const slots = pixels / slotWidth;
  return Math.round(slots) * SLOT_MINUTES;
};

export const snapToGrid = (pixels: number, slotWidth = BASE_SLOT_WIDTH) => {
  const slots = Math.round(pixels / slotWidth);
  return slots * slotWidth;
};

export const minutesToISODateTime = (
  minutes: number,
  baseDate: Date = new Date(),
) => {
  const totalMinutes = TIMELINE_START_MINUTES + minutes;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  const originalStr = baseDate.toISOString
    ? baseDate.toISOString()
    : baseDate.toString();
  const timezoneMatch = originalStr.match(/([+-]\d{2}:\d{2})$/);
  const timezone = timezoneMatch ? timezoneMatch[1] : "-03:00";

  const date = new Date(baseDate);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  let finalHours = hours;
  let finalDay = day;

  if (hours >= 24) {
    finalHours = hours - 24;
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);
    finalDay = String(nextDay.getDate()).padStart(2, "0");
  }

  const hoursStr = String(finalHours).padStart(2, "0");
  const minsStr = String(mins).padStart(2, "0");

  return `${year}-${month}-${finalDay}T${hoursStr}:${minsStr}:00${timezone}` as ISODateTime;
};
