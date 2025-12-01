import { Priority, ReservationStatus, Sector } from "../../types/reservation";
import MultiSelectDropdown from "../shared/MultiSelectDropdown";

interface TimelineToolbarProps {
  date: string;
  onDateChange: (value: string) => void;
  sectors: Sector[];
  selectedSectors: Set<string>;
  onToggleSector: (sectorId: string) => void;
  statuses: ReservationStatus[];
  selectedStatuses: Set<ReservationStatus>;
  onToggleStatus: (status: ReservationStatus) => void;
  priorities: Priority[];
  selectedPriorities: Set<Priority>;
  onTogglePriority: (priority: Priority) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  zoom: number;
  zoomLevels: number[];
  onZoomChange: (value: number) => void;
  onResetFilters: () => void;
  onCreateReservation: () => void;
}

const TimelineToolbar = ({
  date,
  onDateChange,
  sectors,
  selectedSectors,
  onToggleSector,
  statuses,
  selectedStatuses,
  onToggleStatus,
  priorities,
  selectedPriorities,
  onTogglePriority,
  searchQuery,
  onSearchChange,
  zoom,
  zoomLevels,
  onZoomChange,
  onResetFilters,
  onCreateReservation,
}: TimelineToolbarProps) => {
  const formatStatus = (status: ReservationStatus): string => {
    return status
      .split("_")
      .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
      .join(" ");
  };

  const formatPriority = (priority: Priority): string => {
    if (priority === "VIP") return "VIP";
    return priority
      .split("_")
      .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
      .join(" ");
  };

  const sectorOptions = sectors.map((sector) => ({
    label: sector.name,
    value: sector.id,
  }));
  const statusOptions = statuses.map((status) => ({
    label: formatStatus(status),
    value: status,
  }));
  const priorityOptions = priorities.map((priority) => ({
    label: formatPriority(priority),
    value: priority,
  }));

  return (
    <div className="mb-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <span>Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-full border border-transparent bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:border-slate-200"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onCreateReservation}
            className="rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-400"
          >
            New reservation
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-sm text-slate-600">
        <label className="flex items-center gap-2">
          <span>Search</span>
          <input
            type="search"
            placeholder="Name or phone"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-48 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600">Zoom</span>
          <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-white text-sm text-slate-700 shadow-sm">
            <button
              type="button"
              className="px-3 py-1.5 hover:bg-slate-100"
              onClick={() =>
                onZoomChange(
                  zoomLevels[Math.max(0, zoomLevels.indexOf(zoom) - 1)] ??
                    zoomLevels[0],
                )
              }
            >
              −
            </button>
            <div className="px-4 py-1.5 text-sm font-semibold">{zoom}%</div>
            <button
              type="button"
              className="px-3 py-1.5 hover:bg-slate-100"
              onClick={() =>
                onZoomChange(
                  zoomLevels[
                    Math.min(
                      zoomLevels.length - 1,
                      zoomLevels.indexOf(zoom) + 1,
                    )
                  ] ?? zoomLevels[zoomLevels.length - 1],
                )
              }
            >
              +
            </button>
          </div>
        </div>
        <MultiSelectDropdown
          label="Sectors"
          options={sectorOptions}
          selectedValues={selectedSectors}
          onToggle={onToggleSector}
        />
        <MultiSelectDropdown
          label="Status"
          options={statusOptions}
          selectedValues={selectedStatuses}
          onToggle={onToggleStatus}
        />
        <MultiSelectDropdown
          label="Priority"
          options={priorityOptions}
          selectedValues={selectedPriorities}
          onToggle={onTogglePriority}
        />
      </div>
    </div>
  );
};

export default TimelineToolbar;
