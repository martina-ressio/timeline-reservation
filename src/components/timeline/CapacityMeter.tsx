import { CapacitySlot } from "../../helpers/capacity";

const CAPACITY_COLORS = [
  { threshold: 0.9, className: "bg-red-500", hex: "#EF4444" },
  { threshold: 0.7, className: "bg-amber-400", hex: "#FBBF24" },
  { threshold: 0, className: "bg-emerald-500", hex: "#10B981" },
];

export const getCapacityColorClass = (percent: number) => {
  const match =
    CAPACITY_COLORS.find((entry) => percent >= entry.threshold) ??
    CAPACITY_COLORS[CAPACITY_COLORS.length - 1];
  return match.className;
};

export const getCapacityColorHex = (percent: number) => {
  const match =
    CAPACITY_COLORS.find((entry) => percent >= entry.threshold) ??
    CAPACITY_COLORS[CAPACITY_COLORS.length - 1];
  return match.hex;
};

type CapacityMeterProps = {
  slots: CapacitySlot[];
  slotWidth: number;
  tableColumnWidth: number;
  totalCapacity: number;
  onSlotSelect: (slotIndex: number) => void;
  showHeatmap: boolean;
  onToggleHeatmap: () => void;
};

const CapacityMeter = ({
  slots,
  slotWidth,
  tableColumnWidth,
  totalCapacity,
  onSlotSelect,
  showHeatmap,
  onToggleHeatmap,
}: CapacityMeterProps) => {
  const peakPercent = slots.reduce(
    (max, slot) => Math.max(max, slot.percent),
    0,
  );
  const avgPercent =
    slots.reduce((sum, slot) => sum + slot.percent, 0) / (slots.length || 1);

  return (
    <div className="bg-white border-y border-slate-200">
      <div className="flex">
        <div
          className="flex flex-col gap-1 border-r border-slate-200 p-3"
          style={{ width: tableColumnWidth }}
        >
          <div className="text-sm font-semibold text-slate-900">Capacity</div>
          <div className="text-xs text-slate-500">
            Peak {Math.round(peakPercent * 100)}% &middot; Avg{" "}
            {Math.round(avgPercent * 100)}%
          </div>
          <div className="text-xs text-slate-500">
            Total seats: {totalCapacity}
          </div>
          <button
            type="button"
            onClick={onToggleHeatmap}
            className={`mt-1 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
              showHeatmap
                ? "border-emerald-500 text-emerald-600 bg-emerald-50"
                : "border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                showHeatmap ? "bg-emerald-500" : "bg-slate-400"
              }`}
            />
            {showHeatmap ? "Heatmap on" : "Heatmap off"}
          </button>
        </div>

        <div className="flex-1 overflow-hidden px-3 py-2">
          <div className="flex items-end gap-px h-16">
            {slots.map((slot) => (
              <button
                key={slot.index}
                style={{ width: slotWidth }}
                className="group flex h-full flex-col justify-end focus:outline-none"
                onClick={() => onSlotSelect(slot.index)}
                title={`${slot.startLabel} · ${Math.round(
                  slot.percent * 100,
                )}% full`}
              >
                <div className="h-full w-full bg-slate-100 transition-colors duration-200 group-hover:bg-slate-200">
                  <div
                    className={`w-full rounded-t-sm ${getCapacityColorClass(
                      slot.percent,
                    )}`}
                    style={{ height: `${slot.percent * 100}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
          <div className="mt-1 flex text-[11px] text-slate-500">
            {slots.map((slot, idx) => {
              const showLabel = idx % 4 === 0;
              return (
                <div
                  key={`label-${slot.index}`}
                  style={{ width: slotWidth }}
                  className="text-center"
                >
                  {showLabel ? slot.startLabel : ""}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CapacityMeter;
