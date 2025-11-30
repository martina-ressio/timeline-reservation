import { z } from "zod";
import { ReservationStatus, Priority } from "../types/reservation";

export const reservationFormSchema = z.object({
  customerName: z
    .string()
    .min(1, "Customer name is required")
    .max(100, "Customer name is too long"),

  phone: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^[+]?[0-9\s\-().]+$/, "Invalid phone number format")
    .min(8, "Phone number is too short")
    .max(20, "Phone number is too long"),

  email: z.string().email("Invalid email address").optional().or(z.literal("")),

  partySize: z
    .number()
    .int("Party size must be a whole number")
    .min(1, "Party size must be at least 1")
    .max(50, "Party size cannot exceed 50"),

  duration: z
    .number()
    .int("Duration must be a whole number")
    .min(30, "Duration must be at least 30 minutes")
    .max(360, "Duration cannot exceed 6 hours"),

  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "SEATED",
    "FINISHED",
    "NO_SHOW",
    "CANCELLED",
  ] as const),

  priority: z.enum(["STANDARD", "VIP", "LARGE_GROUP"] as const),

  notes: z.string().max(500, "Notes are too long").optional(),

  startTime: z.string().min(1, "Start time is required"),

  date: z.string().min(1, "Date is required"),

  tableId: z.string().min(1, "Table selection is required"),
});

export type ReservationFormData = z.infer<typeof reservationFormSchema>;

export const validatePartySize = (
  partySize: number,
  tableCapacity: { min: number; max: number },
): boolean => {
  return partySize >= tableCapacity.min && partySize <= tableCapacity.max;
};
