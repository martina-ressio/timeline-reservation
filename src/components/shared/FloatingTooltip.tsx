import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface FloatingTooltipProps {
  anchor: DOMRect | null;
  visible: boolean;
  children: ReactNode;
}

const FloatingTooltip = ({
  anchor,
  visible,
  children,
}: FloatingTooltipProps) => {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof document !== "undefined") {
      setContainer(document.body);
    }
  }, []);

  if (!visible || !anchor || !container) {
    return null;
  }

  const left = anchor.left + anchor.width / 2;
  const top = anchor.top;

  return createPortal(
    <div
      className="fixed z-[9999] pointer-events-none"
      style={{
        left,
        top: top - 12,
        transform: "translate(-50%, -100%)",
      }}
    >
      <div className="flex flex-col items-center">
        <div className="rounded-lg bg-slate-900 text-white text-xs shadow-2xl p-3 min-w-[220px] space-y-1.5">
          {children}
        </div>
        <div className="mt-1 h-2 w-2 rotate-45 bg-slate-900 shadow-lg" />
      </div>
    </div>,
    container,
  );
};

export default FloatingTooltip;
