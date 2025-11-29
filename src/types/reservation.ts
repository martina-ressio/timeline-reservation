export type UUID = string;
export type ISODateTime = string;
export type Minutes = number;

export type ReservationStatus =
    | "PENDING"
    | "CONFIRMED"
    | "SEATED"
    | "FINISHED"
    | "NO_SHOW"
    | "CANCELLED";

export type Priority = "STANDARD" | "VIP" | "LARGE_GROUP";

export interface Sector {
    id: UUID;
    name: string;
    color: string;
    sortOrder: number;
}

export interface Table {
    id: UUID;
    sectorId: UUID;
    name: string;
    capacity: { min: number; max: number };
    sortOrder: number;
}

export interface Customer {
    name: string;
    phone: string;
    email?: string;
    notes?: string;
}

export interface Reservation {
    id: UUID;
    tableId: UUID;
    customer: Customer;
    partySize: number;
    startTime: ISODateTime;
    endTime: ISODateTime;
    durationMinutes: Minutes;
    status: ReservationStatus;
    priority: Priority;
    notes?: string;
    source?: string;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
}

export type QuickCreateForm = {
    customerName: string;
    phone: string;
    partySize: string;
    duration: string;
    status: ReservationStatus;
    priority: Priority;
    notes: string;
    startTime: string;
};

export interface TimeSlot {
    time: string;
    isHour: boolean;
    isHalfHour: boolean;
    label: string;
    position: number;
}

export interface SectorWithTables extends Sector {
    tables: Table[];
}