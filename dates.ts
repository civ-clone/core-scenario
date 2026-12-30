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

const MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
  isLeapYear = (year: number): boolean => year % 4 === 0;

/** How many days `year` has on the Julian calendar, where every fourth is a leap year. */
export const daysInYear = (year: number): number =>
  isLeapYear(year) ? 366 : 365;

/**
 * A date as a year with a fraction, for a calendar whose turns are shorter than a year: noon on 2 July 1066, half way
 *  through, is 1066.5. For `Calendar`'s `firstYear`, with `daysPerTurn` for its `yearsPerTurn`.
 *
 * Throws for a day the calendar doesn't have. Only for years from 1 AD.
 */
export const yearOfDate = ({
  year,
  month,
  day,
  hour = 0,
}: JulianDate): number => {
  const lengths = MONTHS.map((length: number, index: number): number =>
    index === 1 && isLeapYear(year) ? length + 1 : length
  );

  if (
    !Number.isInteger(year) ||
    year < 1 ||
    !Number.isInteger(month) ||
    lengths[month - 1] === undefined ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > lengths[month - 1] ||
    !(hour >= 0 && hour < 24)
  ) {
    throw new RangeError(
      `There is no ${day}/${month}/${year} at ${hour} on the Julian calendar.`
    );
  }

  const days =
    lengths
      .slice(0, month - 1)
      .reduce((total: number, length: number): number => total + length, 0) +
    day -
    1 +
    hour / 24;

  return year + days / daysInYear(year);
};

/** `days` (a part of one, for hours) as the years a turn takes in `year`, for `Calendar`'s `yearsPerTurn`. */
export const daysPerTurn = (days: number, year: number): number =>
  days / daysInYear(year);
