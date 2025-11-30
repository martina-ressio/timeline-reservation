import { forwardRef } from "react";
import { TimeSlot } from "../../types/reservation";
import { HEADER_HEIGHT } from "../../constants/timeline";
import { getGridLineStyles, getLabelStyles } from "../../styles/timeline";
import { BASE_SLOT_WIDTH } from "../../helpers/timeline";

interface TimelineHeaderProps {
  currentTimeOffset: number;
  timeSlots: TimeSlot[];
  timelineWidth: number;
  scrollWidth?: number;
  tableColumnWidth: number;
  onScrollSync?: (scrollLeft: number) => void;
}

const TimelineHeader = forwardRef<HTMLDivElement, TimelineHeaderProps>(
  (props, ref) => {
    const {
      currentTimeOffset,
      timeSlots,
      timelineWidth,
      scrollWidth,
      tableColumnWidth,
      onScrollSync,
    } = props;

    const containerWidth = scrollWidth ?? timelineWidth;
    const slotsWidth = timelineWidth - tableColumnWidth;

    const handleHeaderScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const scrollLeft = e.currentTarget.scrollLeft;
      onScrollSync?.(scrollLeft);
    };

    return (
      <div className="sticky top-0 z-30 bg-white">
        <div
          ref={ref}
          className="relative overflow-x-auto overflow-y-hidden no-scrollbar"
          style={{
            height: `${HEADER_HEIGHT}px`,
            scrollbarWidth: "none",
            msOverflowStyle: "none",
          }}
          onScroll={handleHeaderScroll}
        >
          <div className="relative h-full" style={{ width: containerWidth }}>
            <div
              className="sticky left-0 z-50 flex items-center justify-center bg-white border-r border-gray-200"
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
                  className={`absolute top-0 flex items-end justify-start pb-1 ${
                    slot.isHour ? "font-bold" : ""
                  }`}
                  style={{
                    left: `${slot.position + 2}px`,
                    width: `${BASE_SLOT_WIDTH}px`,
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
                  className="absolute top-0 bottom-0 bg-red-500 pointer-events-none"
                  style={{
                    left: `${currentTimeOffset}px`,
                    width: "2px",
                    zIndex: 10,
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
