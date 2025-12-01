import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import TimelineHeader from "./TimelineHeader.tsx";
import SectorSection from "./SectorSection.tsx";
import TimelineToolbar from "./TimelineToolbar.tsx";
import ReservationModal from "./ReservationModal.tsx";
import ContextMenu, { ContextMenuSection } from "../shared/ContextMenu.tsx";
import Toast from "../shared/Toast.tsx";
import ConfirmDialog from "../shared/ConfirmDialog.tsx";
import { SECTORS, TABLES } from "../../data/reservations.ts";
import { useReservationStore } from "../../store/reservationStore.ts";
import { ReservationFormData } from "../../schemas/reservationSchema.ts";

import {
  TABLE_COLUMN_WIDTH,
  EXTRA_RIGHT_PADDING,
  START_HOUR,
  END_HOUR,
} from "../../constants/timeline.ts";

import {
  buildTimeSlots,
  computeCurrentTimeOffset,
  buildSectorsWithTables,
  BASE_SLOT_WIDTH,
  calculateReservationOffset,
  pixelToMinutes,
  snapToGrid,
  minutesToISODateTime,
} from "../../helpers/timeline.ts";

import {
  Priority,
  Reservation,
  ReservationStatus,
  Table,
} from "../../types/reservation.ts";
import {
  checkReservationConflict,
  evaluateReservationConflicts,
  ConflictCheck,
} from "../../helpers/conflicts.ts";
import DraggingReservation from "./DraggingReservation.tsx";

const STATUS_OPTIONS: ReservationStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SEATED",
  "FINISHED",
  "NO_SHOW",
  "CANCELLED",
];

const ZOOM_LEVELS = [50, 75, 100, 125, 150];

const FALLBACK_DATE = new Date().toISOString().slice(0, 10);

const PRIORITY_OPTIONS: Priority[] = ["STANDARD", "VIP", "LARGE_GROUP"];

const generateReservationId = () =>
  `RES_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

const cloneReservation = (reservation: Reservation): Reservation => ({
  ...reservation,
  customer: { ...reservation.customer },
});

type ClipboardPayload = {
  reservations: Reservation[];
  minStartTime: string;
  baseTableIndex: number;
};

const formatTimeInput = (iso: string) => {
  const date = new Date(iso);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const ReservationTimeline = () => {
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasInitializedScroll = useRef(false);
  const [expandedSectors, setExpandedSectors] = useState<Set<string>>(
    () => new Set(SECTORS.map((s) => s.id)),
  );

  const {
    reservations,
    addReservation,
    addReservationsBatch,
    updateReservation,
    deleteReservation,
    deleteReservationsBatch,
    undo,
    redo,
    dragToCreate,
    cancelDragToCreate,
  } = useReservationStore();
  const [selectedSectors, setSelectedSectors] = useState<Set<string>>(
    () => new Set(SECTORS.map((s) => s.id)),
  );
  const [selectedStatuses, setSelectedStatuses] = useState<
    Set<ReservationStatus>
  >(() => new Set(STATUS_OPTIONS));
  const [selectedPriorities, setSelectedPriorities] = useState<Set<Priority>>(
    () => new Set(PRIORITY_OPTIONS),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => {
    const firstReservation = reservations[0];
    return firstReservation
      ? firstReservation.startTime.slice(0, 10)
      : FALLBACK_DATE;
  });
  const [zoom, setZoom] = useState(100);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDefaultValues, setModalDefaultValues] = useState<
    Partial<ReservationFormData> | undefined
  >();
  const [editingReservation, setEditingReservation] =
    useState<Reservation | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);
  const [dragStartReservation, setDragStartReservation] =
    useState<Reservation | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    reservation: Reservation;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "error" | "success" | "warning" | "info";
  } | null>(null);
  const [selectedReservationIds, setSelectedReservationIds] = useState<
    Set<string>
  >(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const clipboardRef = useRef<ClipboardPayload | null>(null);
  const cursorPositionRef = useRef<{ tableId: string; minutes: number } | null>(
    null,
  );
  const [conflictSuggestion, setConflictSuggestion] = useState<string | null>(
    null,
  );
  type ConfirmDialogState = {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  };
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(
    null,
  );

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    }),
  );

  const slotWidth = (BASE_SLOT_WIDTH * zoom) / 100;
  const timeSlots = useMemo(() => buildTimeSlots(slotWidth), [slotWidth]);
  const slotsWidth = timeSlots.length * slotWidth;
  const timelineWidth = TABLE_COLUMN_WIDTH + slotsWidth;
  const scrollableTimelineWidth = timelineWidth + EXTRA_RIGHT_PADDING;
  const currentTimeOffset = computeCurrentTimeOffset(slotWidth);
  const sectorsWithTables = useMemo(() => buildSectorsWithTables(), []);
  const tablesById = useMemo(() => {
    return TABLES.reduce(
      (acc, table) => {
        acc[table.id] = table;
        return acc;
      },
      {} as Record<string, Table>,
    );
  }, []);
  const tableIndexMap = useMemo(() => {
    return TABLES.reduce(
      (acc, table, index) => {
        acc[table.id] = index;
        return acc;
      },
      {} as Record<string, number>,
    );
  }, []);
  const reservationsById = useMemo(() => {
    return reservations.reduce(
      (acc, reservation) => {
        acc[reservation.id] = reservation;
        return acc;
      },
      {} as Record<string, Reservation>,
    );
  }, [reservations]);
  const reservationConflicts = useMemo(
    () => evaluateReservationConflicts(reservations, tablesById),
    [reservations, tablesById],
  );
  const getFirstAvailableTableId = () => {
    const firstVisible = TABLES.find((table) =>
      selectedSectors.has(table.sectorId),
    );
    return firstVisible?.id ?? TABLES[0]?.id ?? "";
  };

  const updateCursorPosition = useCallback(
    (tableId: string, minutes: number) => {
      cursorPositionRef.current = { tableId, minutes };
    },
    [],
  );

  const handleTimelineMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;

      const target = event.target as HTMLElement | null;
      if (!target) return;

      if (target.closest("[data-reservation-block]")) {
        return;
      }

      const rowElement = target.closest<HTMLElement>("[data-table-row]");
      if (!rowElement) return;

      const tableId = rowElement.dataset.tableId;
      if (!tableId) return;

      const rect = rowElement.getBoundingClientRect();
      const offsetX = event.clientX - rect.left;
      const minutes = Math.max(0, pixelToMinutes(offsetX, slotWidth));

      updateCursorPosition(tableId, minutes);
    },
    [slotWidth, updateCursorPosition],
  );

  const closeConfirmDialog = () => setConfirmDialog(null);

  const openConfirmDialog = (
    config: Omit<ConfirmDialogState, "onConfirm"> & {
      onConfirm: () => void;
    },
  ) => {
    setConfirmDialog({
      ...config,
      onConfirm: () => {
        closeConfirmDialog();
        config.onConfirm();
      },
      onCancel: () => {
        closeConfirmDialog();
        config.onCancel?.();
      },
    });
  };

  const serviceStartMinutes = START_HOUR * 60;
  const serviceEndMinutes = END_HOUR * 60;
  const isWithinServiceHours = (startISO: string, endISO: string) => {
    const start = new Date(startISO);
    const end = new Date(endISO);
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const endMinutes = end.getHours() * 60 + end.getMinutes();
    return (
      startMinutes >= serviceStartMinutes && endMinutes <= serviceEndMinutes
    );
  };

  const suggestAlternativeTables = (
    reservation: Reservation,
    excludeTableId?: string,
  ) => {
    const fittingTables = TABLES.filter((table) => {
      if (table.id === excludeTableId) return false;
      const fitsCapacity =
        reservation.partySize >= table.capacity.min &&
        reservation.partySize <= table.capacity.max;
      if (!fitsCapacity) return false;
      const tempReservation = { ...reservation, tableId: table.id };
      const conflict = checkReservationConflict(
        tempReservation,
        reservations,
        reservation.id,
      );
      return !conflict.hasConflict;
    });
    return fittingTables.slice(0, 3);
  };

  const suggestAlternativeTimes = (reservation: Reservation) => {
    const offsets = [-30, -15, 15, 30];
    const suggestions: string[] = [];
    offsets.forEach((offset) => {
      const shiftedStart = addMinutesToISO(reservation.startTime, offset);
      const shiftedReservation = {
        ...reservation,
        startTime: shiftedStart,
        endTime: addMinutesToISO(shiftedStart, reservation.durationMinutes),
      };
      if (
        !isWithinServiceHours(
          shiftedReservation.startTime,
          shiftedReservation.endTime,
        )
      ) {
        return;
      }
      const conflict = checkReservationConflict(
        shiftedReservation,
        reservations,
        reservation.id,
      );
      if (!conflict.hasConflict) {
        suggestions.push(shiftedReservation.startTime.slice(11, 16));
      }
    });
    return Array.from(new Set(suggestions)).slice(0, 3);
  };

  const showConflictSuggestions = (reservation: Reservation) => {
    const tables = suggestAlternativeTables(reservation, reservation.tableId);
    const times = suggestAlternativeTimes(reservation);
    const tableText =
      tables.length > 0
        ? `Suggested tables: ${tables.map((table) => table.name).join(", ")}.`
        : "";
    const timeText = times.length > 0 ? `Open times: ${times.join(", ")}.` : "";
    const detailText = [tableText, timeText].filter(Boolean).join(" ");

    if (!detailText) {
      setConflictSuggestion(null);
      setToast({
        message: "Conflict detected. Try another table or time slot.",
        type: "warning",
      });
      return;
    }

    setConflictSuggestion(detailText);
    setToast({
      message: `Conflict detected. ${detailText}`,
      type: "warning",
    });
  };

  const canOverrideConflict = (conflict: ConflictCheck) => {
    if (!conflict.hasConflict) return true;
    const nonOverlapReasons = conflict.reasons.filter(
      (reason) => reason !== "overlap",
    );
    return nonOverlapReasons.length === 0;
  };

  const promptConflictOverride = (onConfirm: () => void) =>
    openConfirmDialog({
      title: "Conflict detected",
      message: conflictSuggestion
        ? conflictSuggestion
        : "Do you want to keep this action anyway? You can resolve the conflict later on the timeline.",
      confirmLabel: "Proceed anyway",
      cancelLabel: "Cancel",
      danger: true,
      onConfirm,
    });

  const handleCopySelected = useCallback(() => {
    if (selectedReservationIds.size === 0) return;

    const selected = reservations.filter((reservation) =>
      selectedReservationIds.has(reservation.id),
    );

    if (selected.length === 0) return;

    const sorted = [...selected].sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );

    clipboardRef.current = {
      reservations: sorted.map(cloneReservation),
      minStartTime: sorted[0].startTime,
      baseTableIndex: tableIndexMap[sorted[0].tableId] ?? 0,
    };
  }, [reservations, selectedReservationIds, tableIndexMap]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedReservationIds.size === 0) return;

    const selected = reservations.filter((reservation) =>
      selectedReservationIds.has(reservation.id),
    );

    if (selected.length === 0) return;

    const duplicates = selected.map((reservation) => {
      const timestamp = new Date().toISOString();
      return {
        ...cloneReservation(reservation),
        id: generateReservationId(),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    });

    addReservationsBatch(duplicates);
    setSelectedReservationIds(
      new Set(duplicates.map((reservation) => reservation.id)),
    );
  }, [addReservationsBatch, reservations, selectedReservationIds]);

  const handlePasteFromClipboard = useCallback(() => {
    const payload = clipboardRef.current;
    if (!payload || payload.reservations.length === 0) return;

    const cursor = cursorPositionRef.current;
    if (!cursor) {
      setToast({
        message: "Move the pointer over a table before pasting.",
        type: "info",
      });
      return;
    }

    const targetTableIndex = tableIndexMap[cursor.tableId];
    if (typeof targetTableIndex === "undefined") return;

    const baseDate = selectedDate
      ? new Date(`${selectedDate}T00:00:00`)
      : new Date(payload.minStartTime);
    const baseStartTime = minutesToISODateTime(cursor.minutes, baseDate);

    const newReservations = payload.reservations.flatMap((reservation) => {
      const diffMinutes = Math.round(
        (new Date(reservation.startTime).getTime() -
          new Date(payload.minStartTime).getTime()) /
          (1000 * 60),
      );
      const newStartTime = addMinutesToISO(baseStartTime, diffMinutes);
      const newEndTime = addMinutesToISO(
        newStartTime,
        reservation.durationMinutes,
      );

      const sourceTableIndex =
        tableIndexMap[reservation.tableId] ?? payload.baseTableIndex;
      const tableDelta = sourceTableIndex - payload.baseTableIndex;
      const targetIndex = Math.min(
        TABLES.length - 1,
        Math.max(0, targetTableIndex + tableDelta),
      );
      const targetTable = TABLES[targetIndex] ?? TABLES[targetTableIndex];
      const timestamp = new Date().toISOString();

      if (!isWithinServiceHours(newStartTime, newEndTime)) {
        return [];
      }

      return [
        {
          ...cloneReservation(reservation),
          id: generateReservationId(),
          tableId: targetTable.id,
          startTime: newStartTime,
          endTime: newEndTime,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ];
    });

    if (newReservations.length === 0) {
      setToast({
        message: "No hay espacio disponible en el horario seleccionado.",
        type: "info",
      });
      return;
    }

    addReservationsBatch(newReservations);
    setSelectedReservationIds(
      new Set(newReservations.map((reservation) => reservation.id)),
    );
  }, [addReservationsBatch, selectedDate, setToast, tableIndexMap]);

  const handleUndoAction = useCallback(() => {
    undo();
    setSelectedReservationIds(new Set());
  }, [undo]);

  const handleRedoAction = useCallback(() => {
    redo();
    setSelectedReservationIds(new Set());
  }, [redo]);

  const closeModal = () => {
    setIsModalOpen(false);
    setModalDefaultValues(undefined);
    setEditingReservation(null);
  };

  const openCreateModal = useCallback(
    (overrides: Partial<ReservationFormData> = {}) => {
      setModalDefaultValues({
        tableId: getFirstAvailableTableId(),
        status: "CONFIRMED",
        priority: "STANDARD",
        partySize: 2,
        duration: 90,
        startTime: "20:00",
        ...overrides,
      });
      setEditingReservation(null);
      setIsModalOpen(true);

      cancelDragToCreate();
    },
    [cancelDragToCreate],
  );

  const openEditModal = (reservation: Reservation) => {
    setModalDefaultValues({
      customerName: reservation.customer.name,
      phone: reservation.customer.phone,
      email: reservation.customer.email,
      partySize: reservation.partySize,
      duration: reservation.durationMinutes,
      status: reservation.status,
      priority: reservation.priority,
      notes: reservation.notes,
      startTime: formatTimeInput(reservation.startTime),
      date: reservation.startTime.slice(0, 10),
      tableId: reservation.tableId,
    });
    setEditingReservation(reservation);
    setIsModalOpen(true);
  };

  const handleReservationContextMenu = (
    reservation: Reservation,
    x: number,
    y: number,
  ) => {
    setContextMenu({ x, y, reservation });
  };

  const closeContextMenu = () => {
    setContextMenu(null);
  };

  const handleChangeStatus = (status: ReservationStatus) => {
    if (contextMenu) {
      updateReservation(contextMenu.reservation.id, { status });
      closeContextMenu();
    }
  };

  const handleDeleteReservation = () => {
    if (!contextMenu) return;
    const reservation = contextMenu.reservation;
    openConfirmDialog({
      title: "Delete reservation",
      message: `Delete reservation for ${reservation.customer.name}? This action cannot be undone.`,
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      danger: true,
      onConfirm: () => {
        deleteReservation(reservation.id);
        closeContextMenu();
      },
    });
  };

  const handleDuplicateReservation = () => {
    if (contextMenu) {
      const original = contextMenu.reservation;
      const timestamp = new Date().toISOString();
      const newReservation: Reservation = {
        ...cloneReservation(original),
        id: generateReservationId(),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      addReservation(newReservation);
      closeContextMenu();
    }
  };

  const buildISODateTime = (dateStr: string, timeStr: string) => {
    const date = new Date(`${dateStr}T${timeStr}:00`);
    return date.toISOString();
  };

  const addMinutesToISO = (iso: string, minutes: number) => {
    const date = new Date(iso);
    date.setMinutes(date.getMinutes() + minutes);
    return date.toISOString();
  };

  const subtractMinutesFromISO = (iso: string, minutes: number) => {
    const date = new Date(iso);
    date.setMinutes(date.getMinutes() - minutes);
    return date.toISOString();
  };

  const handleReservationResize = (
    reservationId: string,
    newDuration: number,
    resizeLeft: boolean,
  ) => {
    const reservation = reservations.find((r) => r.id === reservationId);
    if (!reservation) return;

    let newStartTime: string;
    let newEndTime: string;

    if (resizeLeft) {
      const originalEndTime = reservation.endTime;
      newStartTime = subtractMinutesFromISO(originalEndTime, newDuration);
      newEndTime = originalEndTime;
    } else {
      newStartTime = reservation.startTime;
      newEndTime = addMinutesToISO(newStartTime, newDuration);
    }

    if (!isWithinServiceHours(newStartTime, newEndTime)) {
      setToast({
        message: "Reservation must stay within service hours.",
        type: "warning",
      });
      return;
    }

    const tempReservation: Reservation = {
      ...reservation,
      startTime: newStartTime,
      endTime: newEndTime,
      durationMinutes: newDuration,
    };

    const conflict = checkReservationConflict(
      tempReservation,
      reservations,
      reservationId,
    );

    if (conflict.hasConflict) {
      showConflictSuggestions(tempReservation);
      if (canOverrideConflict(conflict)) {
        promptConflictOverride(() =>
          updateReservation(reservationId, {
            startTime: newStartTime,
            endTime: newEndTime,
            durationMinutes: newDuration,
          }),
        );
      }
      return;
    }

    updateReservation(reservationId, {
      startTime: newStartTime,
      endTime: newEndTime,
      durationMinutes: newDuration,
    });
  };

  const normalizedSearchQuery = searchQuery.trim().toLowerCase();

  const filteredReservations = useMemo(() => {
    return reservations.filter((reservation) => {
      const table = tablesById[reservation.tableId];
      if (!table) return false;
      if (!selectedSectors.has(table.sectorId)) return false;
      if (!selectedStatuses.has(reservation.status)) return false;
      if (!selectedPriorities.has(reservation.priority)) return false;
      if (selectedDate) {
        const reservationDate = reservation.startTime.slice(0, 10);
        if (reservationDate !== selectedDate) {
          return false;
        }
      }

      if (normalizedSearchQuery) {
        const combinedFields = `${reservation.customer.name} ${
          reservation.customer.phone ?? ""
        }`.toLowerCase();
        if (!combinedFields.includes(normalizedSearchQuery)) {
          return false;
        }
      }

      return true;
    });
  }, [
    reservations,
    tablesById,
    selectedSectors,
    selectedStatuses,
    selectedPriorities,
    selectedDate,
    normalizedSearchQuery,
  ]);

  const filteredReservationsByTable = useMemo(() => {
    const map: Record<string, Reservation[]> = {};
    filteredReservations.forEach((reservation) => {
      if (!map[reservation.tableId]) {
        map[reservation.tableId] = [];
      }
      map[reservation.tableId].push(reservation);
    });
    Object.values(map).forEach((entries) =>
      entries.sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      ),
    );
    return map;
  }, [filteredReservations]);

  const visibleSectors = useMemo(
    () => sectorsWithTables.filter((sector) => selectedSectors.has(sector.id)),
    [sectorsWithTables, selectedSectors],
  );

  const earliestReservationOffset = useMemo(() => {
    if (filteredReservations.length === 0) return 0;
    const earliestReservation = filteredReservations.reduce(
      (earliest, curr) =>
        new Date(curr.startTime) < new Date(earliest.startTime)
          ? curr
          : earliest,
      filteredReservations[0],
    );
    return calculateReservationOffset(earliestReservation.startTime, slotWidth);
  }, [filteredReservations, slotWidth]);

  const toggleSector = (sectorId: string) => {
    setExpandedSectors((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(sectorId)) {
        newSet.delete(sectorId);
      } else {
        newSet.add(sectorId);
      }
      return newSet;
    });
  };

  const isExpanded = (sectorId: string) => {
    return expandedSectors.has(sectorId);
  };

  const handleFilterSectorToggle = (sectorId: string) => {
    setSelectedSectors((prev) => {
      const next = new Set(prev);
      if (next.has(sectorId)) {
        next.delete(sectorId);
      } else {
        next.add(sectorId);
      }
      return next;
    });
  };

  const handleStatusToggle = (status: ReservationStatus) => {
    setSelectedStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
  };

  const handleReservationSelect = (reservation: Reservation) => {
    setSelectedReservationIds((prev) => {
      const next = new Set(prev);
      if (next.has(reservation.id)) {
        next.delete(reservation.id);
      } else {
        next.add(reservation.id);
      }
      return next;
    });
  };

  const handleReservationDoubleClick = (reservation: Reservation) => {
    setSelectedReservationIds(new Set());
    openEditModal(reservation);
  };

  const handleConfirmDelete = () => {
    deleteReservationsBatch(Array.from(selectedReservationIds));
    setSelectedReservationIds(new Set());
    setShowDeleteConfirm(false);
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  const handlePriorityToggle = (priority: Priority) => {
    setSelectedPriorities((prev) => {
      const next = new Set(prev);
      if (next.has(priority)) {
        next.delete(priority);
      } else {
        next.add(priority);
      }
      return next;
    });
  };

  const handleResetFilters = () => {
    setSelectedSectors(new Set(SECTORS.map((s) => s.id)));
    setSelectedStatuses(new Set(STATUS_OPTIONS));
    setSelectedPriorities(new Set(PRIORITY_OPTIONS));
    setSearchQuery("");
    setSelectedDate(reservations[0]?.startTime.slice(0, 10) ?? FALLBACK_DATE);
    setZoom(100);
  };

  const handleCreateReservation = () => {
    openCreateModal();
  };
  const handleModalSubmit = (data: ReservationFormData) => {
    const startISO = buildISODateTime(data.date, data.startTime);
    const endISO = addMinutesToISO(startISO, data.duration);
    const nowISO = new Date().toISOString();

    if (!isWithinServiceHours(startISO, endISO)) {
      setToast({
        message: "Reservation must stay within service hours.",
        type: "warning",
      });
      return;
    }

    const updatedReservation: Reservation = {
      ...(editingReservation ?? {
        id: generateReservationId(),
        createdAt: nowISO,
        source: "app",
      }),
      tableId: data.tableId,
      customer: {
        name: data.customerName,
        phone: data.phone,
        email: data.email || undefined,
      },
      partySize: data.partySize,
      startTime: startISO,
      endTime: endISO,
      durationMinutes: data.duration,
      status: data.status,
      priority: data.priority,
      notes: data.notes || undefined,
      updatedAt: nowISO,
    };

    const conflict = checkReservationConflict(
      updatedReservation,
      reservations,
      editingReservation?.id,
    );

    const saveReservation = () => {
      if (editingReservation) {
        updateReservation(editingReservation.id, updatedReservation);
      } else {
        addReservation(updatedReservation);
      }
      closeModal();
    };

    if (conflict.hasConflict) {
      showConflictSuggestions(updatedReservation);
      if (!canOverrideConflict(conflict)) {
        return;
      }
      promptConflictOverride(saveReservation);
      return;
    }

    saveReservation();
  };

  const hasVisibleSectors = visibleSectors.length > 0;
  const hasReservationsToShow = filteredReservations.length > 0;
  const hasAnyReservations = reservations.length > 0;
  const shouldRenderTimeline = hasVisibleSectors && hasReservationsToShow;

  let emptyStateTitle = "";
  let emptyStateSubtitle = "";
  let showCreateButton = false;

  if (!hasVisibleSectors) {
    emptyStateTitle = "Select at least one sector to display tables.";
    emptyStateSubtitle =
      "Use the sector filter above to bring tables into view.";
  } else if (!hasReservationsToShow) {
    if (!hasAnyReservations) {
      emptyStateTitle = "No reservations yet. Get started by creating one!";
      emptyStateSubtitle =
        "Click the button below or drag on the timeline to create a reservation.";
      showCreateButton = true;
    } else {
      emptyStateTitle = "No reservations match your filters.";
      emptyStateSubtitle =
        "Try adjusting your filters, resetting them, or creating a new reservation.";
    }
  }

  const handleContentScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (headerRef.current) {
      headerRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  const handleHeaderScrollSync = (scrollLeft: number) => {
    if (contentRef.current) {
      contentRef.current.scrollLeft = scrollLeft;
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over, active, delta } = event;

    if (!over || !active) {
      setHasConflict(false);
      return;
    }

    if (!dragStartReservation) {
      setHasConflict(false);
      return;
    }

    let targetTableId: string;
    if (over.data?.current?.type === "table") {
      targetTableId = over.data.current.tableId as string;
    } else if (over.data?.current?.type === "reservation") {
      targetTableId = over.data.current.reservation.tableId as string;
    } else {
      targetTableId = dragStartReservation.tableId;
    }

    if (!targetTableId) {
      setHasConflict(false);
      return;
    }

    const targetTable = tablesById[targetTableId];
    if (!targetTable) {
      setHasConflict(false);
      return;
    }

    const partySize = dragStartReservation.partySize;
    const capacityValid =
      partySize >= targetTable.capacity.min &&
      partySize <= targetTable.capacity.max;

    if (!capacityValid) {
      setHasConflict(true);
      return;
    }

    const snappedDeltaX = snapToGrid(delta.x, slotWidth);
    const minutesDelta = pixelToMinutes(snappedDeltaX, slotWidth);

    const dragStartDate = new Date(dragStartReservation.startTime);
    const dragStartHours = dragStartDate.getHours();
    const dragStartMins = dragStartDate.getMinutes();
    const initialStartMinutes = dragStartHours * 60 + dragStartMins;

    const newStartMinutes = Math.max(0, initialStartMinutes + minutesDelta);

    const baseDate = new Date(dragStartReservation.startTime);
    baseDate.setHours(0, 0, 0, 0);

    const newStartTime = minutesToISODateTime(
      newStartMinutes - 11 * 60,
      baseDate,
    );
    const newEndTime = minutesToISODateTime(
      newStartMinutes - 11 * 60 + dragStartReservation.durationMinutes,
      baseDate,
    );

    const tempReservation: Reservation = {
      ...dragStartReservation,
      startTime: newStartTime,
      endTime: newEndTime,
      tableId: targetTableId,
    };

    const conflict = checkReservationConflict(
      tempReservation,
      reservations,
      dragStartReservation.id,
    );

    setHasConflict(conflict.hasConflict);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over, delta } = event;

    setActiveId(null);
    setHasConflict(false);
    setDragStartReservation(null);

    if (!over) return;

    const draggedReservation = reservations.find((r) => r.id === active.id);
    if (!draggedReservation) return;

    let targetTableId: string;
    if (over.data?.current?.type === "table") {
      targetTableId = over.data.current.tableId as string;
    } else if (over.data?.current?.type === "reservation") {
      targetTableId = over.data.current.reservation.tableId as string;
    } else {
      targetTableId = draggedReservation.tableId;
    }

    if (!targetTableId) return;

    const snappedDeltaX = snapToGrid(delta.x, slotWidth);
    const minutesDelta = pixelToMinutes(snappedDeltaX, slotWidth);

    const dragStartDate = new Date(draggedReservation.startTime);
    const dragStartHours = dragStartDate.getHours();
    const dragStartMins = dragStartDate.getMinutes();
    const currentStartMinutes = dragStartHours * 60 + dragStartMins;

    const newStartMinutes = Math.max(0, currentStartMinutes + minutesDelta);

    const baseDate = new Date(draggedReservation.startTime);
    baseDate.setHours(0, 0, 0, 0);

    const newStartTime = minutesToISODateTime(
      newStartMinutes - 11 * 60,
      baseDate,
    );
    const newEndTime = minutesToISODateTime(
      newStartMinutes - 11 * 60 + draggedReservation.durationMinutes,
      baseDate,
    );

    if (!isWithinServiceHours(newStartTime, newEndTime)) {
      setToast({
        message: "Reservation must stay within service hours.",
        type: "warning",
      });
      return;
    }

    const updatedReservation: Reservation = {
      ...draggedReservation,
      startTime: newStartTime,
      endTime: newEndTime,
      tableId: targetTableId,
    };

    const targetTable = tablesById[targetTableId];
    if (!targetTable) return;

    const partySize = draggedReservation.partySize;
    const capacityValid =
      partySize >= targetTable.capacity.min &&
      partySize <= targetTable.capacity.max;

    if (!capacityValid) {
      setToast({
        message: `Cannot move reservation: Party size of ${partySize} doesn't fit table "${targetTable.name}" capacity (${targetTable.capacity.min}-${targetTable.capacity.max} people)`,
        type: "warning",
      });
      return;
    }

    const conflict = checkReservationConflict(
      updatedReservation,
      reservations,
      draggedReservation.id,
    );

    if (!conflict.hasConflict) {
      updateReservation(draggedReservation.id, {
        startTime: newStartTime,
        endTime: newEndTime,
        tableId: targetTableId,
      });
      return;
    }

    showConflictSuggestions(updatedReservation);
    if (canOverrideConflict(conflict)) {
      promptConflictOverride(() =>
        updateReservation(draggedReservation.id, {
          startTime: newStartTime,
          endTime: newEndTime,
          tableId: targetTableId,
        }),
      );
    }
  };

  const prevDragToCreateRef = useRef(dragToCreate);
  useEffect(() => {
    const prev = prevDragToCreateRef.current;
    const current = dragToCreate;

    if (prev.isActive && !current.isActive && prev.tableId) {
      const deltaX = Math.abs(prev.currentX - prev.startX);
      const snappedDelta = snapToGrid(deltaX, slotWidth);

      if (snappedDelta >= slotWidth) {
        const startX = Math.min(prev.startX, prev.currentX);
        const endX = Math.max(prev.startX, prev.currentX);

        const startMinutes = pixelToMinutes(startX, slotWidth);
        const endMinutes = pixelToMinutes(endX, slotWidth);
        const duration = Math.max(30, endMinutes - startMinutes);

        const totalStartMinutes = 11 * 60 + startMinutes;
        const hours = Math.floor(totalStartMinutes / 60);
        const mins = totalStartMinutes % 60;
        const timeStr = `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;

        openCreateModal({
          tableId: prev.tableId,
          startTime: timeStr,
          duration: duration,
        });
      }
    }

    prevDragToCreateRef.current = current;
  }, [dragToCreate, slotWidth, openCreateModal]);

  useEffect(() => {
    if (!shouldRenderTimeline) return;
    if (!headerRef.current || !contentRef.current) return;
    const targetOffset =
      currentTimeOffset > 0 ? currentTimeOffset : earliestReservationOffset;

    if (targetOffset < 0) {
      return;
    }

    headerRef.current.scrollLeft = targetOffset;
    contentRef.current.scrollLeft = targetOffset;
  }, [currentTimeOffset, earliestReservationOffset, shouldRenderTimeline]);

  const activeReservation = activeId
    ? reservations.find((r) => r.id === activeId)
    : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;

      const activeElement = document.activeElement as HTMLElement | null;
      const isEditable =
        activeElement &&
        (activeElement.tagName === "INPUT" ||
          activeElement.tagName === "TEXTAREA" ||
          activeElement.isContentEditable);
      if (isEditable) return;

      const key = e.key.toLowerCase();
      const metaPressed = e.metaKey || e.ctrlKey;

      if (
        (key === "delete" || key === "backspace") &&
        selectedReservationIds.size > 0
      ) {
        e.preventDefault();
        setShowDeleteConfirm(true);
        return;
      }

      if (key === "escape" && selectedReservationIds.size > 0) {
        setSelectedReservationIds(new Set());
        return;
      }

      if (metaPressed && key === "a") {
        e.preventDefault();
        const allVisibleIds = new Set(filteredReservations.map((r) => r.id));
        setSelectedReservationIds(allVisibleIds);
        return;
      }

      if (metaPressed && key === "c") {
        e.preventDefault();
        handleCopySelected();
        return;
      }

      if (metaPressed && key === "v") {
        e.preventDefault();
        handlePasteFromClipboard();
        return;
      }

      if (metaPressed && key === "d") {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }

      if (metaPressed && !e.shiftKey && key === "z") {
        e.preventDefault();
        handleUndoAction();
        return;
      }

      if (metaPressed && e.shiftKey && key === "z") {
        e.preventDefault();
        handleRedoAction();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    filteredReservations,
    handleCopySelected,
    handleDuplicateSelected,
    handlePasteFromClipboard,
    handleRedoAction,
    handleUndoAction,
    isModalOpen,
    selectedReservationIds,
  ]);

  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active }) => {
        setActiveId(active.id as string);
        const reservation = reservations.find((r) => r.id === active.id);
        setDragStartReservation(reservation || null);
      }}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-col bg-slate-50 text-slate-900 w-full h-screen">
        <div className="mb-4">
          <TimelineToolbar
            date={selectedDate}
            onDateChange={setSelectedDate}
            sectors={SECTORS}
            selectedSectors={selectedSectors}
            onToggleSector={handleFilterSectorToggle}
            statuses={STATUS_OPTIONS}
            selectedStatuses={selectedStatuses}
            onToggleStatus={handleStatusToggle}
            priorities={PRIORITY_OPTIONS}
            selectedPriorities={selectedPriorities}
            onTogglePriority={handlePriorityToggle}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            zoom={zoom}
            zoomLevels={ZOOM_LEVELS}
            onZoomChange={setZoom}
            onResetFilters={handleResetFilters}
            onCreateReservation={handleCreateReservation}
          />
        </div>

        <div className="flex flex-col flex-1 min-h-0 w-full">
          {shouldRenderTimeline ? (
            <>
              <TimelineHeader
                ref={headerRef}
                currentTimeOffset={currentTimeOffset}
                timeSlots={timeSlots}
                timelineWidth={timelineWidth}
                scrollWidth={scrollableTimelineWidth}
                tableColumnWidth={TABLE_COLUMN_WIDTH}
                onScrollSync={handleHeaderScrollSync}
                slotWidth={slotWidth}
              />

              <div
                ref={contentRef}
                className="relative bg-white overflow-x-auto overflow-y-auto border-b border-slate-200 flex-1"
                onScroll={handleContentScroll}
                onMouseDown={handleTimelineMouseDown}
                style={{ scrollbarWidth: "thin" }}
              >
                <div
                  className="relative"
                  style={{
                    width: scrollableTimelineWidth,
                    paddingRight: EXTRA_RIGHT_PADDING,
                  }}
                >
                  {currentTimeOffset > 0 && (
                    <div
                      className="pointer-events-none absolute top-0 bottom-0 bg-red-500"
                      style={{
                        left: TABLE_COLUMN_WIDTH + currentTimeOffset,
                        width: "2px",
                        zIndex: 15,
                      }}
                    />
                  )}

                  {visibleSectors.map((sector) => (
                    <SectorSection
                      key={sector.id}
                      sector={sector}
                      expanded={isExpanded(sector.id)}
                      onToggle={toggleSector}
                      slotsWidth={slotsWidth}
                      tableColumnWidth={TABLE_COLUMN_WIDTH}
                      timeSlots={timeSlots}
                      reservationsByTable={filteredReservationsByTable}
                      slotWidth={slotWidth}
                      selectedReservationIds={selectedReservationIds}
                      reservationConflicts={reservationConflicts}
                      reservationsLookup={reservationsById}
                      onReservationSelect={handleReservationSelect}
                      onReservationDoubleClick={handleReservationDoubleClick}
                      onReservationContextMenu={handleReservationContextMenu}
                      onReservationResize={handleReservationResize}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/70 px-8 text-center">
              <div className="space-y-4 text-slate-600">
                <div className="space-y-2">
                  <p className="text-base font-semibold">{emptyStateTitle}</p>
                  <p className="text-sm text-slate-500">{emptyStateSubtitle}</p>
                </div>
                {showCreateButton && (
                  <button
                    onClick={handleCreateReservation}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-400 transition-colors"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                    Create First Reservation
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <DragOverlay>
        {activeReservation ? (
          <DraggingReservation
            reservation={activeReservation}
            hasConflict={hasConflict}
            slotWidth={slotWidth}
          />
        ) : null}
      </DragOverlay>

      <ReservationModal
        open={isModalOpen}
        tables={TABLES}
        onClose={closeModal}
        onSubmit={handleModalSubmit}
        defaultValues={modalDefaultValues}
        editingReservation={editingReservation}
      />

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={closeContextMenu}
          sections={[
            {
              items: [
                {
                  label: "Edit",
                  onClick: () => {
                    openEditModal(contextMenu.reservation);
                    closeContextMenu();
                  },
                },
                {
                  label: "Duplicate",
                  onClick: handleDuplicateReservation,
                },
              ],
            },
            {
              items: [
                {
                  label: "Mark as Pending",
                  onClick: () => handleChangeStatus("PENDING"),
                },
                {
                  label: "Mark as Confirmed",
                  onClick: () => handleChangeStatus("CONFIRMED"),
                },
                {
                  label: "Mark as Seated",
                  onClick: () => handleChangeStatus("SEATED"),
                },
                {
                  label: "Mark as Finished",
                  onClick: () => handleChangeStatus("FINISHED"),
                },
                {
                  label: "Mark as No Show",
                  onClick: () => handleChangeStatus("NO_SHOW"),
                },
                {
                  label: "Mark as Cancelled",
                  onClick: () => handleChangeStatus("CANCELLED"),
                },
              ],
            },
            {
              items: [
                {
                  label: "Delete",
                  onClick: handleDeleteReservation,
                  danger: true,
                },
              ],
            },
          ]}
        />
      )}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md mx-4">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Delete Reservations
            </h3>
            <p className="text-slate-600 mb-6">
              Are you sure you want to delete {selectedReservationIds.size}{" "}
              reservation{selectedReservationIds.size > 1 ? "s" : ""}? This
              action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={handleCancelDelete}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          cancelLabel={confirmDialog.cancelLabel}
          danger={confirmDialog.danger}
          onConfirm={confirmDialog.onConfirm}
          onCancel={confirmDialog.onCancel ?? closeConfirmDialog}
        />
      )}
    </DndContext>
  );
};

export default ReservationTimeline;
