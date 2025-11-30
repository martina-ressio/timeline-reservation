import { createContext, useContext, useState, ReactNode } from 'react';
import { Reservation, UUID } from '../types/reservation';

interface DragState {
  draggedReservation: Reservation | null;
  previewPosition: { x: number; y: number; tableId: UUID } | null;
  isDragging: boolean;
  hasConflict: boolean;
}

interface DragContextType extends DragState {
  startDrag: (reservation: Reservation) => void;
  updatePreview: (x: number, y: number, tableId: UUID, hasConflict: boolean) => void;
  endDrag: () => void;
}

const DragContext = createContext<DragContextType | undefined>(undefined);

export const DragProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<DragState>({
    draggedReservation: null,
    previewPosition: null,
    isDragging: false,
    hasConflict: false,
  });

  const startDrag = (reservation: Reservation) => {
    setState({
      draggedReservation: reservation,
      previewPosition: null,
      isDragging: true,
      hasConflict: false,
    });
  };

  const updatePreview = (x: number, y: number, tableId: UUID, hasConflict: boolean) => {
    setState(prev => ({
      ...prev,
      previewPosition: { x, y, tableId },
      hasConflict,
    }));
  };

  const endDrag = () => {
    setState({
      draggedReservation: null,
      previewPosition: null,
      isDragging: false,
      hasConflict: false,
    });
  };

  return (
    <DragContext.Provider
      value={{
        ...state,
        startDrag,
        updatePreview,
        endDrag,
      }}
    >
      {children}
    </DragContext.Provider>
  );
};

export const useDrag = () => {
  const context = useContext(DragContext);
  if (!context) {
    throw new Error('useDrag must be used within DragProvider');
  }
  return context;
};
