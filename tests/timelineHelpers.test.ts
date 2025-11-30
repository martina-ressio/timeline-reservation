import { describe, expect, test, vi } from "vitest";
import {
  BASE_SLOT_WIDTH,
  buildTimeSlots,
  calculateReservationOffset,
  calculateReservationWidth,
  minutesToISODateTime,
  pixelToMinutes,
  snapToGrid,
} from "../src/helpers/timeline";

describe("timeline helpers", () => {
  beforeAll(() => {
    vi.setSystemTime(new Date("2025-10-15T12:00:00-03:00"));
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  test("buildTimeSlots creates correct number of slots and hour labels", () => {
    const slots = buildTimeSlots();

    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0]?.label).toBe("11:00");
    expect(slots[slots.length - 1]?.label).toBe("24:00");

    const hourLabels = slots.filter((slot) => slot.isHour);

    expect(hourLabels.every((slot) => slot.label.endsWith(":00"))).toBe(true);
  });

  test("calculateReservationOffset aligns with slot width", () => {
    const start = "2025-10-15T14:30:00-03:00";
    const offset = calculateReservationOffset(start);

    expect(offset).toBe(14 * BASE_SLOT_WIDTH);
  });

  test("calculateReservationWidth scales with duration", () => {
    expect(calculateReservationWidth(90)).toBe((90 / 15) * BASE_SLOT_WIDTH);
  });

  test("pixelToMinutes and snapToGrid convert consistently", () => {
    const pixels = 95;
    const snapped = snapToGrid(pixels);
    const minutes = pixelToMinutes(snapped);

    expect(snapped % BASE_SLOT_WIDTH).toBe(0);
    expect(minutes % 15).toBe(0);
  });

  test("minutesToISODateTime respects base date and wraps past midnight", () => {
    const base = new Date("2025-10-15T11:00:00-03:00");
    const iso = minutesToISODateTime(15 * 52, base); // end of day -> midnight

    expect(iso.startsWith("2025-10-16")).toBe(true);
    expect(iso.includes("00:00:00")).toBe(true);
  });
});
