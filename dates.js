"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.daysPerTurn = exports.yearOfDate = exports.daysInYear = void 0;
const MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], isLeapYear = (year) => year % 4 === 0;
/** How many days `year` has on the Julian calendar, where every fourth is a leap year. */
const daysInYear = (year) => isLeapYear(year) ? 366 : 365;
exports.daysInYear = daysInYear;
/**
 * A date as a year with a fraction, for a calendar whose turns are shorter than a year: noon on 2 July 1066, half way
 *  through, is 1066.5. For `Calendar`'s `firstYear`, with `daysPerTurn` for its `yearsPerTurn`.
 *
 * Throws for a day the calendar doesn't have. Only for years from 1 AD.
 */
const yearOfDate = ({ year, month, day, hour = 0, }) => {
    const lengths = MONTHS.map((length, index) => index === 1 && isLeapYear(year) ? length + 1 : length);
    if (!Number.isInteger(year) ||
        year < 1 ||
        !Number.isInteger(month) ||
        lengths[month - 1] === undefined ||
        !Number.isInteger(day) ||
        day < 1 ||
        day > lengths[month - 1] ||
        !(hour >= 0 && hour < 24)) {
        throw new RangeError(`There is no ${day}/${month}/${year} at ${hour} on the Julian calendar.`);
    }
    const days = lengths
        .slice(0, month - 1)
        .reduce((total, length) => total + length, 0) +
        day -
        1 +
        hour / 24;
    return year + days / (0, exports.daysInYear)(year);
};
exports.yearOfDate = yearOfDate;
/** `days` (a part of one, for hours) as the years a turn takes in `year`, for `Calendar`'s `yearsPerTurn`. */
const daysPerTurn = (days, year) => days / (0, exports.daysInYear)(year);
exports.daysPerTurn = daysPerTurn;
//# sourceMappingURL=dates.js.map