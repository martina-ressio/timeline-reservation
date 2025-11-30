import { describe, expect, test, vi, afterAll, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import ReservationBlock from "../src/components/timeline/ReservationBlock";
import { Reservation } from "../src/types/reservation";

const reservation: Reservation = {
  id: "RES_COMPONENT",
  tableId: "T1",
  customer: { name: "Component Test", phone: "555-0000" },
  partySize: 4,
  startTime: "2025-10-15T20:00:00-03:00",
  endTime: "2025-10-15T21:30:00-03:00",
  durationMinutes: 90,
  status: "CONFIRMED",
  priority: "VIP",
  createdAt: "2025-10-14T10:00:00-03:00",
  updatedAt: "2025-10-14T10:00:00-03:00",
};

const renderBlock = (overrides: Partial<Reservation> = {}) => {
  return render(
    <DndContext>
      <div style={{ position: "relative", width: "2000px", height: "60px" }}>
        <ReservationBlock reservation={{ ...reservation, ...overrides }} />
      </div>
    </DndContext>,
  );
};

describe("ReservationBlock", () => {
  beforeAll(() => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback): number =>
      window.setTimeout(() => cb(performance.now()), 0),
    );
    vi.stubGlobal("cancelAnimationFrame", (id: number) =>
      window.clearTimeout(id),
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  test("renders core information and priority badge", () => {
    renderBlock();

    expect(screen.getByText("Component Test")).toBeInTheDocument();
    expect(screen.getByText("VIP")).toBeInTheDocument();
    expect(screen.getByText("4 people")).toBeInTheDocument();
    expect(screen.getByText("20:00 - 21:30")).toBeInTheDocument();
  });

  test("shows tooltip details on hover", async () => {
    renderBlock({ notes: "Window seat" });

    const block = screen.getByText("Component Test");

    fireEvent.mouseEnter(block);

    expect(await screen.findByText("Notes: Window seat")).toBeInTheDocument();
  });
});
