import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  reservationFormSchema,
  ReservationFormData,
  validatePartySize,
} from "../../schemas/reservationSchema";
import { Priority, Table, Reservation } from "../../types/reservation";
import { ReservationStatus } from "../../types/reservation";
import { checkReservationConflict } from "../../helpers/conflicts.ts";
import {
  addMinutesToISO,
  buildISODateTime,
  formatISOToTimeLabel,
} from "../../helpers/datetime.ts";
import { START_HOUR, END_HOUR } from "../../constants/timeline.ts";
import { SECTORS } from "../../data/reservations.ts";

interface ReservationModalProps {
  open: boolean;
  tables: Table[];
  onClose: () => void;
  onSubmit: (data: ReservationFormData) => void;
  defaultValues?: Partial<ReservationFormData>;
  editingReservation?: Reservation | null;
  reservations: Reservation[];
}

type TableSuggestion = {
  table: Table;
  score: number;
  wastedSeats: number;
  isPreferredSector: boolean;
};

type NextAvailableOption = {
  tableId: string;
  tableName: string;
  sectorName: string;
  startISO: string;
  wastedSeats: number;
  offset: number;
};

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
  reservations,
}: ReservationModalProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setError,
    setValue,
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
  const startTimeValue = watch("startTime");
  const dateValue = watch("date");
  const durationValue = watch("duration");
  const [nextAvailableOptions, setNextAvailableOptions] = useState<
    NextAvailableOption[]
  >([]);
  const [nextAvailableError, setNextAvailableError] = useState<string | null>(
    null,
  );

  const currentTable = tables.find((table) => table.id === selectedTableId);
  const preferredSectorId = currentTable?.sectorId;

  const normalizedPartySize =
    typeof partySize === "number"
      ? partySize
      : Number.isFinite(Number(partySize))
        ? Number(partySize)
        : 0;

  const sectorNameMap = useMemo(() => {
    return SECTORS.reduce(
      (acc, sector) => {
        acc[sector.id] = sector.name;
        return acc;
      },
      {} as Record<string, string>,
    );
  }, []);

  const serviceStartMinutes = START_HOUR * 60;
  const serviceEndMinutes = END_HOUR * 60;
  const isWithinServiceWindow = (startISO: string, durationMinutes: number) => {
    const start = new Date(startISO);
    const end = new Date(startISO);
    end.setMinutes(end.getMinutes() + durationMinutes);

    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const endMinutes = end.getHours() * 60 + end.getMinutes();

    return (
      startMinutes >= serviceStartMinutes && endMinutes <= serviceEndMinutes
    );
  };

  const buildDraftReservation = (
    tableId: string,
    startISO: string,
    durationMinutes: number,
    size: number,
  ): Reservation => {
    const endISO = addMinutesToISO(startISO, durationMinutes);
    if (editingReservation) {
      return {
        ...editingReservation,
        tableId,
        partySize: size,
        startTime: startISO,
        endTime: endISO,
        durationMinutes,
      };
    }

    const timestamp = new Date().toISOString();
    return {
      id: "DRAFT",
      tableId,
      customer: { name: "Draft Guest", phone: "" },
      partySize: size,
      startTime: startISO,
      endTime: endISO,
      durationMinutes,
      status: "PENDING",
      priority: "STANDARD",
      notes: "",
      source: "app",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  };

  const evaluateTableForStart = (
    table: Table,
    startISO: string,
    size: number,
    durationMinutes: number,
    sectorPreference?: string,
  ): TableSuggestion | null => {
    if (!validatePartySize(size, table.capacity)) return null;

    const draft = buildDraftReservation(
      table.id,
      startISO,
      durationMinutes,
      size,
    );
    const conflict = checkReservationConflict(
      draft,
      reservations,
      editingReservation?.id,
    );
    if (conflict.hasConflict) return null;

    const wastedSeats = Math.max(0, table.capacity.max - size);
    const spread = table.capacity.max - table.capacity.min;
    const sectorBonus =
      sectorPreference && sectorPreference === table.sectorId ? 15 : 0;
    const perfectFitBonus = wastedSeats === 0 ? 10 : 0;
    const spreadPenalty = spread > 2 ? spread * 1.5 : 0;

    return {
      table,
      score:
        100 - wastedSeats * 4 - spreadPenalty + sectorBonus + perfectFitBonus,
      wastedSeats,
      isPreferredSector: sectorPreference === table.sectorId,
    };
  };

  const tableSuggestions = useMemo(() => {
    if (
      !normalizedPartySize ||
      !startTimeValue ||
      !dateValue ||
      !durationValue ||
      tables.length === 0
    ) {
      return [];
    }

    const startISO = buildISODateTime(dateValue, startTimeValue);
    const suggestions = tables
      .map((table) =>
        evaluateTableForStart(
          table,
          startISO,
          normalizedPartySize,
          durationValue,
          preferredSectorId,
        ),
      )
      .filter(Boolean) as TableSuggestion[];

    return suggestions
      .sort((a, b) => {
        if (b.score === a.score) {
          return a.wastedSeats - b.wastedSeats;
        }
        return b.score - a.score;
      })
      .slice(0, 3);
  }, [
    normalizedPartySize,
    startTimeValue,
    dateValue,
    durationValue,
    tables,
    reservations,
    editingReservation,
    preferredSectorId,
  ]);

  const hasTimeConflict = useMemo(() => {
    if (
      !currentTable ||
      !normalizedPartySize ||
      !startTimeValue ||
      !dateValue ||
      !durationValue
    ) {
      return false;
    }

    const startISO = buildISODateTime(dateValue, startTimeValue);
    const draft = buildDraftReservation(
      currentTable.id,
      startISO,
      durationValue,
      normalizedPartySize,
    );
    const conflict = checkReservationConflict(
      draft,
      reservations,
      editingReservation?.id,
    );
    return conflict.hasConflict;
  }, [
    currentTable,
    normalizedPartySize,
    startTimeValue,
    dateValue,
    durationValue,
    reservations,
    editingReservation,
  ]);

  useEffect(() => {
    setNextAvailableOptions([]);
    setNextAvailableError(null);
  }, [
    selectedTableId,
    startTimeValue,
    dateValue,
    normalizedPartySize,
    durationValue,
  ]);

  const handleSuggestionSelect = (tableId: string) => {
    setValue("tableId", tableId, { shouldDirty: true, shouldTouch: true });
  };

  const handleFindNextAvailable = () => {
    if (
      !normalizedPartySize ||
      !startTimeValue ||
      !dateValue ||
      !durationValue
    ) {
      setNextAvailableError(
        "Set date, time, party size, and duration before searching.",
      );
      setNextAvailableOptions([]);
      return;
    }

    const baseStartISO = buildISODateTime(dateValue, startTimeValue);
    const offsets = [-60, -30, -15, 15, 30, 60];
    const results: NextAvailableOption[] = [];
    const seen = new Set<string>();

    offsets.forEach((offset) => {
      const candidateStart = addMinutesToISO(baseStartISO, offset);
      if (!isWithinServiceWindow(candidateStart, durationValue)) {
        return;
      }

      const suggestions = tables
        .map((table) =>
          evaluateTableForStart(
            table,
            candidateStart,
            normalizedPartySize,
            durationValue,
            preferredSectorId,
          ),
        )
        .filter(Boolean) as TableSuggestion[];

      if (suggestions.length === 0) return;
      const best = suggestions[0];
      const timeLabel = formatISOToTimeLabel(candidateStart);
      const key = `${best.table.id}-${timeLabel}`;
      if (seen.has(key)) return;
      seen.add(key);

      results.push({
        tableId: best.table.id,
        tableName: best.table.name,
        sectorName: sectorNameMap[best.table.sectorId] ?? "Unknown sector",
        startISO: candidateStart,
        wastedSeats: best.wastedSeats,
        offset,
      });
    });

    setNextAvailableOptions(results);
    if (results.length === 0) {
      setNextAvailableError("No open slots found within ±60 minutes.");
    } else {
      setNextAvailableError(null);
    }
  };

  const handleApplyNextOption = (option: NextAvailableOption) => {
    const newDate = option.startISO.slice(0, 10);
    const newTime = formatISOToTimeLabel(option.startISO);
    setValue("date", newDate, { shouldDirty: true, shouldTouch: true });
    setValue("startTime", newTime, { shouldDirty: true, shouldTouch: true });
    setValue("tableId", option.tableId, {
      shouldDirty: true,
      shouldTouch: true,
    });
  };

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

  const isPartySizeValid = currentTable
    ? validatePartySize(partySize, currentTable.capacity)
    : true;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex flex-col w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-6 py-4 flex-shrink-0">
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
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="space-y-4 px-6 py-5 overflow-y-auto flex-1">
            <input type="hidden" {...register("tableId")} />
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
              <label className="text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                {...register("email")}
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

            {hasTimeConflict && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      Selected slot is unavailable.
                    </p>
                    <p className="text-xs text-amber-800">
                      Let&apos;s search the surrounding hour for free tables.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleFindNextAvailable}
                    className="rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-amber-400"
                  >
                    Find next available
                  </button>
                </div>
                {nextAvailableError && (
                  <p className="mt-2 text-xs text-amber-800">
                    {nextAvailableError}
                  </p>
                )}
                {nextAvailableOptions.length > 0 && (
                  <div className="mt-3 grid gap-2">
                    {nextAvailableOptions.map((option) => {
                      const timeLabel = formatISOToTimeLabel(option.startISO);
                      const offsetLabel =
                        option.offset > 0
                          ? `+${option.offset} min`
                          : `${option.offset} min`;
                      return (
                        <button
                          key={`${option.tableId}-${option.startISO}`}
                          type="button"
                          onClick={() => handleApplyNextOption(option)}
                          className="flex w-full items-center justify-between rounded-xl border border-amber-200 bg-white px-4 py-2 text-left text-sm text-slate-800 transition hover:border-amber-300"
                        >
                          <div>
                            <p className="font-semibold">
                              {timeLabel} · {option.tableName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {option.sectorName} · {offsetLabel}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-emerald-600">
                            {option.wastedSeats === 0
                              ? "Perfect fit"
                              : `${option.wastedSeats} extra seat${
                                  option.wastedSeats === 1 ? "" : "s"
                                }`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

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
                {!errors.partySize && !isPartySizeValid && currentTable && (
                  <p className="mt-1 text-xs text-rose-600">
                    Must be {currentTable.capacity.min}-
                    {currentTable.capacity.max} for this table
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

            <div className="grid gap-4 md:grid-cols-2">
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

            {tableSuggestions.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">
                    Smart table suggestions
                  </p>
                  <span className="text-xs text-slate-500">
                    Best fit for {partySize} guests at {startTimeValue}
                  </span>
                </div>
                <div className="mt-3 grid gap-2">
                  {tableSuggestions.map((suggestion) => {
                    const isSelected = suggestion.table.id === selectedTableId;
                    return (
                      <button
                        key={suggestion.table.id}
                        type="button"
                        onClick={() =>
                          handleSuggestionSelect(suggestion.table.id)
                        }
                        className={`flex w-full items-start justify-between rounded-xl border px-4 py-3 text-left transition hover:border-emerald-400 hover:bg-white ${
                          isSelected
                            ? "border-emerald-500 bg-white shadow-sm"
                            : "border-slate-200 bg-white/80"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-800">
                            {suggestion.table.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Seats {suggestion.table.capacity.min}-
                            {suggestion.table.capacity.max} ·{" "}
                            {sectorNameMap[suggestion.table.sectorId] ??
                              "Unknown sector"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-semibold text-emerald-600">
                            {suggestion.wastedSeats === 0
                              ? "Perfect fit"
                              : `${suggestion.wastedSeats} extra seat${
                                  suggestion.wastedSeats === 1 ? "" : "s"
                                }`}
                          </p>
                          {suggestion.isPreferredSector && (
                            <p className="text-[11px] text-emerald-500">
                              Matches sector preference
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col">
              <label className="text-sm font-medium text-slate-700">
                Notes
              </label>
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
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 flex-shrink-0">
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
