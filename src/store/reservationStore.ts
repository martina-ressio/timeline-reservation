import { create } from "zustand";
import { Reservation } from "../types/reservation";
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
  history: Reservation[][];
  historyIndex: number;
  addReservation: (reservation: Reservation) => void;
  addReservationsBatch: (reservations: Reservation[]) => void;
  updateReservation: (id: string, updates: Partial<Reservation>) => void;
  deleteReservation: (id: string) => void;
  deleteReservationsBatch: (ids: string[]) => void;
  undo: () => void;
  redo: () => void;
  saveHistory: () => void;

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

const HISTORY_LIMIT = 50;

const cloneReservations = (reservations: Reservation[]) =>
  reservations.map((reservation) => ({
    ...reservation,
    customer: { ...reservation.customer },
  }));

const pushHistoryState = (
  history: Reservation[][],
  historyIndex: number,
  nextReservations: Reservation[],
) => {
  const baseHistory = history.slice(0, historyIndex + 1);
  const updatedHistory = [...baseHistory, cloneReservations(nextReservations)];
  const trimmedHistory =
    updatedHistory.length > HISTORY_LIMIT
      ? updatedHistory.slice(updatedHistory.length - HISTORY_LIMIT)
      : updatedHistory;

  return {
    history: trimmedHistory,
    historyIndex: trimmedHistory.length - 1,
  };
};

const buildInitialReservations = () => cloneReservations(INITIAL_RESERVATIONS);

export const useReservationStore = create<ReservationStore>((set) => {
  const initialReservations = buildInitialReservations();

  return {
    reservations: initialReservations,
    history: [cloneReservations(initialReservations)],
    historyIndex: 0,

    addReservation: (reservation) =>
      set((state) => {
        const nextReservations = [...state.reservations, reservation];
        const { history, historyIndex } = pushHistoryState(
          state.history,
          state.historyIndex,
          nextReservations,
        );

        return {
          reservations: nextReservations,
          history,
          historyIndex,
        };
      }),

    addReservationsBatch: (reservationsToAdd) =>
      set((state) => {
        if (reservationsToAdd.length === 0) {
          return state;
        }

        const nextReservations = [...state.reservations, ...reservationsToAdd];
        const { history, historyIndex } = pushHistoryState(
          state.history,
          state.historyIndex,
          nextReservations,
        );

        return {
          reservations: nextReservations,
          history,
          historyIndex,
        };
      }),

    updateReservation: (id, updates) =>
      set((state) => {
        const nextReservations = state.reservations.map((reservation) =>
          reservation.id === id
            ? {
                ...reservation,
                ...updates,
                updatedAt: new Date().toISOString(),
              }
            : reservation,
        );

        const { history, historyIndex } = pushHistoryState(
          state.history,
          state.historyIndex,
          nextReservations,
        );

        return {
          reservations: nextReservations,
          history,
          historyIndex,
        };
      }),

    deleteReservation: (id) =>
      set((state) => {
        const nextReservations = state.reservations.filter(
          (reservation) => reservation.id !== id,
        );
        const { history, historyIndex } = pushHistoryState(
          state.history,
          state.historyIndex,
          nextReservations,
        );

        return {
          reservations: nextReservations,
          history,
          historyIndex,
        };
      }),

    deleteReservationsBatch: (ids) =>
      set((state) => {
        if (ids.length === 0) {
          return state;
        }

        const idsSet = new Set(ids);
        const nextReservations = state.reservations.filter(
          (reservation) => !idsSet.has(reservation.id),
        );

        const { history, historyIndex } = pushHistoryState(
          state.history,
          state.historyIndex,
          nextReservations,
        );

        return {
          reservations: nextReservations,
          history,
          historyIndex,
        };
      }),

    undo: () =>
      set((state) => {
        if (state.historyIndex <= 0) {
          return state;
        }

        const newIndex = state.historyIndex - 1;
        return {
          reservations: cloneReservations(state.history[newIndex]),
          historyIndex: newIndex,
        };
      }),

    redo: () =>
      set((state) => {
        if (state.historyIndex >= state.history.length - 1) {
          return state;
        }

        const newIndex = state.historyIndex + 1;
        return {
          reservations: cloneReservations(state.history[newIndex]),
          historyIndex: newIndex,
        };
      }),

    saveHistory: () =>
      set((state) => {
        const { history, historyIndex } = pushHistoryState(
          state.history,
          state.historyIndex,
          state.reservations,
        );

        return { history, historyIndex };
      }),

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
  };
});
