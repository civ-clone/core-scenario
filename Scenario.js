"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seatOf = void 0;
/**
 * The seat `player` has in `scenario`, by its civilization, or `undefined` for a player that isn't one of the
 *  scenario's (a civil war's rebels, the barbarians) or hasn't a civilization yet.
 */
const seatOf = (scenario, player) => {
    let civilization;
    try {
        // Throws while the player hasn't chosen one.
        civilization = player.civilization();
    }
    catch (_a) {
        return undefined;
    }
    return scenario.seats.find((seat) => civilization.sourceClass() === seat.civilization);
};
exports.seatOf = seatOf;
//# sourceMappingURL=Scenario.js.map