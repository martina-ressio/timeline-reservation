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
import { SECTORS, TABLES } from "../../data/reservations.ts";
import { useReservationStore } from "../../store/reservationStore.ts";
import { ReservationFormData } from "../../schemas/reservationSchema.ts";

import {
  TABLE_COLUMN_WIDTH,
  EXTRA_RIGHT_PADDING,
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
  QuickCreateForm,
} from "../../types/reservation.ts";
import { checkReservationConflict } from "../../helpers/conflicts.ts";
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

const DEFAULT_DATE = new Date().toISOString().slice(0, 10);

const PRIORITY_OPTIONS: Priority[] = ["STANDARD", "VIP", "LARGE_GROUP"];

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
    updateReservation,
    deleteReservation,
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
  const [selectedDate, setSelectedDate] = useState(DEFAULT_DATE);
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
  const getFirstAvailableTableId = () => {
    const firstVisible = TABLES.find((table) =>
      selectedSectors.has(table.sectorId),
    );
    return firstVisible?.id ?? TABLES[0]?.id ?? "";
  };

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
    if (contextMenu) {
      if (
        confirm(
          `Delete reservation for ${contextMenu.reservation.customer.name}?`,
        )
      ) {
        deleteReservation(contextMenu.reservation.id);
        closeContextMenu();
      }
    }
  };

  const handleDuplicateReservation = () => {
    if (contextMenu) {
      const original = contextMenu.reservation;
      const newReservation: Reservation = {
        ...original,
        id: `RES_${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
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
    openEditModal(reservation);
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
    setSelectedDate(DEFAULT_DATE);
    setZoom(100);
  };

  const handleCreateReservation = () => {
    openCreateModal();
  };
  const handleModalSubmit = (data: ReservationFormData) => {
    const startISO = buildISODateTime(data.date, data.startTime);
    const endISO = addMinutesToISO(startISO, data.duration);
    const nowISO = new Date().toISOString();

    const updatedReservation: Reservation = {
      ...(editingReservation ?? {
        id: `RES_${Date.now()}`,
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

    if (conflict.hasConflict) {
      alert("This reservation conflicts with an existing booking.");
      return;
    }

    if (editingReservation) {
      updateReservation(editingReservation.id, updatedReservation);
    } else {
      addReservation(updatedReservation);
    }

    closeModal();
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
                      onReservationSelect={handleReservationSelect}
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
    </DndContext>
  );
};

export default ReservationTimeline;
