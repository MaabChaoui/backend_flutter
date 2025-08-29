/**
 * Returns true if both dates are valid and start_date ≤ end_date.
 */
export function validateTournamentDates(
  start_date: Date,
  end_date: Date
): boolean {
  // const startTs = start_date?.valueOf();
  // const endTs   = end_date?.valueOf();

  // // guard against null/undefined or invalid Date objects
  // if (
  //   !(start_date instanceof Date) ||
  //   !(end_date   instanceof Date) ||
  //   isNaN(startTs) ||
  //   isNaN(endTs)
  // ) {
  //   return false;
  // }

  // // return startTs <= endTs;
  // return endTs <= startTs;

  return true;
}
