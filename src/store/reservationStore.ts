import { create } from "zustand";
import { Reservation, Priority, ReservationStatus } from "../types/reservation";
import { INITIAL_RESERVATIONS } from "../data/reservations";

interface DragToCreateState {
  isActive: boolean;
  tableId: string | null;
  startX: number;
  currentX: number;
  startMinutes: number;
}

interface ReservationStore {
  reservations: Reservation[];
  addReservation: (reservation: Reservation) => void;
  updateReservation: (id: string, updates: Partial<Reservation>) => void;
  deleteReservation: (id: string) => void;

  dragToCreate: DragToCreateState;
  startDragToCreate: (
    tableId: string,
    startX: number,
    startMinutes: number,
  ) => void;
  updateDragToCreate: (currentX: number) => void;
  endDragToCreate: () => void;
  cancelDragToCreate: () => void;
}

const initialDragToCreateState: DragToCreateState = {
  isActive: false,
  tableId: null,
  startX: 0,
  currentX: 0,
  startMinutes: 0,
};

export const useReservationStore = create<ReservationStore>((set) => ({
  reservations: INITIAL_RESERVATIONS,

  addReservation: (reservation) =>
    set((state) => ({
      reservations: [...state.reservations, reservation],
    })),

  updateReservation: (id, updates) =>
    set((state) => ({
      reservations: state.reservations.map((r) =>
        r.id === id
          ? { ...r, ...updates, updatedAt: new Date().toISOString() }
          : r,
      ),
    })),

  deleteReservation: (id) =>
    set((state) => ({
      reservations: state.reservations.filter((r) => r.id !== id),
    })),

  dragToCreate: initialDragToCreateState,

  startDragToCreate: (tableId, startX, startMinutes) =>
    set({
      dragToCreate: {
        isActive: true,
        tableId,
        startX,
        currentX: startX,
        startMinutes,
      },
    }),

  updateDragToCreate: (currentX) =>
    set((state) => ({
      dragToCreate: {
        ...state.dragToCreate,
        currentX,
      },
    })),

  endDragToCreate: () =>
    set((state) => ({
      dragToCreate: {
        ...state.dragToCreate,
        isActive: false,
      },
    })),

  cancelDragToCreate: () =>
    set({
      dragToCreate: initialDragToCreateState,
    }),
}));
