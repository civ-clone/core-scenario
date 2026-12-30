"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arrivalRules = exports.landingFor = exports.arrivalRuleId = exports.ARRIVED_EVENT = void 0;
const Scenario_1 = require("./Scenario");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const TurnStart_1 = require("@civ-clone/core-player/Rules/TurnStart");
/** The engine event for units that have arrived: `(player, id, units)`, with the arrival's `id`. */
exports.ARRIVED_EVENT = 'scenario:arrived';
/** The id of the rule for the scenario's `index`th arrival. */
const arrivalRuleId = (id, arrival) => `${id}:player/turn-start/arrival/${arrival.id}`;
exports.arrivalRuleId = arrivalRuleId;
// A game doesn't hold its world, and everything on the map does: `null` when there is nothing on it at all.
const worldOf = (game) => { var _a, _b, _c; return (_c = (_b = ((_a = game.units.entries()[0]) !== null && _a !== void 0 ? _a : game.cities.entries()[0])) === null || _b === void 0 ? void 0 : _b.tile().map()) !== null && _c !== void 0 ? _c : null; };
/**
 * Where units bound for `tile` can stand: there, or on the nearest tile of the same kind (land or water) with nobody
 *  else's unit or city on it. `null` when the map has none.
 */
const landingFor = (game, player, tile) => {
    const seen = new Set([tile]), queue = [tile], free = (candidate) => {
        const city = game.cities.getByTile(candidate);
        return (candidate.isLand() === tile.isLand() &&
            (city === null || city.player() === player) &&
            game.units
                .getByTile(candidate)
                .every((unit) => unit.player() === player));
    };
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        if (free(next)) {
            return next;
        }
        next.getNeighbours().forEach((neighbour) => {
            if (!seen.has(neighbour)) {
                seen.add(neighbour);
                queue.push(neighbour);
            }
        });
    }
    return null;
};
exports.landingFor = landingFor;
/**
 * A rule for each of the scenario's arrivals: as its seat's turn starts in the turn it names, its units are put on the
 *  map (`landingFor`), and `ARRIVED_EVENT` is emitted. It comes once, as a turn starts once, and a save is made
 *  between turns' starts. A seat whose player is out of the game gets nothing,
 *  and nor does anyone in a game with no unit or city left in it.
 *
 * `scenarioRules` makes these with the rest.
 */
const arrivalRules = (scenario, game) => {
    var _a;
    return ((_a = scenario.arrivals) !== null && _a !== void 0 ? _a : []).map((arrival) => new TurnStart_1.default((0, exports.arrivalRuleId)(scenario.id, arrival), new Criterion_1.default((player) => {
        var _a;
        return game.turn.value() === arrival.turn &&
            game.players.includes(player) &&
            ((_a = (0, Scenario_1.seatOf)(scenario, player)) === null || _a === void 0 ? void 0 : _a.civilization) === arrival.civilization;
    }), new Effect_1.default((player) => {
        const world = worldOf(game), arrived = [];
        if (world === null) {
            return;
        }
        arrival.units.forEach(({ type: UnitType, at, count = 1 }) => {
            const tile = (0, exports.landingFor)(game, player, world.get(at.x, at.y));
            for (let made = 0; tile !== null && made < count; made++) {
                arrived.push(new UnitType(null, player, tile, game.rules));
            }
        });
        if (arrived.length > 0) {
            game.engine.emit(exports.ARRIVED_EVENT, player, arrival.id, arrived);
        }
    })));
};
exports.arrivalRules = arrivalRules;
exports.default = exports.arrivalRules;
//# sourceMappingURL=arrivals.js.map