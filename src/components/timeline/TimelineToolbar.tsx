import { ReservationStatus, Sector } from "../../types/reservation";

interface TimelineToolbarProps {
  date: string;
  onDateChange: (value: string) => void;
  sectors: Sector[];
  selectedSectors: Set<string>;
  onToggleSector: (sectorId: string) => void;
  statuses: ReservationStatus[];
  selectedStatuses: Set<ReservationStatus>;
  onToggleStatus: (status: ReservationStatus) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  zoom: number;
  zoomLevels: number[];
  onZoomChange: (value: number) => void;
  onResetFilters: () => void;
  onCreateReservation: () => void;
}

const chipBase =
  "px-3 py-1 rounded-full text-xs font-semibold border transition-colors";

const TimelineToolbar = ({
  date,
  onDateChange,
  sectors,
  selectedSectors,
  onToggleSector,
  statuses,
  selectedStatuses,
  onToggleStatus,
  searchQuery,
  onSearchChange,
  zoom,
  zoomLevels,
  onZoomChange,
  onResetFilters,
  onCreateReservation,
}: TimelineToolbarProps) => {
  return (
    <div className="mb-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => onDateChange(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Search
            <input
              type="search"
              placeholder="Name or phone"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-48 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Zoom
            <select
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {zoomLevels.map((level) => (
                <option key={level} value={level}>
                  {level}%
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetFilters}
            className="text-sm font-semibold text-slate-500 hover:text-slate-700"
          >
            Reset filters
          </button>
          <button
            type="button"
            onClick={onCreateReservation}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            New reservation
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Sectors
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {sectors.map((sector) => {
              const active = selectedSectors.has(sector.id);
              return (
                <button
                  key={sector.id}
                  type="button"
                  onClick={() => onToggleSector(sector.id)}
                  className={`${chipBase} ${
                    active
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {sector.name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {statuses.map((status) => {
              const active = selectedStatuses.has(status);
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onToggleStatus(status)}
                  className={`${chipBase} ${
                    active
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TimelineToolbar;
