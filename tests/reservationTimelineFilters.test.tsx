import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  beforeAll,
  afterAll,
  beforeEach,
  describe,
  test,
  expect,
} from "vitest";
import ReservationTimeline from "../src/components/timeline/ReservationTimeline";
import { useReservationStore } from "../src/store/reservationStore";
import { INITIAL_RESERVATIONS } from "../src/data/reservations";

const stubResizeObserver = () => {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  return ResizeObserverMock;
};

describe("ReservationTimeline filters", () => {
  beforeAll(() => {
    if (!global.ResizeObserver) {
      global.ResizeObserver = stubResizeObserver();
    }
  });

  afterAll(() => {
    delete global.ResizeObserver;
  });

  beforeEach(() => {
    // Reset Zustand store before each test with today's date
    const today = new Date().toISOString().slice(0, 10);
    const updatedReservations = INITIAL_RESERVATIONS.map((res) => ({
      ...res,
      startTime: res.startTime.replace("2025-10-15", today),
      endTime: res.endTime.replace("2025-10-15", today),
      createdAt: res.createdAt.replace("2025-10-14", today),
      updatedAt: res.updatedAt.replace("2025-10-14", today),
    }));

    useReservationStore.setState({
      reservations: updatedReservations,
      dragToCreate: {
        isActive: false,
        tableId: null,
        startX: 0,
        currentX: 0,
        startMinutes: 0,
      },
    });
  });

  test("shows sector empty state when all sectors are deselected", async () => {
    render(<ReservationTimeline />);

    await screen.findByText("John Doe");

    const sectorButton = screen.getByRole("button", { name: /Sectors/i });
    fireEvent.click(sectorButton);

    const mainHallCheckbox = screen.getByRole("checkbox", {
      name: /Main Hall/i,
    });
    const terraceCheckbox = screen.getByRole("checkbox", { name: /Terrace/i });

    if ((mainHallCheckbox as HTMLInputElement).checked) {
      fireEvent.click(mainHallCheckbox);
    }
    if ((terraceCheckbox as HTMLInputElement).checked) {
      fireEvent.click(terraceCheckbox);
    }

    await waitFor(() => {
      expect(
        screen.getByText("Select at least one sector to display tables."),
      ).toBeInTheDocument();
    });
  });

  test("shows no-results empty state when filters match nothing", async () => {
    render(<ReservationTimeline />);

    await screen.findByText("John Doe");

    const searchInput = screen.getByPlaceholderText("Name or phone");
    fireEvent.change(searchInput, { target: { value: "No Match" } });

    await waitFor(() => {
      expect(
        screen.getByText("No reservations match your filters."),
      ).toBeInTheDocument();
    });
  });
});
