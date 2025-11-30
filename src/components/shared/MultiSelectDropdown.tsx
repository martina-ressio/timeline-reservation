import { useEffect, useRef, useState } from "react";

interface Option<T extends string> {
  label: string;
  value: T;
}

interface MultiSelectDropdownProps<T extends string> {
  label: string;
  options: Option<T>[];
  selectedValues: Set<T>;
  onToggle: (value: T) => void;
  onClear?: () => void;
}

const MultiSelectDropdown = <T extends string>({
  label,
  options,
  selectedValues,
  onToggle,
  onClear,
}: MultiSelectDropdownProps<T>) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedCount = selectedValues.size;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = () => setIsOpen((prev) => !prev);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm font-medium text-slate-700 shadow-sm hover:border-slate-300"
      >
        <span>{label}</span>
        <span className="rounded-full bg-slate-100 px-2 text-xs text-slate-500">
          {selectedCount}
        </span>
        <svg
          className={`h-4 w-4 text-slate-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.25a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-xl">
          <div className="flex items-center justify-between pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <span>{label}</span>
            {onClear && selectedCount > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="text-xs font-semibold text-indigo-500 hover:text-indigo-600"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
            {options.map((option) => {
              const active = selectedValues.has(option.value);
              return (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => onToggle(option.value)}
                    className="h-4 w-4 rounded border-emerald-300 accent-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-sm">{option.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiSelectDropdown;
