import { START_HOUR, END_HOUR, SLOT_MINUTES } from "../constants/timeline";
import { SECTORS, TABLES } from "../data/reservations";
import { SectorWithTables, TimeSlot } from "../types/reservation";

const BASE_SLOT_WIDTH = 20;

export const buildTimeSlots = () => {
  const slots: TimeSlot[] = [];
  const totalMinutes = (END_HOUR - START_HOUR) * 60;
  const totalSlots = totalMinutes / SLOT_MINUTES;

  for (let i = 0; i <= totalSlots; i++) {
    const minutes = i * SLOT_MINUTES;
    const hours = START_HOUR + Math.floor(minutes / 60);
    const mins = minutes % 60;
    const isHour = mins === 0;
    const isHalfHour = mins === 30;

    let label = "";
    if (isHour) {
      label = `${hours.toString().padStart(2, "0")}:00`;
    } else if (isHalfHour) {
      label = `${hours.toString().padStart(2, "0")}:30`;
    }

    slots.push({
      time: `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`,
      isHour,
      isHalfHour,
      label,
      position: i * BASE_SLOT_WIDTH,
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

export const buildSectorsWithTables = () => {
  return SECTORS.map((sector) => ({
    ...sector,
    tables: TABLES.filter((table) => table.sectorId === sector.id).sort(
      (a, b) => a.sortOrder - b.sortOrder
    ),
  })) as SectorWithTables[];
};

export { BASE_SLOT_WIDTH };
