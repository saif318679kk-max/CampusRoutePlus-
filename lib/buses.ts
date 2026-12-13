export type Direction = 'up' | 'down' | 'unspecified';
export type Shift = 'morning' | 'evening' | 'unspecified';
export type BusItem = {
  id: string; number: string; route: string; driver: string; phone: string;
  departure: string; effective_date: string; status: string; progress: number; updated_at: string;
  latitude: number | null; longitude: number | null; location_updated_at: string | null;
  direction: Direction; shift: Shift; terminal: string;
  terminal_latitude: number | null; terminal_longitude: number | null;
};
export const UP_TIMES = ['08:45', '09:30', '12:00', '13:30'] as const;
export const DOWN_TIMES = ['12:00', '13:30', '15:30', '16:45', '18:00', '20:00'] as const;
export function formatDeparture(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return value || 'Not set';
  const hours = Number(match[1]);
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`;
}
export function directionLabel(direction: string) {
  return direction === 'up' ? 'UP · To UOG' : direction === 'down' ? 'DOWN · From UOG' : 'Direction not set';
}
export function shiftLabel(shift: string) {
  return shift === 'morning' ? 'Morning' : shift === 'evening' ? 'Evening' : 'Category not set';
}
export function hasTerminal(bus: BusItem) {
  return typeof bus.terminal_latitude === 'number' && Number.isFinite(bus.terminal_latitude) &&
    typeof bus.terminal_longitude === 'number' && Number.isFinite(bus.terminal_longitude);
}
