import { format, addMinutes, parseISO } from 'date-fns';
import { START_HOUR } from "../constants/timeline";

export function timeToSlot(time: string): number {
    const date = time.includes("T") ? parseISO(time) : parseISO(`2000-01-01T${time}`);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const adjustedHours = hours < START_HOUR ? hours + 24 : hours;
    return (adjustedHours - START_HOUR) * 4 + Math.floor(minutes / 15);
}

export function slotToTime(slot: number): string {
    const totalMinutes = slot * 15;
    const baseDate = new Date(2000, 0, 1, START_HOUR, 0);
    const targetDate = addMinutes(baseDate, totalMinutes);
    return format(targetDate, 'HH:mm');
}