import { useEffect } from "react";

interface ToastProps {
  message: string;
  type?: "error" | "success" | "warning" | "info";
  onClose: () => void;
  duration?: number;
}

const Toast = ({
  message,
  type = "error",
  onClose,
  duration = 4000,
}: ToastProps) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const styles = {
    error: "bg-red-500 text-white",
    success: "bg-green-500 text-white",
    warning: "bg-red-50 text-red-800 border border-red-200",
    info: "bg-blue-500 text-white",
  };

  const icons = {
    error: "⚠️",
    success: "✓",
    warning: "⚠",
    info: "ℹ",
  };

  return (
    <div className="fixed top-4 right-4 z-50 animate-slide-in">
      <div
        className={`${styles[type]} rounded-lg shadow-lg px-4 py-3 flex items-center gap-3 min-w-[300px] max-w-[500px]`}
      >
        <span className="text-xl">{icons[type]}</span>
        <p className="flex-1 text-sm font-medium">{message}</p>
        <button
          onClick={onClose}
          className={`transition-colors ${
            type === "warning"
              ? "text-red-500 hover:text-red-700"
              : "text-white/80 hover:text-white"
          }`}
        >
          ✕
        </button>
      </div>
    </div>
  );
};

export default Toast;
