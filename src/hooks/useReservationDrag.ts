import { useDraggable } from "@dnd-kit/core";
import { Reservation } from "../types/reservation";

export const useReservationDrag = (reservation: Reservation) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: reservation.id,
    data: {
      type: "reservation",
      reservation,
    },
  });

  const style = {
    opacity: isDragging ? 0 : 1,
    cursor: isDragging ? "grabbing" : "grab",
    pointerEvents: isDragging ? ("none" as const) : ("auto" as const),
  };

  return {
    setNodeRef,
    attributes,
    listeners,
    style,
    isDragging,
  };
};
