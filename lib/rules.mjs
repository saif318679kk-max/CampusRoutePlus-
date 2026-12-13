/** The same rule functions are used by the API and the automated unit tests. */
export function validateReport({ category, detail, pathExists, alreadyOpen }) {
  if (!['Blocked path','Accessibility','Road issue','Other'].includes(category) || detail.length < 8 || detail.length > 500) return 'Choose a category and enter 8–500 characters.';
  if (!pathExists) return 'Choose a valid path.';
  if (alreadyOpen) return 'You already have an open report for this path.';
  return null;
}
export function validateReview({ resolution, pathStatus }) {
  if (resolution.length < 8 || resolution.length > 500 || !['open','blocked'].includes(pathStatus)) return 'Enter a resolution of 8–500 characters and choose a path status.';
  return null;
}
export function validateAssignment({number, driver, phone, departure, effectiveDate}) {
  const match = /^(\d{2}):(\d{2})$/.exec(departure);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) ? new Date(effectiveDate+'T00:00:00Z') : null;
  const validDate = date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === effectiveDate;
  if (number.length < 2 || number.length > 30 || driver.length < 2 || driver.length > 80 || phone.length > 30 || !match || Number(match[1]) > 23 || Number(match[2]) > 59 || !validDate) return 'Enter a bus number, driver, time and valid effective date.';
  return null;
}
export const isCoordinator = role => role === 'coordinator';
export function validateBusDetails(route, status) {
  if (typeof route !== 'string' || route.trim().length < 2 || route.trim().length > 100) return 'Enter a route name between 2 and 100 characters.';
  if (!['On route', 'At stop', 'Delayed', 'Off duty', 'Unknown'].includes(status)) return 'Choose a valid bus status.';
  return null;
}
export function validateGpsPosition(latitude, longitude) {
  return typeof latitude === 'number' && typeof longitude === 'number' && Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}
export function validateBusSchedule({direction, shift, terminal, terminalLatitude, terminalLongitude}) {
  if (!['up', 'down', 'unspecified'].includes(direction)) return 'Choose UP or DOWN for the assignment.';
  if (!['morning', 'evening', 'unspecified'].includes(shift)) return 'Choose a morning or evening category.';
  if (typeof terminal !== 'string' || terminal.length > 200) return 'Enter a pickup or destination place of at most 200 characters.';
  if (terminalLatitude === null && terminalLongitude === null) return null;
  if (!terminal.trim() || !validateGpsPosition(terminalLatitude, terminalLongitude)) return 'Select a valid pickup or destination point on the map.';
  return null;
}
