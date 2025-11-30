import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useReservationStore } from '../store/reservationStore';

describe('Drag to Create', () => {
  beforeEach(() => {
    // Reset store before each test
    const { cancelDragToCreate } = useReservationStore.getState();
    cancelDragToCreate();
  });

  it('should start drag to create', () => {
    const { result } = renderHook(() => useReservationStore());

    act(() => {
      result.current.startDragToCreate('table-1', 100, 120);
    });

    expect(result.current.dragToCreate.isActive).toBe(true);
    expect(result.current.dragToCreate.tableId).toBe('table-1');
    expect(result.current.dragToCreate.startX).toBe(100);
    expect(result.current.dragToCreate.startMinutes).toBe(120);
  });

  it('should update drag position', () => {
    const { result } = renderHook(() => useReservationStore());

    act(() => {
      result.current.startDragToCreate('table-1', 100, 120);
      result.current.updateDragToCreate(250);
    });

    expect(result.current.dragToCreate.currentX).toBe(250);
  });

  it('should end drag to create', () => {
    const { result } = renderHook(() => useReservationStore());

    act(() => {
      result.current.startDragToCreate('table-1', 100, 120);
      result.current.updateDragToCreate(250);
      result.current.endDragToCreate();
    });

    expect(result.current.dragToCreate.isActive).toBe(false);
  });

  it('should cancel drag to create', () => {
    const { result } = renderHook(() => useReservationStore());

    act(() => {
      result.current.startDragToCreate('table-1', 100, 120);
      result.current.updateDragToCreate(250);
      result.current.cancelDragToCreate();
    });

    expect(result.current.dragToCreate.isActive).toBe(false);
    expect(result.current.dragToCreate.tableId).toBe(null);
  });
});
