import { forwardRef } from "react";
import { TimeSlot } from "../../types/reservation";

interface TimelineHeaderProps {
  currentTimeOffset: number;
  timeSlots: TimeSlot[];
  timelineWidth: number;
  tableColumnWidth: number;
  onScrollSync?: (scrollLeft: number) => void;
  theme: "light" | "dark";
}

const getGridLineStyles = (slot: TimeSlot) => {
  if (slot.isHour) return { width: "1px", backgroundColor: "#D1D5DB" };
  if (slot.isHalfHour) return { width: "1px", backgroundColor: "#E5E7EB" };
  return { width: "1px", backgroundColor: "#F3F4F6" };
};

const getLabelStyles = (slot: TimeSlot) => ({
  fontSize: slot.isHour ? "12px" : "10px",
  color: slot.isHour ? "#000000" : "#6B7280",
});

const TimelineHeader = forwardRef<HTMLDivElement, TimelineHeaderProps>(
  (props, ref) => {
    const {
      currentTimeOffset,
      timeSlots,
      timelineWidth,
      tableColumnWidth,
      onScrollSync,
      theme,
    } = props;

    const slotsWidth = timelineWidth - tableColumnWidth;
    const isDark = theme === "dark";

    const handleHeaderScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const scrollLeft = e.currentTarget.scrollLeft;
      onScrollSync?.(scrollLeft);
    };

    const containerClass = isDark
      ? "sticky top-0 z-30 bg-slate-900"
      : "sticky top-0 z-30 bg-white";

    const tableHeaderClass = isDark
      ? "sticky left-0 z-30 flex items-center justify-center bg-slate-900 border-r border-slate-700"
      : "sticky left-0 z-30 flex items-center justify-center bg-white border-r border-gray-200";

    return (
      <div className={containerClass}>
        <div
          ref={ref}
          className="relative h-[50px] overflow-x-auto overflow-y-hidden no-scrollbar"
          style={{
            scrollbarWidth: "none",
            msOverflowStyle: "none",
          }}
          onScroll={handleHeaderScroll}
        >
          <div className="relative h-full" style={{ width: timelineWidth }}>
            <div
              className={tableHeaderClass}
              style={{
                width: tableColumnWidth,
                minWidth: tableColumnWidth,
                maxWidth: tableColumnWidth,
                height: "100%",
              }}
            >
              <span className="text-[11px] text-slate-500">Table</span>
            </div>

            <div
              className="absolute top-0 bottom-0"
              style={{
                left: tableColumnWidth,
                width: slotsWidth,
              }}
            >
              {timeSlots.map((slot, index) => {
                const isFirst = index === 0;
                const isLast = index === timeSlots.length - 1;
                if (isFirst || isLast) return null;

                return (
                  <div
                    key={`header-grid-${index}`}
                    className="absolute top-0 bottom-0"
                    style={{
                      left: `${slot.position}px`,
                      ...getGridLineStyles(slot),
                      zIndex: 1,
                    }}
                  />
                );
              })}

              {timeSlots.map((slot, index) => (
                <div
                  key={`header-label-${index}`}
                  className={`absolute top-0 flex items-end pb-1 ${
                    slot.isHour ? "font-bold" : ""
                  }`}
                  style={{
                    left: `${slot.position + 4}px`,
                    height: "100%",
                    ...getLabelStyles(slot),
                    zIndex: 2,
                    pointerEvents: "none",
                  }}
                >
                  {slot.label}
                </div>
              ))}

              {currentTimeOffset > 0 && (
                <div
                  className="absolute top-0 bottom-0 bg-red-500 pointer-events-none z-10"
                  style={{
                    left: `${currentTimeOffset}px`,
                    width: "3px",
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  },
);

export default TimelineHeader;
