import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeAll, afterAll, describe, test, expect } from "vitest";
import ReservationTimeline from "../src/components/timeline/ReservationTimeline";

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

  test("shows sector empty state when all sectors are deselected", async () => {
    render(<ReservationTimeline />);

    await screen.findByText("John Doe");

    const sectorButton = screen.getByRole("button", { name: /Sectors/i });
    fireEvent.click(sectorButton);

    const mainHallCheckbox = screen.getByRole("checkbox", { name: /Main Hall/i });
    const terraceCheckbox = screen.getByRole("checkbox", { name: /Terrace/i });

    if ((mainHallCheckbox as HTMLInputElement).checked) {
      fireEvent.click(mainHallCheckbox);
    }
    if ((terraceCheckbox as HTMLInputElement).checked) {
      fireEvent.click(terraceCheckbox);
    }

    await waitFor(() => {
      expect(
        screen.getByText("Select at least one sector to display tables.")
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
        screen.getByText("No reservations match your filters.")
      ).toBeInTheDocument();
    });
  });
});
