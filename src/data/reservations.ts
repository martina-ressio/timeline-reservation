import generatedReservations from "./generated-reservations.json";
import seedReservations from "./seed-reservations.json";
import {
  Reservation,
  ReservationStatus,
  Sector,
  Table,
} from "../types/reservation";

export const BASE_SLOT_WIDTH = 60;

export const SECTORS: Sector[] = [
  { id: "S1", name: "Main Room", color: "#3B82F6", sortOrder: 0 },
  { id: "S2", name: "Terrace", color: "#10B981", sortOrder: 1 },
];

export const TABLES: Table[] = [
  {
    id: "T1",
    sectorId: "S1",
    name: "Table 1",
    capacity: { min: 2, max: 2 },
    sortOrder: 0,
  },
  {
    id: "T2",
    sectorId: "S1",
    name: "Table 2",
    capacity: { min: 2, max: 2 },
    sortOrder: 1,
  },
  {
    id: "T3",
    sectorId: "S1",
    name: "Table 3",
    capacity: { min: 2, max: 4 },
    sortOrder: 2,
  },
  {
    id: "T4",
    sectorId: "S1",
    name: "Table 4",
    capacity: { min: 2, max: 4 },
    sortOrder: 3,
  },
  {
    id: "T5",
    sectorId: "S1",
    name: "Table 5",
    capacity: { min: 2, max: 4 },
    sortOrder: 4,
  },
  {
    id: "T6",
    sectorId: "S1",
    name: "Table 6",
    capacity: { min: 4, max: 6 },
    sortOrder: 5,
  },
  {
    id: "T7",
    sectorId: "S1",
    name: "Table 7",
    capacity: { min: 4, max: 6 },
    sortOrder: 6,
  },
  {
    id: "T8",
    sectorId: "S1",
    name: "Table 8",
    capacity: { min: 4, max: 8 },
    sortOrder: 7,
  },
  {
    id: "T9",
    sectorId: "S1",
    name: "Table 9",
    capacity: { min: 4, max: 8 },
    sortOrder: 8,
  },
  {
    id: "T10",
    sectorId: "S1",
    name: "Table 10",
    capacity: { min: 2, max: 4 },
    sortOrder: 9,
  },
  {
    id: "T11",
    sectorId: "S1",
    name: "Table 11",
    capacity: { min: 2, max: 2 },
    sortOrder: 10,
  },
  {
    id: "T12",
    sectorId: "S1",
    name: "Table 12",
    capacity: { min: 2, max: 4 },
    sortOrder: 11,
  },
  {
    id: "T13",
    sectorId: "S1",
    name: "Table 13",
    capacity: { min: 2, max: 3 },
    sortOrder: 12,
  },
  {
    id: "T14",
    sectorId: "S2",
    name: "Table 14",
    capacity: { min: 2, max: 4 },
    sortOrder: 0,
  },
  {
    id: "T15",
    sectorId: "S2",
    name: "Table 15",
    capacity: { min: 2, max: 4 },
    sortOrder: 1,
  },
  {
    id: "T16",
    sectorId: "S2",
    name: "Table 16",
    capacity: { min: 2, max: 4 },
    sortOrder: 2,
  },
  {
    id: "T17",
    sectorId: "S2",
    name: "Table 17",
    capacity: { min: 2, max: 4 },
    sortOrder: 3,
  },
  {
    id: "T18",
    sectorId: "S2",
    name: "Table 18",
    capacity: { min: 4, max: 6 },
    sortOrder: 4,
  },
  {
    id: "T19",
    sectorId: "S2",
    name: "Table 19",
    capacity: { min: 6, max: 8 },
    sortOrder: 5,
  },
  {
    id: "T20",
    sectorId: "S2",
    name: "Table 20",
    capacity: { min: 6, max: 8 },
    sortOrder: 6,
  },
];

export const STATUS_COLORS: Record<ReservationStatus, string> = {
  PENDING: "#FCD34D",
  CONFIRMED: "#3B82F6",
  SEATED: "#10B981",
  FINISHED: "#9CA3AF",
  NO_SHOW: "#EF4444",
  CANCELLED: "#6B7280",
};

const seedData = seedReservations as Reservation[];

export const DEFAULT_RESERVATIONS: Reservation[] = seedData;

const generated = (generatedReservations as Reservation[] | undefined) ?? [];
const shouldUseStressData = import.meta.env?.VITE_USE_STRESS_DATA === "true";

export const INITIAL_RESERVATIONS: Reservation[] =
  shouldUseStressData && generated.length > 0
    ? generated
    : DEFAULT_RESERVATIONS;
