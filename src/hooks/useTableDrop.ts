import { useDroppable } from '@dnd-kit/core';
import { UUID } from '../types/reservation';

export const useTableDrop = (tableId: UUID) => {
  const { setNodeRef, isOver } = useDroppable({
    id: tableId,
    data: {
      type: 'table',
      tableId,
    },
  });

  return {
    setNodeRef,
    isOver,
  };
};
