import { useRef, useState } from "react";
import TimelineHeader from "./TimelineHeader.tsx";
import SectorSection from "./SectorSection.tsx";
import { SECTORS } from "../../data/reservations.ts";

import {
  buildTimeSlots,
  computeCurrentTimeOffset,
  buildSectorsWithTables,
  BASE_SLOT_WIDTH,
} from "../../helpers/timeline.ts";

const TABLE_COLUMN_WIDTH = 200;
const EXTRA_RIGHT_PADDING = 20;

const ReservationTimeline = () => {
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [expandedSectors, setExpandedSectors] = useState<Set<string>>(
    () => new Set(SECTORS.map((s) => s.id)),
  );

  const timeSlots = buildTimeSlots();
  const slotsWidth = timeSlots.length * BASE_SLOT_WIDTH;
  const timelineWidth = TABLE_COLUMN_WIDTH + slotsWidth;
  const currentTimeOffset = computeCurrentTimeOffset(BASE_SLOT_WIDTH);
  const sectorsWithTables = buildSectorsWithTables();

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

  return (
    <div className="flex flex-col bg-slate-50 text-slate-900 w-full h-screen">
      <TimelineHeader
        ref={headerRef}
        currentTimeOffset={currentTimeOffset}
        timeSlots={timeSlots}
        timelineWidth={timelineWidth}
        tableColumnWidth={TABLE_COLUMN_WIDTH}
        onScrollSync={handleHeaderScrollSync}
        theme="light"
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
          {sectorsWithTables.map((sector) => (
            <SectorSection
              key={sector.id}
              sector={sector}
              expanded={isExpanded(sector.id)}
              onToggle={toggleSector}
              slotsWidth={slotsWidth}
              tableColumnWidth={TABLE_COLUMN_WIDTH}
              timeSlots={timeSlots}
              currentTimeOffset={currentTimeOffset}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ReservationTimeline;
