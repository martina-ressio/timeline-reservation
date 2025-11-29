import { ROW_HEIGHT } from "../../constants/timeline";
import { SectorWithTables, TimeSlot } from "../../types/reservation";

interface SectorSectionProps {
  sector: SectorWithTables;
  expanded: boolean;
  onToggle: (sectorId: string) => void;
  slotsWidth: number;
  tableColumnWidth: number;
  timeSlots: TimeSlot[];
  currentTimeOffset: number;
}

const SectorSection = ({
  sector,
  expanded,
  onToggle,
  slotsWidth,
  tableColumnWidth,
  timeSlots,
  currentTimeOffset,
}: SectorSectionProps) => {
  const handleSectorToggle = () => {
    onToggle(sector.id);
  };

  return (
    <div className="border-b border-slate-200 bg-white">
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
          {sector.tables.map((table) => (
            <div
              key={table.id}
              className="relative"
              style={{ height: `${ROW_HEIGHT}px` }}
            >
              <div className="flex h-full relative z-10">
                <div
                  className="sticky left-0 z-20 flex items-center px-3 border-r bg-white border-slate-100 border-b border-slate-100"
                  style={{
                    minWidth: tableColumnWidth,
                    maxWidth: tableColumnWidth,
                  }}
                >
                  <div className="flex flex-col">
                    <span className="font-medium text-xs sm:text-sm">
                      {table.name}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {table.capacity.min}-{table.capacity.max} pax
                    </span>
                  </div>
                </div>

                <div
                  className="relative h-full bg-white border-b border-slate-100"
                  style={{ width: slotsWidth }}
                >
                  {timeSlots.map((slot, index) => {
                    const isFirst = index === 0;
                    const isLast = index === timeSlots.length - 1;
                    if (isFirst || isLast) return null;

                    const getGridLineStyles = () => {
                      if (slot.isHour)
                        return { width: "1px", backgroundColor: "#D1D5DB" };
                      if (slot.isHalfHour)
                        return { width: "1px", backgroundColor: "#E5E7EB" };
                      return { width: "1px", backgroundColor: "#F3F4F6" };
                    };

                    return (
                      <div
                        key={`grid-${table.id}-${index}`}
                        className="absolute top-0 bottom-0"
                        style={{
                          left: `${slot.position}px`,
                          ...getGridLineStyles(),
                          zIndex: 1,
                        }}
                      />
                    );
                  })}

                  {currentTimeOffset > 0 && (
                    <div
                      className="absolute top-0 bottom-0 bg-red-500 pointer-events-none"
                      style={{
                        left: `${currentTimeOffset}px`,
                        width: "3px",
                        zIndex: 5,
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SectorSection;
