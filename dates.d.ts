/** A day, and the time of day if it matters, on the Julian calendar, which Europe kept until 1582. */
export interface JulianDate {
  year: number;
  /** From 1, January, to 12. */
  month: number;
  /** From 1. */
  day: number;
  /** From 0 to under 24, a half for half past: 0 if not given. */
  hour?: number;
}
/** How many days `year` has on the Julian calendar, where every fourth is a leap year. */
export declare const daysInYear: (year: number) => number;
/**
 * A date as a year with a fraction, for a calendar whose turns are shorter than a year: noon on 2 July 1066, half way
 *  through, is 1066.5. For `Calendar`'s `firstYear`, with `daysPerTurn` for its `yearsPerTurn`.
 *
 * Throws for a day the calendar doesn't have. Only for years from 1 AD.
 */
export declare const yearOfDate: ({
  year,
  month,
  day,
  hour,
}: JulianDate) => number;
/** `days` (a part of one, for hours) as the years a turn takes in `year`, for `Calendar`'s `yearsPerTurn`. */
export declare const daysPerTurn: (days: number, year: number) => number;
