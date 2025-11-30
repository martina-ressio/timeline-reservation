import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  INITIAL_RESERVATIONS,
  SECTORS,
  TABLES,
} from "../../data/reservations.ts";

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

const DEFAULT_DATE =
  INITIAL_RESERVATIONS[0]?.startTime.slice(0, 10) ??
  new Date().toISOString().slice(0, 10);

const PRIORITY_OPTIONS: Priority[] = ["STANDARD", "VIP", "LARGE_GROUP"];

const ReservationTimeline = () => {
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasInitializedScroll = useRef(false);
  const [expandedSectors, setExpandedSectors] = useState<Set<string>>(
    () => new Set(SECTORS.map((s) => s.id)),
  );
  const [reservations, setReservations] =
    useState<Reservation[]>(INITIAL_RESERVATIONS);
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
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);
  const [dragStartReservation, setDragStartReservation] =
    useState<Reservation | null>(null);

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

  const handleCreateReservation = () => {};

  const hasVisibleSectors = visibleSectors.length > 0;
  const hasReservationsToShow = filteredReservations.length > 0;
  const shouldRenderTimeline = hasVisibleSectors && hasReservationsToShow;

  let emptyStateTitle = "";
  let emptyStateSubtitle = "";

  if (!hasVisibleSectors) {
    emptyStateTitle = "Select at least one sector to display tables.";
    emptyStateSubtitle =
      "Use the sector filter above to bring tables into view.";
  } else if (!hasReservationsToShow) {
    emptyStateTitle = "No reservations match your filters.";
    emptyStateSubtitle = "Try adjusting your filters or resetting them.";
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

    const conflict = checkReservationConflict(
      updatedReservation,
      reservations,
      draggedReservation.id,
    );

    if (!conflict.hasConflict) {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === draggedReservation.id ? updatedReservation : r,
        ),
      );
    }
  };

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
      onDragStart={({ active, activatorEvent }) => {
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
                    />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/70 px-8 text-center">
              <div className="space-y-2 text-slate-600">
                <p className="text-base font-semibold">{emptyStateTitle}</p>
                <p className="text-sm text-slate-500">{emptyStateSubtitle}</p>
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
    </DndContext>
  );
};

export default ReservationTimeline;
