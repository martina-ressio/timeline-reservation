import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  reservationFormSchema,
  ReservationFormData,
  validatePartySize,
} from "../../schemas/reservationSchema";
import { Priority, Table, Reservation } from "../../types/reservation";
import { ReservationStatus } from "../../types/reservation";

interface ReservationModalProps {
  open: boolean;
  tables: Table[];
  onClose: () => void;
  onSubmit: (data: ReservationFormData) => void;
  defaultValues?: Partial<ReservationFormData>;
  editingReservation?: Reservation | null;
}

const statusOptions: ReservationStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SEATED",
  "FINISHED",
  "NO_SHOW",
  "CANCELLED",
];

const priorityOptions: Priority[] = ["STANDARD", "VIP", "LARGE_GROUP"];

const formatStatus = (status: ReservationStatus): string => {
  return status
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
};

const formatPriority = (priority: Priority): string => {
  if (priority === "VIP") return "VIP";
  return priority
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
};

const ReservationModal = ({
  open,
  tables,
  onClose,
  onSubmit,
  defaultValues,
  editingReservation,
}: ReservationModalProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setError,
  } = useForm<ReservationFormData>({
    resolver: zodResolver(reservationFormSchema),
    defaultValues: {
      customerName: "",
      phone: "",
      email: "",
      partySize: 2,
      duration: 90,
      status: "CONFIRMED",
      priority: "STANDARD",
      notes: "",
      startTime: "20:00",
      date: new Date().toISOString().slice(0, 10),
      tableId: tables[0]?.id ?? "",
      ...defaultValues,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        customerName: defaultValues?.customerName ?? "",
        phone: defaultValues?.phone ?? "",
        email: defaultValues?.email ?? "",
        partySize: defaultValues?.partySize ?? 2,
        duration: defaultValues?.duration ?? 90,
        status: defaultValues?.status ?? "CONFIRMED",
        priority: defaultValues?.priority ?? "STANDARD",
        notes: defaultValues?.notes ?? "",
        startTime: defaultValues?.startTime ?? "20:00",
        date: defaultValues?.date ?? new Date().toISOString().slice(0, 10),
        tableId: defaultValues?.tableId ?? tables[0]?.id ?? "",
      });
    }
  }, [open, defaultValues, tables, reset]);

  const selectedTableId = watch("tableId");
  const partySize = watch("partySize");

  const handleFormSubmit = (data: ReservationFormData) => {
    const selectedTable = tables.find((t) => t.id === data.tableId);
    if (
      selectedTable &&
      !validatePartySize(data.partySize, selectedTable.capacity)
    ) {
      setError("partySize", {
        type: "manual",
        message: `Party size must be between ${selectedTable.capacity.min} and ${selectedTable.capacity.max} for ${selectedTable.name}`,
      });
      return;
    }

    onSubmit(data);
  };

  if (!open) return null;

  const selectedTable = tables.find((t) => t.id === selectedTableId);
  const isPartySizeValid = selectedTable
    ? validatePartySize(partySize, selectedTable.capacity)
    : true;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {editingReservation ? "Edit Reservation" : "Create Reservation"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="space-y-4 px-6 py-5"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Customer name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                {...register("customerName")}
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.customerName
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              />
              {errors.customerName && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.customerName.message}
                </p>
              )}
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Phone <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                {...register("phone")}
                placeholder="Phone number"
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.phone
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              {...register("email")}
              placeholder="customer@example.com"
              className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                errors.email
                  ? "border-rose-300 focus:ring-rose-500"
                  : "border-slate-200 focus:ring-blue-500"
              }`}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                {...register("date")}
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.date
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              />
              {errors.date && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.date.message}
                </p>
              )}
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Start time <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                {...register("startTime")}
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.startTime
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              />
              {errors.startTime && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.startTime.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Party size <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                {...register("partySize", { valueAsNumber: true })}
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.partySize || !isPartySizeValid
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              />
              {errors.partySize && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.partySize.message}
                </p>
              )}
              {!errors.partySize && !isPartySizeValid && selectedTable && (
                <p className="mt-1 text-xs text-rose-600">
                  Must be {selectedTable.capacity.min}-
                  {selectedTable.capacity.max} for this table
                </p>
              )}
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Duration (min) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step={15}
                min={30}
                max={360}
                {...register("duration", { valueAsNumber: true })}
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.duration
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              />
              {errors.duration && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.duration.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Table <span className="text-rose-500">*</span>
              </label>
              <select
                {...register("tableId")}
                className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                  errors.tableId
                    ? "border-rose-300 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-blue-500"
                }`}
              >
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.name} ({table.capacity.min}-{table.capacity.max})
                  </option>
                ))}
              </select>
              {errors.tableId && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.tableId.message}
                </p>
              )}
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Status
              </label>
              <select
                {...register("status")}
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {formatStatus(status)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Priority
              </label>
              <select
                {...register("priority")}
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {priorityOptions.map((priority) => (
                  <option key={priority} value={priority}>
                    {formatPriority(priority)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-slate-700">Notes</label>
            <textarea
              {...register("notes")}
              className={`mt-1 rounded-lg border px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 ${
                errors.notes
                  ? "border-rose-300 focus:ring-rose-500"
                  : "border-slate-200 focus:ring-blue-500"
              }`}
              rows={3}
              placeholder="Special requests, dietary restrictions, etc."
            />
            {errors.notes && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.notes.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting
                ? "Saving..."
                : editingReservation
                  ? "Update Reservation"
                  : "Create Reservation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReservationModal;
