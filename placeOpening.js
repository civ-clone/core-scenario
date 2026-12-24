"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.endRefused = exports.REFUSED_REASON = exports.placeOpening = exports.checkOpening = void 0;
const Scenario_1 = require("./Scenario");
const checks_1 = require("./checks");
Object.defineProperty(exports, "REFUSED_REASON", { enumerable: true, get: function () { return checks_1.REFUSED_REASON; } });
const City_1 = require("@civ-clone/core-city/City");
const endGame_1 = require("@civ-clone/core-turn-based-game/lib/endGame");
const at = ({ x, y }) => `${x},${y}`;
/**
 * What stops a scenario's opening being placed in this game, one line for each problem, and none if it can be. Nothing
 *  is changed, and nothing is thrown. A description with problems of its own (`checkScenario`) is told as those alone,
 *  as nothing more can be said of one that can't be read. Otherwise:
 *
 * - the world was made from the scenario's map;
 * - every seat has one of `players`, by its civilization;
 * - every start tile and city is on land in the world itself, and no city stands, or is named, as one of the
 *    scenario's would be;
 * - a player given advances or a government has what the rule set keeps them in;
 * - every tile improvement is a class the rule set offers (`game.availableTileImprovements`), which is what lets a
 *    save name it;
 * - `glue` has each function the description needs.
 */
const checkOpening = (scenario, game, world, players, glue = {}) => {
    var _a, _b;
    const problems = (0, checks_1.checkScenario)(scenario);
    if (problems.length > 0) {
        return problems;
    }
    const { map } = scenario, wrap = (0, checks_1.wrapOf)(map), sized = world.generatorId() === map.id &&
        world.width() === map.width &&
        world.height() === map.height, 
    // A world that goes round where the map has an edge, or the other way about, is another world.
    fits = sized && world.wrapsX() === wrap.x && world.wrapsY() === wrap.y;
    if (!sized) {
        problems.push(`the world is ${world.width()}x${world.height()} from '${world.generatorId()}', not the scenario's map, ${map.width}x${map.height} from '${map.id}'`);
    }
    [
        [world.wrapsX(), wrap.x, 'east to west', 'a west and an east edge'],
        [world.wrapsY(), wrap.y, 'north to south', 'a north and a south edge'],
    ].forEach(([worldWraps, mapWraps, round, edges]) => {
        if (worldWraps === mapWraps) {
            return;
        }
        problems.push(worldWraps
            ? `the world goes round ${round}, and the scenario's map has ${edges}`
            : `the world has ${edges}, and the scenario's map goes round ${round}`);
    });
    const land = (what, position) => {
        // Off the map is told by `checkScenario`, and a world that isn't the map's has other tiles.
        if (!fits) {
            return;
        }
        if (!world.get(position.x, position.y).isLand()) {
            problems.push(`${what} is at ${at(position)}, which is not land in the world`);
        }
    };
    scenario.seats.forEach((seat) => {
        var _a, _b;
        const who = (0, checks_1.nameOf)(seat.civilization), seated = players.filter((player) => (0, Scenario_1.seatOf)(scenario, player) === seat);
        if (seated.length !== 1) {
            problems.push(seated.length === 0
                ? `${who} has a seat, and no player has that civilization`
                : `${who} has one seat, and ${seated.length} players have that civilization`);
        }
        land(`the start of ${who}`, seat.start);
        ((_a = seat.cities) !== null && _a !== void 0 ? _a : []).forEach((city) => {
            const what = `${who}'s city '${city.name}'`;
            land(what, city.at);
            if (fits &&
                game.cities.getByTile(world.get(city.at.x, city.at.y)) !== null) {
                problems.push(`${what} is at ${at(city.at)}, where a city stands`);
            }
            if (game.cities
                .entries()
                .some((existing) => !existing.destroyed() && (0, checks_1.sameName)(existing.name(), city.name))) {
                problems.push(`${what} has the name of a city that stands`);
            }
        });
        const [player] = seated;
        if (seated.length !== 1) {
            return;
        }
        if (((_b = seat.advances) !== null && _b !== void 0 ? _b : []).length > 0) {
            try {
                game.playerResearch.getByPlayer(player);
            }
            catch (_c) {
                problems.push(`${who} is given advances, and its player has no research to add them to`);
            }
        }
        if (seat.government !== undefined) {
            try {
                game.playerGovernments.getByPlayer(player);
            }
            catch (_d) {
                problems.push(`${who} is given a government, and its player has none to set`);
            }
        }
    });
    const unknown = new Set();
    ((_a = scenario.tileImprovements) !== null && _a !== void 0 ? _a : []).forEach(({ improvements }) => improvements.forEach((Improvement) => {
        if (!game.availableTileImprovements.includes(Improvement)) {
            unknown.add(Improvement);
        }
    }));
    unknown.forEach((Improvement) => {
        problems.push(`${(0, checks_1.nameOf)(Improvement)} is a tile improvement the rule set doesn't offer: it is not in the game's available tile improvements`);
    });
    const relations = (_b = scenario.relations) !== null && _b !== void 0 ? _b : [];
    if (relations.length > 0 && glue.makeContact === undefined) {
        problems.push('seats have met, and the glue has no `makeContact`');
    }
    if (relations.some(({ treaty }) => treaty !== undefined) &&
        glue.makeTreaty === undefined) {
        problems.push('seats have treaties, and the glue has no `makeTreaty`');
    }
    if (scenario.seats.some((seat) => seat.gold !== undefined) &&
        glue.setGold === undefined) {
        problems.push('seats are given gold, and the glue has no `setGold`');
    }
    return problems;
};
exports.checkOpening = checkOpening;
/**
 * Puts a scenario's opening position in place: first what is built on the land (`tileImprovements`), then each
 *  seat's government, advances, cities (the capital first, then each with its improvements and size), units and gold,
 *  in the seats' order, and then who has met whom and on what terms.
 *
 * A seat's player is shown the land of each of its cities as it is founded: the tiles next to it first, and then all
 *  the city's own. It is shown once, as it is then, and not watched: another seat's city on that land has been seen,
 *  and the two have not met for it. Without that a rule set that puts citizens to work only on land their player has seen, as
 *  Civilization does, leaves them idle, and a city placed above size 1 starves in its first turn.
 *
 * Call it once, from the rule set's glue, when every player is seated and before the first turn: in Civilization,
 *  from a `Seated` rule of civ1-player. `players` are those seated.
 *
 * Everything is checked first (`checkOpening`), and a `ScenarioError` listing every problem is thrown before anything
 *  is changed (its `changed` is `false`). Past that point there is no taking a city back: a `ScenarioError` whose
 *  `changed` is `true`, or a throw from the rule set's own rules, leaves a position part placed, and the caller decides
 *  what becomes of the game.
 *
 * The units and the start a rule set gives every player are not its concern: the glue switches those rules off, or
 *  the scenario allows for what they give.
 */
const placeOpening = (scenario, game, world, players, glue = {}) => {
    var _a, _b;
    const problems = (0, exports.checkOpening)(scenario, game, world, players, glue);
    if (problems.length > 0) {
        throw new checks_1.ScenarioError(scenario.id, problems);
    }
    const opening = { cities: [], units: [], tileImprovements: [] }, playerOf = (CivilizationType) => players.find((player) => { var _a; return ((_a = (0, Scenario_1.seatOf)(scenario, player)) === null || _a === void 0 ? void 0 : _a.civilization) === CivilizationType; }), 
    // A player's view of the world takes `tiles` in. A rule set may place a citizen only on land the city's player
    //  has seen (Civilization does, and there only a unit reveals land), and a city of an opening is founded where
    //  none of its player's units has ever stood. A rule set that keeps no such view has none to add to.
    see = (player, tiles) => {
        const [playerWorld] = game.playerWorlds.getBy('player', player);
        // As a unit's sight reveals a tile (base-player's `revealTile`): what it yields to this player is worked out
        //  afresh, and not kept from before they could see it.
        tiles.forEach((tile) => tile.clearYieldCache(player));
        playerWorld === null || playerWorld === void 0 ? void 0 : playerWorld.register(...tiles);
    }, found = (player, { name, at: position }) => {
        var _a, _b, _c;
        const tile = world.get(position.x, position.y);
        // What whoever founded it would have seen from there, so its first citizen has land to work.
        see(player, [tile, ...tile.getNeighbours()]);
        // One way or the other, never both: a glue's founding that returns nothing has still founded a city.
        const city = glue.foundCity !== undefined
            ? (_a = glue.foundCity(player, tile, name)) !== null && _a !== void 0 ? _a : game.cities.getByTile(tile)
            : new City_1.default(player, tile, name, game.rules, game.workedTiles);
        // The rule set's `Created` rules put a city into the game: without them there is a city nothing knows of.
        if (city === null || game.cities.getByTile(tile) !== city) {
            throw new checks_1.ScenarioError(scenario.id, [
                `'${name}' was founded at ${at(position)}, and the game has no such city there`,
            ], true);
        }
        if (city.name() !== name) {
            city.setName(name);
        }
        // All the land that is the city's, before it grows: each new citizen is put to work on it.
        see(player, (_c = (_b = city.tiles()) === null || _b === void 0 ? void 0 : _b.entries()) !== null && _c !== void 0 ? _c : []);
        // Out of every civilization's pool of names, so no city founded later is given it too.
        game.cityNames.claim(name);
        return city;
    };
    // Before any city, so that the land a city's player is shown is shown as it is, roads and all.
    ((_a = scenario.tileImprovements) !== null && _a !== void 0 ? _a : []).forEach(({ position, improvements }) => {
        const tile = world.get(position.x, position.y);
        improvements.forEach((Improvement) => {
            // By its own class, as a city's improvements are: what is already there isn't built twice.
            if (game.tileImprovements
                .getByTile(tile)
                .some((existing) => existing.constructor === Improvement)) {
                return;
            }
            // As a rule set gives a new city's tile its road: built on the game's rules, and kept in the game's registry,
            //  which is what a save holds.
            const improvement = new Improvement(tile, game.rules);
            game.tileImprovements.register(improvement);
            opening.tileImprovements.push(improvement);
            // What the tile yields has changed for everyone, whether or not the rule set's own `Built` rule says so.
            tile.clearYieldCache(null);
            players.forEach((player) => tile.clearYieldCache(player));
        });
    });
    scenario.seats.forEach((seat) => {
        var _a, _b, _c, _d, _e;
        const player = playerOf(seat.civilization), capital = (0, checks_1.capitalOf)(seat);
        // First, so that what follows happens under them: a rule set may look at either as a city or a unit is made.
        if (seat.government !== undefined) {
            game.playerGovernments.getByPlayer(player).set(new seat.government());
        }
        if (((_a = seat.advances) !== null && _a !== void 0 ? _a : []).length > 0) {
            const research = game.playerResearch.getByPlayer(player);
            ((_b = seat.advances) !== null && _b !== void 0 ? _b : []).forEach((AdvanceType) => research.addAdvance(AdvanceType, { starting: true }));
        }
        [
            ...((_c = seat.cities) !== null && _c !== void 0 ? _c : []).filter((city) => city === capital),
            ...((_d = seat.cities) !== null && _d !== void 0 ? _d : []).filter((city) => city !== capital),
        ].forEach((description) => {
            var _a, _b;
            const city = found(player, description);
            opening.cities.push(city);
            // The names the civilization keeps for a capital go with it. A city-founding unit asks for a capital's name
            //  every time (base-unit-action-found-city), so one left in the pool would name the next city anyone founds.
            if (description === capital) {
                game.cityNames
                    .filter((cityName) => cityName.civilization() === seat.civilization &&
                    cityName.capital())
                    .forEach((cityName) => game.cityNames.claim(cityName.name()));
            }
            ((_a = description.improvements) !== null && _a !== void 0 ? _a : []).forEach((Improvement) => {
                // What the rule set gave the city itself, as a first city's palace, isn't given twice. By its own class: one
                //  that extends it is another improvement.
                if (game.cityImprovements
                    .getByCity(city)
                    .some((improvement) => improvement.constructor === Improvement)) {
                    return;
                }
                // As a city that completes one makes it: the rule set's `Created` rules put it in the game.
                new Improvement(city, game.rules);
            });
            const size = (_b = description.size) !== null && _b !== void 0 ? _b : 1;
            if (size > 1) {
                const growth = game.cityGrowth.getByCity(city);
                // A set number of times, and not until it is the size: a rule set that won't let a city grow so far would
                //  otherwise never be done.
                for (let grown = growth.size(); grown < size; grown++) {
                    growth.grow();
                }
                if (growth.size() !== size) {
                    throw new checks_1.ScenarioError(scenario.id, [
                        `'${description.name}' was to have a size of ${size}, and the rule set left it at ${growth.size()}`,
                    ], true);
                }
            }
        });
        ((_e = seat.units) !== null && _e !== void 0 ? _e : []).forEach(({ type: UnitType, at: position, count = 1 }) => {
            const tile = world.get(position.x, position.y);
            for (let made = 0; made < count; made++) {
                opening.units.push(new UnitType(null, player, tile, game.rules));
            }
        });
        if (seat.gold !== undefined) {
            glue.setGold(player, seat.gold);
        }
    });
    ((_b = scenario.relations) !== null && _b !== void 0 ? _b : []).forEach(({ between: [one, other], treaty }) => {
        const player = playerOf(one), otherPlayer = playerOf(other);
        glue.makeContact(player, otherPlayer);
        if (treaty !== undefined) {
            glue.makeTreaty(treaty, player, otherPlayer);
        }
    });
    // A rule set may take one improvement away as another is built, or as a city is founded on it (in Civilization a
    //  mine and irrigation replace each other, and a city's tile keeps neither a mine nor a fortress): only what is
    //  still on the map was placed.
    opening.tileImprovements = opening.tileImprovements.filter((improvement) => game.tileImprovements.includes(improvement));
    return opening;
};
exports.placeOpening = placeOpening;
/**
 * Ends `game` with no winner, for `REFUSED_REASON`: for the glue's catch, whatever `placeOpening` threw, and whether
 *  or not anything was placed.
 *
 * A glue that switches off the units a rule set gives every player has, by then, a game in which nobody has anything,
 *  and a rule set may start its turns all the same. Ended, the game says why it can't be played, through the rule
 *  set's own `GameOver` rules. A game that has already ended is left as it is. Returns whether this ended it.
 */
const endRefused = (game) => (0, endGame_1.default)(checks_1.REFUSED_REASON, null, game.gameResult, game.rules, game.turn) !==
    null;
exports.endRefused = endRefused;
exports.default = exports.placeOpening;
//# sourceMappingURL=placeOpening.js.map