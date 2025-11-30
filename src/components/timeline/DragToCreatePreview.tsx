import { useMemo } from "react";
import { snapToGrid, pixelToMinutes } from "../../helpers/timeline";

interface DragToCreatePreviewProps {
  startX: number;
  currentX: number;
  slotWidth: number;
}

const MIN_DURATION_MINUTES = 30;

const DragToCreatePreview = ({
  startX,
  currentX,
  slotWidth,
}: DragToCreatePreviewProps) => {
  const { left, width, durationMinutes } = useMemo(() => {
    const rawDelta = currentX - startX;
    const snappedDelta = snapToGrid(rawDelta, slotWidth);
    const isReverse = snappedDelta < 0;
    const absoluteDelta = Math.abs(snappedDelta);

    const minWidth = (MIN_DURATION_MINUTES / 15) * slotWidth; // 15min per slot
    const finalWidth = Math.max(absoluteDelta, minWidth);

    const finalLeft = isReverse ? startX - finalWidth : startX;

    const duration = pixelToMinutes(finalWidth, slotWidth);

    return {
      left: finalLeft,
      width: finalWidth,
      durationMinutes: duration,
    };
  }, [startX, currentX, slotWidth]);

  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  const durationText =
    hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

  return (
    <div
      className="absolute inset-y-0 z-20 pointer-events-none"
      style={{
        left: `${left}px`,
        width: `${width}px`,
      }}
    >
      <div className="h-full rounded-md px-3 py-2 bg-blue-400/50 border-2 border-blue-500 border-dashed shadow-lg flex items-center justify-center backdrop-blur-sm">
        <div className="text-sm font-semibold text-blue-900">
          {durationText}
        </div>
      </div>
    </div>
  );
};

export default DragToCreatePreview;
