import { FormEvent } from "react";
import { QuickCreateForm, Priority, Table } from "../../types/reservation";
import { ReservationStatus } from "../../types/reservation";

interface CreateReservationModalProps {
  open: boolean;
  form: QuickCreateForm;
  tables: Table[];
  onChange: (updates: Partial<QuickCreateForm>) => void;
  onClose: () => void;
  onSubmit: () => void;
  selectedDate: string;
  error?: string | null;
}

const statusOptions: ReservationStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SEATED",
  "FINISHED",
  "NO_SHOW",
  "CANCELLED",
];

const priorityOptions: Priority[] = ["STANDARD", "VIP", "LARGE_GROUP"];

const CreateReservationModal = ({
  open,
  form,
  tables,
  onChange,
  onClose,
  onSubmit,
  selectedDate,
  error,
}: CreateReservationModalProps) => {
  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Quick Create Reservation
            </h2>
            <p className="text-sm text-slate-500">Date: {selectedDate}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col text-sm text-slate-600">
              Customer name
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => onChange({ customerName: e.target.value })}
                required
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="flex flex-col text-sm text-slate-600">
              Phone
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => onChange({ phone: e.target.value })}
                required
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <label className="flex flex-col text-sm text-slate-600">
              Party size
              <input
                type="number"
                min={1}
                value={form.partySize}
                onChange={(e) => onChange({ partySize: e.target.value })}
                required
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="flex flex-col text-sm text-slate-600">
              Duration (minutes)
              <input
                type="number"
                step={15}
                min={30}
                max={360}
                value={form.duration}
                onChange={(e) => onChange({ duration: e.target.value })}
                required
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="flex flex-col text-sm text-slate-600">
              Start time
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => onChange({ startTime: e.target.value })}
                required
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <label className="flex flex-col text-sm text-slate-600">
              Table
              <select
                value={form.tableId}
                onChange={(e) => onChange({ tableId: e.target.value })}
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              >
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.name} ({table.capacity.min}-{table.capacity.max})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col text-sm text-slate-600">
              Status
              <select
                value={form.status}
                onChange={(e) =>
                  onChange({ status: e.target.value as ReservationStatus })
                }
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col text-sm text-slate-600">
              Priority
              <select
                value={form.priority}
                onChange={(e) =>
                  onChange({ priority: e.target.value as Priority })
                }
                className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              >
                {priorityOptions.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col text-sm text-slate-600">
            Notes
            <textarea
              value={form.notes}
              onChange={(e) => onChange({ notes: e.target.value })}
              className="mt-1 rounded-lg border border-slate-200 px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none"
              rows={3}
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              Save reservation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateReservationModal;
