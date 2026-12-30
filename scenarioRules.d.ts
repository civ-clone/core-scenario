import { Scenario } from './Scenario';
import Game from '@civ-clone/core-game/Game';
import Rule from '@civ-clone/core-rule/Rule';
/** The ids of the rules `scenarioRules` makes for a scenario, so that anything can switch one off or replace it. */
export declare const scenarioRuleIds: (id: string) => {
  pickGenerator: string;
  pickStartTile: string;
  year: string;
  lastYear: string;
};
/**
 * Why a game that reaches the calendar's last year ends (`GameResult#reason`), unless the calendar gives a reason of
 *  its own (`lastYearReason`). It is no rule set's reason, so a host says it in the scenario's words and not, as for
 *  Civilization's `date`, in the rule set's.
 */
export declare const LAST_YEAR_REASON = 'scenario-ended';
/**
 * The year of `turn` on a scenario's calendar: the first turn of a game is turn 1. Before it (a game counts turn 0
 *  while it is set up, and asks the year then) it is the first year too, and never one before the calendar begins.
 */
export declare const yearOf: (
  {
    firstYear,
    yearsPerTurn,
  }: {
    firstYear: number;
    yearsPerTurn: number;
  },
  turn: number
) => number;
/**
 * The rules that put a scenario's map, starts and calendar in place, for `game.rules.register(...)` as the scenario's
 *  plugin loads. The scenario is checked first (`assertScenario`), so a bad one throws here.
 *
 * Each is `High`: a rule set's own rules for these have no ids, so they can't be replaced, only answered before. The
 *  game takes the first answer. The rule set's rules still run, and their answers are dropped.
 *
 * - `PickGenerator`: the scenario's map, whatever the setup asked for.
 * - `PickStartTile`: each seat's start tile. Only for a player with a seat, in a world made from the scenario's map:
 *    anyone else (a civil war's rebels, a civilization that comes back) is left to the rule set.
 * - `Year`, if the scenario has a calendar: turn 1 is its first year.
 * - `End`, if the calendar has a last year: the game ends, for the calendar's reason or `LAST_YEAR_REASON` and with no winner, with the turn
 *    that reaches it. The rule set's own end date isn't touched: replace or disable that by its id.
 * - `TurnStart` of a player, one for each arrival (`arrivalRules`), at the usual priority.
 */
export declare const scenarioRules: (scenario: Scenario, game: Game) => Rule[];
export default scenarioRules;
