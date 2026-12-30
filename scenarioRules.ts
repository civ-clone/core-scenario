import { Scenario, Seat, seatOf } from './Scenario';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import End from '@civ-clone/core-turn-based-game/Rules/End';
import Game from '@civ-clone/core-game/Game';
import Generator from '@civ-clone/core-world-generator/Generator';
import High from '@civ-clone/core-rule/Priorities/High';
import PickGenerator from '@civ-clone/core-world-generator/Rules/PickGenerator';
import PickStartTile from '@civ-clone/core-world-generator/Rules/PickStartTile';
import Player from '@civ-clone/core-player/Player';
import Rule from '@civ-clone/core-rule/Rule';
import Tile from '@civ-clone/core-world/Tile';
import Turn from '@civ-clone/core-turn-based-game/Turn';
import World from '@civ-clone/core-world/World';
import Year from '@civ-clone/core-game-year/Rules/Year';
import arrivalRules from './arrivals';
import { assertScenario } from './checks';
import endGame from '@civ-clone/core-turn-based-game/lib/endGame';
import fixedMap from './fixedMap';

/** The ids of the rules `scenarioRules` makes for a scenario, so that anything can switch one off or replace it. */
export const scenarioRuleIds = (id: string) => ({
  pickGenerator: `${id}:world-generator/pick`,
  pickStartTile: `${id}:player/pick-start-tile`,
  year: `${id}:turn/year`,
  lastYear: `${id}:turn/end/last-year`,
});

/**
 * Why a game that reaches the calendar's last year ends (`GameResult#reason`), unless the calendar gives a reason of
 *  its own (`lastYearReason`). It is no rule set's reason, so a host says it in the scenario's words and not, as for
 *  Civilization's `date`, in the rule set's.
 */
export const LAST_YEAR_REASON = 'scenario-ended';

/**
 * The year of `turn` on a scenario's calendar: the first turn of a game is turn 1. Before it (a game counts turn 0
 *  while it is set up, and asks the year then) it is the first year too, and never one before the calendar begins.
 */
export const yearOf = (
  { firstYear, yearsPerTurn }: { firstYear: number; yearsPerTurn: number },
  turn: number
): number => firstYear + Math.max(0, turn - 1) * yearsPerTurn;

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
export const scenarioRules = (scenario: Scenario, game: Game): Rule[] => {
  assertScenario(scenario);

  const ids = scenarioRuleIds(scenario.id),
    MapGenerator = fixedMap(scenario.map),
    { calendar } = scenario,
    rules: Rule[] = [
      new PickGenerator(
        ids.pickGenerator,
        new High(),
        new Effect((): typeof Generator => MapGenerator)
      ),
      new PickStartTile(
        ids.pickStartTile,
        new High(),
        new Criterion(
          (world: World, player: Player): boolean =>
            world.generatorId() === scenario.map.id &&
            seatOf(scenario, player) !== undefined
        ),
        new Effect((world: World, player: Player): Tile => {
          const { start } = seatOf(scenario, player) as Seat;

          return world.get(start.x, start.y);
        })
      ),
      ...arrivalRules(scenario, game),
    ];

  if (calendar === undefined) {
    return rules;
  }

  rules.push(
    new Year(
      ids.year,
      new High(),
      new Effect((turn: number): number => yearOf(calendar, turn))
    )
  );

  const { lastYear } = calendar;

  if (lastYear !== undefined) {
    rules.push(
      new End(
        ids.lastYear,
        new Criterion(
          (turn: Turn): boolean =>
            // A calendar of days or hours has years with fractions, and the same moment reached by adding up turns can
            //  come out a hair under the one it was given as: near enough is reached.
            game.year.value(turn.value()) + calendar.yearsPerTurn / 1e6 >=
            lastYear
        ),
        new Effect((turn: Turn): void => {
          endGame(
            calendar?.lastYearReason ?? LAST_YEAR_REASON,
            null,
            game.gameResult,
            game.rules,
            turn
          );
        })
      )
    );
  }

  return rules;
};

export default scenarioRules;
