import { ROW_HEIGHT } from "../../constants/timeline";
import ReservationBlock from "./ReservationBlock.tsx";
import {
  Reservation,
  SectorWithTables,
  TimeSlot,
} from "../../types/reservation";
import { useTableDrop } from "../../hooks/useTableDrop.ts";

interface SectorSectionProps {
  sector: SectorWithTables;
  expanded: boolean;
  onToggle: (sectorId: string) => void;
  slotsWidth: number;
  tableColumnWidth: number;
  timeSlots: TimeSlot[];
  reservationsByTable: Record<string, Reservation[]>;
}

const SectorSection = ({
  sector,
  expanded,
  onToggle,
  slotsWidth,
  tableColumnWidth,
  timeSlots,
  reservationsByTable,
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
}: {
  table: any;
  reservations: Reservation[];
  sector: any;
  tableColumnWidth: number;
  slotsWidth: number;
  timeSlots: TimeSlot[];
}) => {
  const { setNodeRef, isOver } = useTableDrop(table.id);

  return (
    <div
      key={table.id}
      className="relative"
      style={{ height: `${ROW_HEIGHT}px` }}
    >
      <div className="flex h-full relative">
        <div
          className="sticky left-0 z-5 flex items-center px-3 border-r bg-white border-slate-100 border-b border-slate-100"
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
          ref={setNodeRef}
          className={`relative h-full border-b border-slate-100 overflow-hidden transition-colors ${
            isOver ? "bg-blue-50" : "bg-white"
          }`}
          style={{ width: slotsWidth }}
        >
          <div className="absolute inset-0 pointer-events-none">
            {timeSlots.map((slot, index) => {
              const isFirst = index === 0;
              const isLast = index === timeSlots.length - 1;
              if (isFirst || isLast) return null;

              const getGridLineStyles = () => {
                if (slot.isHour)
                  return { width: "1px", backgroundColor: "#94A3B8" };
                if (slot.isHalfHour)
                  return { width: "1px", backgroundColor: "#CBD5F5" };
                return { width: "1px", backgroundColor: "#E2E8F0" };
              };

              return (
                <div
                  key={`grid-${sector.id}-${table.id}-${index}`}
                  className="absolute pointer-events-none"
                  style={{
                    left: `${slot.position}px`,
                    top: "-1px",
                    bottom: "-1px",
                    ...getGridLineStyles(),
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
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SectorSection;
