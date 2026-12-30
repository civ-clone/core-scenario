"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scenarioRules = exports.yearOf = exports.LAST_YEAR_REASON = exports.scenarioRuleIds = void 0;
const Scenario_1 = require("./Scenario");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const End_1 = require("@civ-clone/core-turn-based-game/Rules/End");
const High_1 = require("@civ-clone/core-rule/Priorities/High");
const PickGenerator_1 = require("@civ-clone/core-world-generator/Rules/PickGenerator");
const PickStartTile_1 = require("@civ-clone/core-world-generator/Rules/PickStartTile");
const Year_1 = require("@civ-clone/core-game-year/Rules/Year");
const arrivals_1 = require("./arrivals");
const checks_1 = require("./checks");
const endGame_1 = require("@civ-clone/core-turn-based-game/lib/endGame");
const fixedMap_1 = require("./fixedMap");
/** The ids of the rules `scenarioRules` makes for a scenario, so that anything can switch one off or replace it. */
const scenarioRuleIds = (id) => ({
    pickGenerator: `${id}:world-generator/pick`,
    pickStartTile: `${id}:player/pick-start-tile`,
    year: `${id}:turn/year`,
    lastYear: `${id}:turn/end/last-year`,
});
exports.scenarioRuleIds = scenarioRuleIds;
/**
 * Why a game that reaches the calendar's last year ends (`GameResult#reason`), unless the calendar gives a reason of
 *  its own (`lastYearReason`). It is no rule set's reason, so a host says it in the scenario's words and not, as for
 *  Civilization's `date`, in the rule set's.
 */
exports.LAST_YEAR_REASON = 'scenario-ended';
/**
 * The year of `turn` on a scenario's calendar: the first turn of a game is turn 1. Before it (a game counts turn 0
 *  while it is set up, and asks the year then) it is the first year too, and never one before the calendar begins.
 */
const yearOf = ({ firstYear, yearsPerTurn }, turn) => firstYear + Math.max(0, turn - 1) * yearsPerTurn;
exports.yearOf = yearOf;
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
const scenarioRules = (scenario, game) => {
    (0, checks_1.assertScenario)(scenario);
    const ids = (0, exports.scenarioRuleIds)(scenario.id), MapGenerator = (0, fixedMap_1.default)(scenario.map), { calendar } = scenario, rules = [
        new PickGenerator_1.default(ids.pickGenerator, new High_1.default(), new Effect_1.default(() => MapGenerator)),
        new PickStartTile_1.default(ids.pickStartTile, new High_1.default(), new Criterion_1.default((world, player) => world.generatorId() === scenario.map.id &&
            (0, Scenario_1.seatOf)(scenario, player) !== undefined), new Effect_1.default((world, player) => {
            const { start } = (0, Scenario_1.seatOf)(scenario, player);
            return world.get(start.x, start.y);
        })),
        ...(0, arrivals_1.default)(scenario, game),
    ];
    if (calendar === undefined) {
        return rules;
    }
    rules.push(new Year_1.default(ids.year, new High_1.default(), new Effect_1.default((turn) => (0, exports.yearOf)(calendar, turn))));
    const { lastYear } = calendar;
    if (lastYear !== undefined) {
        rules.push(new End_1.default(ids.lastYear, new Criterion_1.default((turn) => 
        // A calendar of days or hours has years with fractions, and the same moment reached by adding up turns can
        //  come out a hair under the one it was given as: near enough is reached.
        game.year.value(turn.value()) + calendar.yearsPerTurn / 1e6 >=
            lastYear), new Effect_1.default((turn) => {
            var _a;
            (0, endGame_1.default)((_a = calendar === null || calendar === void 0 ? void 0 : calendar.lastYearReason) !== null && _a !== void 0 ? _a : exports.LAST_YEAR_REASON, null, game.gameResult, game.rules, turn);
        })));
    }
    return rules;
};
exports.scenarioRules = scenarioRules;
exports.default = exports.scenarioRules;
//# sourceMappingURL=scenarioRules.js.map