import { FixedMap, OpeningCity, Position, Scenario, Seat } from './Scenario';
import Terrain from '@civ-clone/core-terrain/Terrain';
/**
 * What is wrong with a scenario, every problem found and not only the first: `problems` has one line for each.
 *
 * `changed` says whether the game was touched. It is `false` for everything found by checking, which comes before any
 *  change, and `true` when placing an opening stopped part way, with some of it in the game.
 */
export declare class ScenarioError extends Error {
  readonly problems: string[];
  readonly changed: boolean;
  constructor(
    id: string,
    problems: string[],
    changed?: boolean,
    what?: 'scenario' | 'map'
  );
}
export declare const sameName: (a: string, b: string) => boolean;
/** A class's name as a save has it, or a word for anything that isn't a class: never throws. */
export declare const nameOf: (Class: unknown) => string;
/** `value` as words for a problem: never throws, as `String` does for an object with no way to be a string. */
export declare const said: (value: unknown) => string;
/** Why a game whose opening was refused ended (`GameResult#reason`), when the glue ends it with `endRefused`. */
export declare const REFUSED_REASON = 'scenario-refused';
/** The largest `count` an opening unit may have: more than this on one tile is a slip of the hand. */
export declare const MAX_UNIT_COUNT = 50;
/** The largest `size` an opening city may have: `placeOpening` grows a city one citizen at a time. */
export declare const MAX_CITY_SIZE = 50;
/** The map's rows, north to south, each as its letters, without blank lines or the white space around each. */
export declare const mapRows: (map: FixedMap) => string[][];
/** Which ways a map goes round: both, but for an axis its `wrap` says `false` for. */
export declare const wrapOf: (map: FixedMap) => {
  x: boolean;
  y: boolean;
};
/**
 * Whether `position` is a tile of a map of this size. A world that goes round answers for any position, so this asks
 *  the map's own size.
 */
export declare const onMap: (
  position: Position,
  width: number,
  height: number
) => boolean;
/** The terrain the map has at `position`, or `null` off the map or for a letter the legend hasn't. */
export declare const terrainAt: (
  map: FixedMap,
  position: Position
) => typeof Terrain | null;
/**
 * What is wrong with a map, one line for each problem, and none for a map that can be played: its id, its grid and
 *  size, each row's length, and a terrain for every letter.
 */
export declare const checkMap: (map: FixedMap) => string[];
/** The city of `seat` that is its capital: the one marked, or the first listed. */
export declare const capitalOf: (seat: Seat) => OpeningCity | undefined;
/**
 * What is wrong with a scenario's description, one line for each problem, and none for one that can be played. It
 *  needs no game, so a scenario's own tests can call it, and it never throws, whatever it is given:
 *
 * - the map (`checkMap`);
 * - every seat has a civilization no other seat has, and at least one leader, each a leader of that civilization;
 * - every start tile and city is on the map and on land, and every unit is on the map;
 * - no tile is claimed by two seats, as a start, a city or where a unit stands;
 * - no two cities share a name (whatever its case) or a tile, each has a size from 1 to `MAX_CITY_SIZE`, and a seat
 *    marks one capital at most, with `true` or `false`;
 * - a seat's `choosable` is `true` or `false`;
 * - a unit's count is a whole number from 1 to `MAX_UNIT_COUNT`, and a seat's gold a whole number of 0 or more;
 * - relations are between two different seats, each pair once;
 * - tile improvements are on the map, each tile once, with at least one class and none twice;
 * - each arrival has an id of its own, a seat's civilization, a turn from 2 and at least one unit, each as an opening's
 *    units are;
 * - the calendar moves forwards, and ends, if it has a last year, in a year that is a number no earlier than its
 *    first, for a reason, if it gives one, of lower-case words joined by hyphens that isn't
 *    `REFUSED_REASON`, and only with a last year;
 * - no two classes the scenario names share a name, as saves, seats and translations all go by it.
 */
export declare const checkScenario: (scenario: Scenario) => string[];
/** Throws a `ScenarioError` that lists everything `checkScenario` finds, if it finds anything. */
export declare const assertScenario: (scenario: Scenario) => void;
export default checkScenario;
