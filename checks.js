"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertScenario = exports.checkScenario = exports.capitalOf = exports.checkMap = exports.terrainAt = exports.onMap = exports.wrapOf = exports.mapRows = exports.MAX_UNIT_COUNT = exports.nameOf = exports.sameName = exports.ScenarioError = void 0;
const Types_1 = require("@civ-clone/core-terrain/Types");
const topologies_1 = require("@civ-clone/core-world/topologies");
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
/**
 * What is wrong with a scenario, every problem found and not only the first: `problems` has one line for each.
 *
 * `changed` says whether the game was touched. It is `false` for everything found by checking, which comes before any
 *  change, and `true` when placing an opening stopped part way, with some of it in the game.
 */
class ScenarioError extends Error {
    constructor(id, problems, changed = false) {
        super(`The scenario '${id}' ${changed ? 'was only part placed' : "can't be used"}:\n${problems
            .map((problem) => `- ${problem}`)
            .join('\n')}`);
        this.name = 'ScenarioError';
        this.problems = problems;
        this.changed = changed;
    }
}
exports.ScenarioError = ScenarioError;
// As core-civilization's `CityNameRegistry` compares names: two that differ only in case are one name to a player.
const collator = new Intl.Collator('en', { sensitivity: 'accent' });
const sameName = (a, b) => collator.compare(a.trim(), b.trim()) === 0;
exports.sameName = sameName;
/** A class's name as a save has it, or a word for anything that isn't a class: never throws. */
const nameOf = (Class) => typeof Class === 'function' ? (0, DataObject_1.typeNameOf)(Class) : String(Class);
exports.nameOf = nameOf;
const isObject = (value) => typeof value === 'object' && value !== null;
// A list a description may leave out. Anything else that isn't a list is said once, and read as none.
const listOf = (problems, what, value) => {
    if (value === undefined) {
        return [];
    }
    if (!Array.isArray(value)) {
        problems.push(`${what} are not a list`);
        return [];
    }
    return value;
};
const TREATIES = ['war', 'peace', 'ceasefire', 'alliance'];
/** The largest `count` an opening unit may have: more than this on one tile is a slip of the hand. */
exports.MAX_UNIT_COUNT = 50;
/** The map's rows, north to south, each as its letters, without blank lines or the white space around each. */
const mapRows = (map) => (typeof (map === null || map === void 0 ? void 0 : map.terrain) === 'string' ? map.terrain : '')
    .split('\n')
    .map((row) => row.trim())
    .filter((row) => row !== '')
    // By code point, as the legend's letters are.
    .map((row) => Array.from(row));
exports.mapRows = mapRows;
/** Which ways a map goes round: both, but for an axis its `wrap` says `false` for. */
const wrapOf = (map) => ({
    x: (isObject(map === null || map === void 0 ? void 0 : map.wrap) ? map.wrap.x : undefined) !== false,
    y: (isObject(map === null || map === void 0 ? void 0 : map.wrap) ? map.wrap.y : undefined) !== false,
});
exports.wrapOf = wrapOf;
/** Whether `position` is a tile of a map of this size. A world wraps, so it would answer for any position. */
const onMap = (position, width, height) => {
    const { x, y } = isObject(position) ? position : {};
    return (Number.isInteger(x) &&
        Number.isInteger(y) &&
        x >= 0 &&
        x < width &&
        y >= 0 &&
        y < height);
};
exports.onMap = onMap;
/** The terrain the map has at `position`, or `null` off the map or for a letter the legend hasn't. */
const terrainAt = (map, position) => {
    var _a, _b;
    if (!(0, exports.onMap)(position, map.width, map.height)) {
        return null;
    }
    const letter = (_a = (0, exports.mapRows)(map)[position.y]) === null || _a === void 0 ? void 0 : _a[position.x];
    return (letter !== undefined && ((_b = map.legend) === null || _b === void 0 ? void 0 : _b[letter])) || null;
};
exports.terrainAt = terrainAt;
const isLand = (TerrainType) => TerrainType !== null &&
    (TerrainType === Types_1.Land ||
        Object.prototype.isPrototypeOf.call(Types_1.Land.prototype, TerrainType.prototype));
const at = (position) => isObject(position) ? `${position.x},${position.y}` : String(position);
/**
 * What is wrong with a map, one line for each problem, and none for a map that can be played: its id, its grid and
 *  size, each row's length, and a terrain for every letter.
 */
const checkMap = (map) => {
    if (!isObject(map)) {
        return ['the scenario has no map'];
    }
    const problems = [], rows = (0, exports.mapRows)(map), legend = isObject(map.legend) ? map.legend : {};
    if (typeof map.id !== 'string' || map.id === '') {
        problems.push('the map has no id');
    }
    if (typeof map.terrain !== 'string') {
        problems.push("the map's terrain is not a string");
    }
    if (!isObject(map.legend)) {
        problems.push('the map has no legend');
    }
    const wrap = (0, exports.wrapOf)(map), wraps = isObject(map.wrap) ? map.wrap : {};
    if (map.wrap !== undefined && !isObject(map.wrap)) {
        problems.push("the map's `wrap` is not a description");
    }
    ['x', 'y'].forEach((axis) => {
        if (wraps[axis] !== undefined && typeof wraps[axis] !== 'boolean') {
            problems.push(`the map's \`wrap.${axis}\` is ${wraps[axis]}, and not true or false`);
        }
    });
    // The grid says what it can be laid out as: a staggered or hexagonal one needs an even height only where it goes
    //  round north to south.
    try {
        (0, topologies_1.default)(map.topologyId, map.width, map.height, wrap);
    }
    catch (error) {
        problems.push(`the map's grid: ${error.message}`);
    }
    if (typeof map.terrain !== 'string') {
        return problems;
    }
    if (rows.length !== map.height) {
        problems.push(`the map has ${rows.length} rows of terrain, and its height is ${map.height}`);
    }
    rows.forEach((letters, y) => {
        if (letters.length !== map.width) {
            problems.push(`row ${y} of the map has ${letters.length} tiles, and its width is ${map.width}`);
        }
    });
    const unknown = new Set();
    rows.forEach((letters) => letters.forEach((letter) => {
        if (!Object.prototype.hasOwnProperty.call(legend, letter) ||
            typeof legend[letter] !== 'function') {
            unknown.add(letter);
        }
    }));
    if (unknown.size > 0) {
        problems.push(`the map's legend has no terrain for ${[...unknown]
            .sort()
            .map((letter) => `'${letter}'`)
            .join(', ')}`);
    }
    return problems;
};
exports.checkMap = checkMap;
const checkPosition = (problems, map, what, position, land) => {
    if (!(0, exports.onMap)(position, map.width, map.height)) {
        problems.push(`${what} is at ${at(position)}, which is off the map`);
        return;
    }
    // A letter with no terrain is the map's problem, told once there.
    const TerrainType = (0, exports.terrainAt)(map, position);
    if (land && TerrainType !== null && !isLand(TerrainType)) {
        problems.push(`${what} is at ${at(position)}, which is ${(0, exports.nameOf)(TerrainType)} and not land`);
    }
};
/** The city of `seat` that is its capital: the one marked, or the first listed. */
const capitalOf = (seat) => {
    var _a, _b, _c;
    return (_b = ((_a = seat.cities) !== null && _a !== void 0 ? _a : []).find((city) => city.capital === true)) !== null && _b !== void 0 ? _b : ((_c = seat.cities) !== null && _c !== void 0 ? _c : [])[0];
};
exports.capitalOf = capitalOf;
/**
 * What is wrong with a scenario's description, one line for each problem, and none for one that can be played. It
 *  needs no game, so a scenario's own tests can call it, and it never throws, whatever it is given:
 *
 * - the map (`checkMap`);
 * - every seat has a civilization no other seat has, and at least one leader, each a leader of that civilization;
 * - every start tile and city is on the map and on land, and every unit is on the map;
 * - no tile is claimed by two seats, as a start, a city or where a unit stands;
 * - no two cities share a name (whatever its case) or a tile, each has a size of at least 1, and a seat marks one
 *    capital at most;
 * - a unit's count is a whole number from 1 to `MAX_UNIT_COUNT`, and a seat's gold a whole number of 0 or more;
 * - relations are between two different seats, each pair once;
 * - the calendar moves forwards, and ends no earlier than it begins;
 * - no two classes the scenario names share a name, as saves, seats and translations all go by it.
 */
const checkScenario = (scenario) => {
    var _a;
    if (!isObject(scenario)) {
        return ['the scenario is not a description'];
    }
    const problems = [];
    try {
        describe(problems, scenario);
    }
    catch (error) {
        // Each shape of bad description is meant to be told above: this is for the one nobody thought of.
        problems.push(`the description can't be read: ${(_a = error === null || error === void 0 ? void 0 : error.message) !== null && _a !== void 0 ? _a : error}`);
    }
    return problems;
};
exports.checkScenario = checkScenario;
const describe = (problems, scenario) => {
    const { map } = scenario, classes = new Map(), 
    // Every class the scenario names, so that two of one name are found whatever kind each is.
    note = (Class, what) => {
        if (typeof Class !== 'function') {
            problems.push(`${what} is not a class`);
            return;
        }
        const name = (0, exports.nameOf)(Class);
        // What core-data-object's `ClassRegistry` refuses too: a save couldn't name it.
        if (name.length <= 1) {
            problems.push(`${what} is a class with no name of its own`);
            return;
        }
        const existing = classes.get(name);
        if (existing !== undefined && existing !== Class) {
            problems.push(`two different classes are named '${name}'`);
        }
        classes.set(name, Class);
    };
    if (typeof scenario.id !== 'string' || scenario.id === '') {
        problems.push('the scenario has no id');
    }
    problems.push(...(0, exports.checkMap)(map));
    const mapped = isObject(map), position = (what, where, land) => {
        if (!isObject(where)) {
            problems.push(`${what} has no position`);
            return false;
        }
        if (mapped) {
            checkPosition(problems, map, what, where, land);
        }
        return true;
    };
    Object.entries(mapped && isObject(map.legend) ? map.legend : {}).forEach(([letter, TerrainType]) => note(TerrainType, `the legend's terrain for '${letter}'`));
    const seats = listOf(problems, 'the seats', scenario.seats);
    if (seats.length === 0) {
        problems.push('the scenario has no seats');
    }
    const cityNames = [], cityTiles = new Set(), 
    // The first seat to claim each tile, and what it has there.
    claims = new Map(), claim = (seat, what, where) => {
        const claimed = claims.get(at(where));
        if (claimed === undefined) {
            claims.set(at(where), { seat, what });
        }
        else if (claimed.seat !== seat) {
            problems.push(`${what} is at ${at(where)}, where ${claimed.what} is`);
        }
    };
    seats.forEach((seat, index) => {
        if (!isObject(seat)) {
            problems.push(`seat ${index} is not a description`);
            return;
        }
        const who = typeof seat.civilization === 'function'
            ? (0, exports.nameOf)(seat.civilization)
            : `seat ${index}`;
        note(seat.civilization, `the civilization of seat ${index}`);
        if (seats.findIndex((other) => isObject(other) && other.civilization === seat.civilization) !== index) {
            problems.push(`${who} has more than one seat`);
        }
        const leaders = listOf(problems, `the leaders of ${who}`, seat.leaders);
        if (leaders.length === 0) {
            problems.push(`${who} has no leader`);
        }
        leaders.forEach((LeaderType) => {
            var _a, _b;
            note(LeaderType, `a leader of ${who}`);
            if (typeof LeaderType !== 'function') {
                return;
            }
            let leads = null;
            try {
                leads = (_b = (_a = LeaderType).civilization) === null || _b === void 0 ? void 0 : _b.call(_a);
            }
            catch (_c) {
                // Says so itself, below.
            }
            if (leads !== seat.civilization) {
                problems.push(`${(0, exports.nameOf)(LeaderType)} is listed as a leader of ${who}, and isn't one`);
            }
        });
        if (position(`the start of ${who}`, seat.start, true)) {
            claim(index, `the start of ${who}`, seat.start);
        }
        const cities = listOf(problems, `the cities of ${who}`, seat.cities).filter((city, nth) => {
            if (!isObject(city)) {
                problems.push(`city ${nth} of ${who} is not a description`);
            }
            return isObject(city);
        });
        if (cities.filter((city) => city.capital === true).length > 1) {
            problems.push(`${who} has more than one capital`);
        }
        cities.forEach((city) => {
            const named = typeof city.name === 'string' && city.name.trim() !== '', what = named ? `${who}'s city '${city.name}'` : `a city of ${who}`;
            if (!named) {
                problems.push(`a city of ${who} at ${at(city.at)} has no name`);
            }
            else if (cityNames.some((name) => (0, exports.sameName)(name, city.name))) {
                problems.push(`more than one city is named '${city.name}'`);
            }
            else {
                cityNames.push(city.name);
            }
            if (position(what, city.at, true)) {
                // Two cities on a tile are said as that, whoever's they are.
                if (cityTiles.has(at(city.at))) {
                    problems.push(`more than one city is at ${at(city.at)}`);
                }
                else {
                    claim(index, what, city.at);
                }
                cityTiles.add(at(city.at));
            }
            if (city.size !== undefined &&
                (!Number.isInteger(city.size) || city.size < 1)) {
                problems.push(`${what} has a size of ${city.size}`);
            }
            listOf(problems, `the improvements of ${what}`, city.improvements).forEach((Improvement) => note(Improvement, `an improvement of ${what}`));
        });
        listOf(problems, `the units of ${who}`, seat.units).forEach((unit, nth) => {
            if (!isObject(unit)) {
                problems.push(`unit ${nth} of ${who} is not a description`);
                return;
            }
            const what = `a ${(0, exports.nameOf)(unit.type)} of ${who}`;
            note(unit.type, `the type of a unit of ${who}`);
            if (position(what, unit.at, false)) {
                claim(index, what, unit.at);
            }
            if (unit.count !== undefined &&
                (!Number.isInteger(unit.count) ||
                    unit.count < 1 ||
                    unit.count > exports.MAX_UNIT_COUNT)) {
                problems.push(`${what} has a count of ${unit.count}, which is not a whole number from 1 to ${exports.MAX_UNIT_COUNT}`);
            }
        });
        listOf(problems, `the advances of ${who}`, seat.advances).forEach((AdvanceType) => note(AdvanceType, `an advance of ${who}`));
        if (seat.gold !== undefined &&
            (!Number.isInteger(seat.gold) || seat.gold < 0)) {
            problems.push(`${who} has ${seat.gold} gold, which is not a whole number of 0 or more`);
        }
        if (seat.government !== undefined) {
            note(seat.government, `the government of ${who}`);
        }
    });
    const pairs = new Set();
    listOf(problems, 'the relations', scenario.relations).forEach((relation, index) => {
        const between = isObject(relation) ? relation.between : undefined;
        if (!Array.isArray(between) || between.length !== 2) {
            problems.push(`relation ${index} is not between two seats`);
            return;
        }
        const [one, other] = between, names = [one, other].map(exports.nameOf), what = `the relation between ${names[0]} and ${names[1]}`;
        [one, other].forEach((CivilizationType) => {
            if (!seats.some((seat) => isObject(seat) && seat.civilization === CivilizationType)) {
                problems.push(`${what} names ${(0, exports.nameOf)(CivilizationType)}, which has no seat`);
            }
        });
        if (one === other) {
            problems.push(`${what} is between a seat and itself`);
        }
        if (relation.treaty !== undefined &&
            !TREATIES.includes(relation.treaty)) {
            problems.push(`${what} has the treaty '${relation.treaty}'`);
        }
        const pair = [...names].sort().join(' and ');
        if (pairs.has(pair)) {
            problems.push(`${what} is given more than once`);
        }
        pairs.add(pair);
    });
    if (scenario.calendar !== undefined) {
        if (!isObject(scenario.calendar)) {
            problems.push('the calendar is not a description');
            return;
        }
        const { firstYear, yearsPerTurn, lastYear } = scenario.calendar;
        if (!Number.isFinite(firstYear)) {
            problems.push(`the calendar's first year is ${firstYear}`);
        }
        if (!Number.isFinite(yearsPerTurn) || yearsPerTurn <= 0) {
            problems.push(`the calendar has ${yearsPerTurn} years to a turn`);
        }
        if (lastYear !== undefined && !(lastYear >= firstYear)) {
            problems.push(`the calendar's last year, ${lastYear}, is before its first, ${firstYear}`);
        }
    }
};
/** Throws a `ScenarioError` that lists everything `checkScenario` finds, if it finds anything. */
const assertScenario = (scenario) => {
    const problems = (0, exports.checkScenario)(scenario);
    if (problems.length > 0) {
        throw new ScenarioError(String(scenario === null || scenario === void 0 ? void 0 : scenario.id), problems);
    }
};
exports.assertScenario = assertScenario;
exports.default = exports.checkScenario;
//# sourceMappingURL=checks.js.map