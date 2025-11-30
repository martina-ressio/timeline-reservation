import { useEffect, useRef, useState } from "react";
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
import { INITIAL_RESERVATIONS, SECTORS } from "../../data/reservations.ts";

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

import { Reservation } from "../../types/reservation.ts";
import { checkReservationConflict } from "../../helpers/conflicts.ts";
import DraggingReservation from "./DraggingReservation.tsx";

const reservationsByTable = (() => {
  const map: Record<string, Reservation[]> = {};

  INITIAL_RESERVATIONS.forEach((reservation) => {
    if (!map[reservation.tableId]) {
      map[reservation.tableId] = [];
    }
    map[reservation.tableId].push(reservation);
  });

  Object.values(map).forEach((reservations) =>
    reservations.sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    ),
  );

  return map;
})();

const earliestReservationOffset = (() => {
  if (INITIAL_RESERVATIONS.length === 0) return 0;
  const earliestReservation = INITIAL_RESERVATIONS.reduce(
    (earliest, current) =>
      new Date(current.startTime) < new Date(earliest.startTime)
        ? current
        : earliest,
    INITIAL_RESERVATIONS[0],
  );
  return calculateReservationOffset(earliestReservation.startTime);
})();

const ReservationTimeline = () => {
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasInitializedScroll = useRef(false);
  const [expandedSectors, setExpandedSectors] = useState<Set<string>>(
    () => new Set(SECTORS.map((s) => s.id)),
  );
  const [reservations, setReservations] =
    useState<Reservation[]>(INITIAL_RESERVATIONS);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);
  const [dragStartReservation, setDragStartReservation] =
    useState<Reservation | null>(null);
  const [initialDragX, setInitialDragX] = useState<number>(0);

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

  const timeSlots = buildTimeSlots();
  const slotsWidth = timeSlots.length * BASE_SLOT_WIDTH;
  const timelineWidth = TABLE_COLUMN_WIDTH + slotsWidth;
  const currentTimeOffset = computeCurrentTimeOffset(BASE_SLOT_WIDTH);
  const sectorsWithTables = buildSectorsWithTables();

  const updatedReservationsByTable = (() => {
    const map: Record<string, Reservation[]> = {};
    reservations.forEach((reservation) => {
      if (!map[reservation.tableId]) {
        map[reservation.tableId] = [];
      }
      map[reservation.tableId].push(reservation);
    });
    Object.values(map).forEach((res) =>
      res.sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      ),
    );
    return map;
  })();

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
    setOverId((over?.id as string) || null);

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

    const snappedDeltaX = snapToGrid(delta.x);
    const minutesDelta = pixelToMinutes(snappedDeltaX);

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
    setOverId(null);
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

    const snappedDeltaX = snapToGrid(delta.x);
    const minutesDelta = pixelToMinutes(snappedDeltaX);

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
    if (hasInitializedScroll.current) return;
    if (!headerRef.current || !contentRef.current) return;

    const targetOffset =
      currentTimeOffset > 0 ? currentTimeOffset : earliestReservationOffset;

    if (targetOffset < 0) {
      hasInitializedScroll.current = true;
      return;
    }

    headerRef.current.scrollLeft = targetOffset;
    contentRef.current.scrollLeft = targetOffset;
    hasInitializedScroll.current = true;
  }, [currentTimeOffset, earliestReservationOffset]);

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

        if (activatorEvent && "clientX" in activatorEvent) {
          setInitialDragX(activatorEvent.clientX);
        }
      }}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-col bg-slate-50 text-slate-900 w-full h-screen">
        <TimelineHeader
          ref={headerRef}
          currentTimeOffset={currentTimeOffset}
          timeSlots={timeSlots}
          timelineWidth={timelineWidth}
          tableColumnWidth={TABLE_COLUMN_WIDTH}
          onScrollSync={handleHeaderScrollSync}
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
              width: timelineWidth + EXTRA_RIGHT_PADDING,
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

            {sectorsWithTables.map((sector) => (
              <SectorSection
                key={sector.id}
                sector={sector}
                expanded={isExpanded(sector.id)}
                onToggle={toggleSector}
                slotsWidth={slotsWidth}
                tableColumnWidth={TABLE_COLUMN_WIDTH}
                timeSlots={timeSlots}
                reservationsByTable={updatedReservationsByTable}
              />
            ))}
          </div>
        </div>
      </div>

      <DragOverlay>
        {activeReservation ? (
          <DraggingReservation
            reservation={activeReservation}
            hasConflict={hasConflict}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};

export default ReservationTimeline;
