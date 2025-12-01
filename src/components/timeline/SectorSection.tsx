import { useRef, useEffect } from "react";
import { ROW_HEIGHT } from "../../constants/timeline";
import ReservationBlock from "./ReservationBlock.tsx";
import {
  Reservation,
  SectorWithTables,
  TimeSlot,
} from "../../types/reservation";
import { ConflictCheck } from "../../helpers/conflicts.ts";
import { useTableDrop } from "../../hooks/useTableDrop.ts";
import { getGridLineStyles } from "../../styles/timeline.ts";
import { useReservationStore } from "../../store/reservationStore.ts";
import DragToCreatePreview from "./DragToCreatePreview.tsx";
import { pixelToMinutes } from "../../helpers/timeline.ts";

interface SectorSectionProps {
  sector: SectorWithTables;
  expanded: boolean;
  onToggle: (sectorId: string) => void;
  slotsWidth: number;
  tableColumnWidth: number;
  timeSlots: TimeSlot[];
  reservationsByTable: Record<string, Reservation[]>;
  slotWidth: number;
  selectedReservationIds?: Set<string>;
  reservationConflicts: Record<string, ConflictCheck>;
  reservationsLookup: Record<string, Reservation>;
  onReservationSelect: (
    reservation: Reservation,
    event?: React.MouseEvent,
  ) => void;
  onReservationDoubleClick?: (reservation: Reservation) => void;
  onReservationContextMenu?: (
    reservation: Reservation,
    x: number,
    y: number,
  ) => void;
  onReservationResize?: (
    reservationId: string,
    newDuration: number,
    resizeLeft: boolean,
  ) => void;
}

const SectorSection = ({
  sector,
  expanded,
  onToggle,
  slotsWidth,
  tableColumnWidth,
  timeSlots,
  reservationsByTable,
  slotWidth,
  selectedReservationIds,
  reservationConflicts,
  reservationsLookup,
  onReservationSelect,
  onReservationDoubleClick,
  onReservationContextMenu,
  onReservationResize,
}: SectorSectionProps) => {
  const handleSectorToggle = () => {
    onToggle(sector.id);
  };

  return (
    <div className="border-b border-slate-200 bg-white relative">
      <div
        className="relative flex h-10 group cursor-pointer"
        onClick={handleSectorToggle}
      >
        <div
          className="absolute inset-0 pointer-events-none transition-colors group-hover:bg-slate-100"
          style={{ zIndex: 0 }}
        />

        <div
          className="sticky left-0 z-40"
          style={{
            minWidth: tableColumnWidth,
            maxWidth: tableColumnWidth,
          }}
        >
          <div className="relative flex w-full h-10 items-center px-4 border-r border-b bg-slate-50 border-slate-200">
            <span className="mr-2 text-slate-500">{expanded ? "▾" : "▸"}</span>
            <span className="font-medium text-slate-800">{sector.name}</span>
            <span className="ml-2 text-xs text-slate-500">
              {sector.tables.length} tables
            </span>
          </div>
        </div>

        <div
          className="relative flex-1 border-b border-slate-200 bg-slate-50"
          style={{ width: slotsWidth, zIndex: 0 }}
        />
      </div>

      {expanded && (
        <div>
          {sector.tables.map((table) => {
            const reservations = reservationsByTable[table.id] ?? [];
            return (
              <TableRow
                key={table.id}
                table={table}
                reservations={reservations}
                sector={sector}
                tableColumnWidth={tableColumnWidth}
                slotsWidth={slotsWidth}
                timeSlots={timeSlots}
                slotWidth={slotWidth}
                selectedReservationIds={selectedReservationIds}
                reservationConflicts={reservationConflicts}
                reservationsLookup={reservationsLookup}
                onReservationSelect={onReservationSelect}
                onReservationDoubleClick={onReservationDoubleClick}
                onReservationContextMenu={onReservationContextMenu}
                onReservationResize={onReservationResize}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

const TableRow = ({
  table,
  reservations,
  sector,
  tableColumnWidth,
  slotsWidth,
  timeSlots,
  slotWidth,
  selectedReservationIds,
  reservationConflicts,
  reservationsLookup,
  onReservationSelect,
  onReservationDoubleClick,
  onReservationContextMenu,
  onReservationResize,
}: {
  table: any;
  reservations: Reservation[];
  sector: any;
  tableColumnWidth: number;
  slotsWidth: number;
  timeSlots: TimeSlot[];
  slotWidth: number;
  selectedReservationIds?: Set<string>;
  reservationConflicts: Record<string, ConflictCheck>;
  reservationsLookup: Record<string, Reservation>;
  onReservationSelect: (
    reservation: Reservation,
    event?: React.MouseEvent,
  ) => void;
  onReservationDoubleClick?: (reservation: Reservation) => void;
  onReservationContextMenu?: (
    reservation: Reservation,
    x: number,
    y: number,
  ) => void;
  onReservationResize?: (
    reservationId: string,
    newDuration: number,
    resizeLeft: boolean,
  ) => void;
}) => {
  const { setNodeRef, isOver } = useTableDrop(table.id);
  const rowRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  const {
    dragToCreate,
    startDragToCreate,
    updateDragToCreate,
    endDragToCreate,
    cancelDragToCreate,
  } = useReservationStore();

  const isCreatingOnThisRow =
    dragToCreate.isActive && dragToCreate.tableId === table.id;

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    const target = e.target as HTMLElement;
    if (target.closest("[data-reservation-block]")) return;

    if (!rowRef.current) return;

    const rect = rowRef.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;

    const minutes = Math.max(0, pixelToMinutes(offsetX, slotWidth));

    isDraggingRef.current = true;
    startDragToCreate(table.id, offsetX, minutes);

    e.preventDefault();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !isCreatingOnThisRow) return;
    if (!rowRef.current) return;

    const rect = rowRef.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;

    updateDragToCreate(offsetX);
  };

  const handleMouseUp = () => {
    if (!isDraggingRef.current || !isCreatingOnThisRow) return;

    isDraggingRef.current = false;
    endDragToCreate();
  };

  const handleMouseLeave = () => {};

  useEffect(() => {
    if (!isCreatingOnThisRow) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || !rowRef.current) return;

      const rect = rowRef.current.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;

      updateDragToCreate(offsetX);
    };

    const handleGlobalMouseUp = () => {
      if (!isDraggingRef.current) return;

      isDraggingRef.current = false;
      endDragToCreate();
    };

    window.addEventListener("mousemove", handleGlobalMouseMove);
    window.addEventListener("mouseup", handleGlobalMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [isCreatingOnThisRow, updateDragToCreate, endDragToCreate]);

  return (
    <div
      key={table.id}
      className="relative"
      style={{ height: `${ROW_HEIGHT}px` }}
    >
      <div className="flex h-full relative">
        <div
          className="sticky left-0 z-30 flex items-center px-3 border-r bg-white border-slate-100 border-b border-slate-100"
          style={{
            minWidth: tableColumnWidth,
            maxWidth: tableColumnWidth,
            pointerEvents: "none",
          }}
        >
          <div className="flex flex-col">
            <span className="font-medium text-xs sm:text-sm">{table.name}</span>
            <span className="text-[11px] text-slate-500">
              {table.capacity.min}-{table.capacity.max} people
            </span>
          </div>
        </div>

        <div
          ref={(node) => {
            setNodeRef(node);
            rowRef.current = node;
          }}
          data-table-row="true"
          data-table-id={table.id}
          className={`relative h-full border-b border-slate-100 overflow-hidden transition-colors ${
            isOver ? "bg-blue-50" : "bg-white"
          } ${isCreatingOnThisRow ? "cursor-col-resize" : "cursor-crosshair"}`}
          style={{ width: slotsWidth }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
        >
          <div className="absolute inset-0 pointer-events-none">
            {timeSlots.map((slot, index) => {
              const isFirst = index === 0;
              const isLast = index === timeSlots.length - 1;
              if (isFirst || isLast) return null;

              return (
                <div
                  key={`grid-${sector.id}-${table.id}-${index}`}
                  className="absolute pointer-events-none"
                  style={{
                    left: `${slot.position}px`,
                    top: "-1px",
                    bottom: "-1px",
                    ...getGridLineStyles(slot),
                  }}
                />
              );
            })}
          </div>

          <div className="absolute inset-x-0 top-1.5 bottom-1.5 z-10">
            {reservations.map((reservation) => (
              <ReservationBlock
                key={reservation.id}
                reservation={reservation}
                slotWidth={slotWidth}
                isSelected={selectedReservationIds?.has(reservation.id)}
                conflict={reservationConflicts[reservation.id]}
                reservationsLookup={reservationsLookup}
                onSelect={onReservationSelect}
                onDoubleClick={onReservationDoubleClick}
                onContextMenu={onReservationContextMenu}
                onResize={onReservationResize}
              />
            ))}
          </div>

          {isCreatingOnThisRow && (
            <div className="absolute inset-x-0 top-1.5 bottom-1.5 z-20">
              <DragToCreatePreview
                startX={dragToCreate.startX}
                currentX={dragToCreate.currentX}
                slotWidth={slotWidth}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SectorSection;
