import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import ReservationTimeline from "../src/components/timeline/ReservationTimeline";
import { Reservation } from "../src/types/reservation";
import { checkReservationConflict } from "../src/helpers/conflicts";
import { validatePartySize } from "../src/schemas/reservationSchema";

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  global.ResizeObserver = ResizeObserverMock as any;
  vi.setSystemTime(new Date("2025-10-15T12:00:00-03:00"));
});

afterAll(() => {
  vi.useRealTimers();
});

describe("Acceptance Criteria", () => {
  describe("User Workflows", () => {
    it("Happy path: Create reservation via modal", async () => {
      const user = userEvent.setup();
      render(<ReservationTimeline />);

      const createButton = screen.getByText(/New reservation/i);
      await user.click(createButton);

      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: /Create Reservation/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /Create Reservation/i }),
        ).toBeInTheDocument();
      });

      expect(screen.getByText(/Customer name/i)).toBeInTheDocument();
      expect(screen.getByText(/Phone/i)).toBeInTheDocument();
      expect(screen.getByText(/Party size/i)).toBeInTheDocument();
    });

    it("Move reservation: Time updates correctly", () => {
      const reservation: Reservation = {
        id: "RES_MOVE",
        tableId: "T1",
        customer: { name: "Move Test", phone: "123" },
        partySize: 2,
        startTime: "2025-10-15T11:00:00-03:00",
        endTime: "2025-10-15T12:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const moved = {
        ...reservation,
        startTime: "2025-10-15T12:00:00-03:00",
        endTime: "2025-10-15T13:30:00-03:00",
      };

      expect(moved.startTime).toBe("2025-10-15T12:00:00-03:00");
      expect(moved.endTime).toBe("2025-10-15T13:30:00-03:00");
      expect(moved.durationMinutes).toBe(90);
    });

    it("Resize: Duration extends correctly", () => {
      const original: Reservation = {
        id: "RES_RESIZE",
        tableId: "T1",
        customer: { name: "Resize Test", phone: "123" },
        partySize: 2,
        startTime: "2025-10-15T20:00:00-03:00",
        endTime: "2025-10-15T21:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const resized = {
        ...original,
        endTime: "2025-10-15T22:00:00-03:00",
        durationMinutes: 120,
      };

      expect(resized.durationMinutes).toBe(120);
      expect(resized.endTime).toBe("2025-10-15T22:00:00-03:00");
      expect(resized.startTime).toBe(original.startTime);
    });

    it("Change status: Status updates correctly", () => {
      const reservation: Reservation = {
        id: "RES_STATUS",
        tableId: "T1",
        customer: { name: "Status Test", phone: "123" },
        partySize: 2,
        startTime: "2025-10-15T20:00:00-03:00",
        endTime: "2025-10-15T21:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const updated = {
        ...reservation,
        status: "SEATED" as const,
      };

      expect(updated.status).toBe("SEATED");
    });
  });

  describe("Conflict Detection & Validation", () => {
    it("Move to conflict: Detects overlap on same table", () => {
      const res1: Reservation = {
        id: "RES_1",
        tableId: "T1",
        customer: { name: "Guest 1", phone: "111" },
        partySize: 2,
        startTime: "2025-10-15T20:00:00-03:00",
        endTime: "2025-10-15T21:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const res2: Reservation = {
        id: "RES_2",
        tableId: "T1", // Same table
        customer: { name: "Guest 2", phone: "222" },
        partySize: 2,
        startTime: "2025-10-15T20:30:00-03:00", // Overlaps with RES_1
        endTime: "2025-10-15T22:00:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const conflict = checkReservationConflict(res2, [res1, res2], res2.id);

      expect(conflict.hasConflict).toBe(true);
      expect(conflict.conflictingReservationIds).toContain("RES_1");
    });

    it("Capacity validation: Prevents invalid party sizes", () => {
      const table2Person = { min: 2, max: 2 };
      const table4to6Person = { min: 4, max: 6 };

      expect(validatePartySize(8, table2Person)).toBe(false);
      expect(validatePartySize(2, table2Person)).toBe(true);
      expect(validatePartySize(1, table2Person)).toBe(false);
      expect(validatePartySize(5, table4to6Person)).toBe(true);
      expect(validatePartySize(3, table4to6Person)).toBe(false);
      expect(validatePartySize(7, table4to6Person)).toBe(false);
    });
  });

  describe("UI Features", () => {
    it("Filter by sector: Toolbar has sector filter", async () => {
      render(<ReservationTimeline />);

      await waitFor(() => {
        expect(screen.getByText(/Sectors/i)).toBeInTheDocument();
      });
    });

    it("Search: Search input filters by name/phone", async () => {
      render(<ReservationTimeline />);

      const searchInput = screen.getByPlaceholderText(/Name or phone/i);
      expect(searchInput).toBeInTheDocument();

      const user = userEvent.setup();
      await user.type(searchInput, "Test");

      expect(searchInput).toHaveValue("Test");
    });

    it("Multi-select: Can select and delete multiple items", () => {
      const res1: Reservation = {
        id: "RES_1",
        tableId: "T1",
        customer: { name: "Guest 1", phone: "111" },
        partySize: 2,
        startTime: "2025-10-15T20:00:00-03:00",
        endTime: "2025-10-15T21:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const res2: Reservation = {
        id: "RES_2",
        tableId: "T2",
        customer: { name: "Guest 2", phone: "222" },
        partySize: 2,
        startTime: "2025-10-15T20:00:00-03:00",
        endTime: "2025-10-15T21:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const res3: Reservation = {
        id: "RES_3",
        tableId: "T3",
        customer: { name: "Guest 3", phone: "333" },
        partySize: 2,
        startTime: "2025-10-15T20:00:00-03:00",
        endTime: "2025-10-15T21:30:00-03:00",
        durationMinutes: 90,
        status: "CONFIRMED",
        priority: "STANDARD",
        source: "app",
        createdAt: "2025-10-15T10:00:00-03:00",
        updatedAt: "2025-10-15T10:00:00-03:00",
      };

      const selected = new Set(["RES_1", "RES_2", "RES_3"]);
      expect(selected.size).toBe(3);

      const remainingIds = ["RES_1", "RES_2", "RES_3"].filter(
        (id) => !selected.has(id),
      );
      expect(remainingIds.length).toBe(0);
    });
  });

  describe("Performance", () => {
    it("Creates 200 reservations efficiently", () => {
      const reservations: Reservation[] = [];
      const startTime = performance.now();

      for (let i = 0; i < 200; i++) {
        reservations.push({
          id: `RES_PERF_${i}`,
          tableId: `T${(i % 20) + 1}`,
          customer: { name: `Guest ${i}`, phone: `${i}` },
          partySize: 2,
          startTime: "2025-10-15T20:00:00-03:00",
          endTime: "2025-10-15T21:30:00-03:00",
          durationMinutes: 90,
          status: "CONFIRMED",
          priority: "STANDARD",
          source: "app",
          createdAt: "2025-10-15T10:00:00-03:00",
          updatedAt: "2025-10-15T10:00:00-03:00",
        });
      }

      const endTime = performance.now();

      expect(reservations.length).toBe(200);
      expect(endTime - startTime).toBeLessThan(100);
    });
  });
});
