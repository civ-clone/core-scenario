"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertScenario = exports.checkScenario = exports.capitalOf = exports.checkMap = exports.terrainAt = exports.onMap = exports.mapRows = exports.sameName = exports.ScenarioError = void 0;
const Types_1 = require("@civ-clone/core-terrain/Types");
const topologies_1 = require("@civ-clone/core-world/topologies");
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
/** What is wrong with a scenario, every problem found and not only the first: `problems` has one line for each. */
class ScenarioError extends Error {
    constructor(id, problems) {
        super(`The scenario '${id}' can't be used:\n${problems
            .map((problem) => `- ${problem}`)
            .join('\n')}`);
        this.name = 'ScenarioError';
        this.problems = problems;
    }
}
exports.ScenarioError = ScenarioError;
// As core-civilization's `CityNameRegistry` compares names: two that differ only in case are one name to a player.
const collator = new Intl.Collator('en', { sensitivity: 'accent' });
const sameName = (a, b) => collator.compare(a.trim(), b.trim()) === 0;
exports.sameName = sameName;
const nameOf = (Class) => typeof Class === 'function' ? (0, DataObject_1.typeNameOf)(Class) : String(Class);
/** The map's rows, north to south, without blank lines or the white space around each. */
const mapRows = (map) => map.terrain
    .split('\n')
    .map((row) => row.trim())
    .filter((row) => row !== '');
exports.mapRows = mapRows;
/** Whether `position` is a tile of a map of this size. A world wraps, so it would answer for any position. */
const onMap = ({ x, y }, width, height) => Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < height;
exports.onMap = onMap;
/** The terrain the map has at `position`, or `null` off the map or for a letter the legend hasn't. */
const terrainAt = (map, position) => {
    var _a;
    if (!(0, exports.onMap)(position, map.width, map.height)) {
        return null;
    }
    const letter = (_a = (0, exports.mapRows)(map)[position.y]) === null || _a === void 0 ? void 0 : _a[position.x];
    return (letter !== undefined && map.legend[letter]) || null;
};
exports.terrainAt = terrainAt;
const isLand = (TerrainType) => TerrainType !== null &&
    (TerrainType === Types_1.Land ||
        Object.prototype.isPrototypeOf.call(Types_1.Land.prototype, TerrainType.prototype));
const at = ({ x, y }) => `${x},${y}`;
/**
 * What is wrong with a map, one line for each problem, and none for a map that can be played: its id, its grid and
 *  size, each row's length, and a terrain for every letter.
 */
const checkMap = (map) => {
    const problems = [], rows = (0, exports.mapRows)(map);
    if (typeof map.id !== 'string' || map.id === '') {
        problems.push('the map has no id');
    }
    try {
        (0, topologies_1.default)(map.topologyId, map.width, map.height);
    }
    catch (error) {
        problems.push(`the map's grid: ${error.message}`);
    }
    if (rows.length !== map.height) {
        problems.push(`the map has ${rows.length} rows of terrain, and its height is ${map.height}`);
    }
    rows.forEach((row, y) => {
        // By code point, as the legend's letters are.
        const letters = Array.from(row);
        if (letters.length !== map.width) {
            problems.push(`row ${y} of the map has ${letters.length} tiles, and its width is ${map.width}`);
        }
    });
    const unknown = new Set();
    rows.forEach((row) => Array.from(row).forEach((letter) => {
        if (typeof map.legend[letter] !== 'function') {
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
        problems.push(`${what} is at ${at(position)}, which is ${nameOf(TerrainType)} and not land`);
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
 *  needs no game, so a scenario's own tests can call it:
 *
 * - the map (`checkMap`);
 * - every seat has a civilization no other seat has, and at least one leader, each a leader of that civilization;
 * - every start tile and city is on the map and on land, and every unit is on the map;
 * - no two cities share a name (whatever its case) or a tile, each has a size of at least 1, and a seat marks one
 *    capital at most;
 * - relations are between two different seats, each pair once;
 * - the calendar moves forwards, and ends no earlier than it begins;
 * - no two classes the scenario names share a name, as saves, seats and translations all go by it.
 */
const checkScenario = (scenario) => {
    var _a;
    const problems = [], { map } = scenario, classes = new Map(), 
    // Every class the scenario names, so that two of one name are found whatever kind each is.
    note = (Class, what) => {
        if (typeof Class !== 'function') {
            problems.push(`${what} is not a class`);
            return;
        }
        const name = nameOf(Class);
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
    Object.entries(map.legend).forEach(([letter, TerrainType]) => note(TerrainType, `the legend's terrain for '${letter}'`));
    if (scenario.seats.length === 0) {
        problems.push('the scenario has no seats');
    }
    const cityNames = [], cityTiles = new Set();
    scenario.seats.forEach((seat, index) => {
        var _a, _b, _c;
        const who = typeof seat.civilization === 'function'
            ? nameOf(seat.civilization)
            : `seat ${index}`;
        note(seat.civilization, `the civilization of seat ${index}`);
        if (scenario.seats.findIndex((other) => other.civilization === seat.civilization) !== index) {
            problems.push(`${who} has more than one seat`);
        }
        if (seat.leaders.length === 0) {
            problems.push(`${who} has no leader`);
        }
        seat.leaders.forEach((LeaderType) => {
            note(LeaderType, `a leader of ${who}`);
            let leads = null;
            try {
                leads = LeaderType.civilization();
            }
            catch (_a) {
                // Says so itself, below.
            }
            if (leads !== seat.civilization) {
                problems.push(`${nameOf(LeaderType)} is listed as a leader of ${who}, and isn't one`);
            }
        });
        checkPosition(problems, map, `the start of ${who}`, seat.start, true);
        const cities = (_a = seat.cities) !== null && _a !== void 0 ? _a : [];
        if (cities.filter((city) => city.capital === true).length > 1) {
            problems.push(`${who} has more than one capital`);
        }
        cities.forEach((city) => {
            var _a;
            const what = `${who}'s city '${city.name}'`;
            if (typeof city.name !== 'string' || city.name.trim() === '') {
                problems.push(`a city of ${who} at ${at(city.at)} has no name`);
            }
            else if (cityNames.some((name) => (0, exports.sameName)(name, city.name))) {
                problems.push(`more than one city is named '${city.name}'`);
            }
            else {
                cityNames.push(city.name);
            }
            checkPosition(problems, map, what, city.at, true);
            if (cityTiles.has(at(city.at))) {
                problems.push(`more than one city is at ${at(city.at)}`);
            }
            cityTiles.add(at(city.at));
            if (city.size !== undefined &&
                (!Number.isInteger(city.size) || city.size < 1)) {
                problems.push(`${what} has a size of ${city.size}`);
            }
            ((_a = city.improvements) !== null && _a !== void 0 ? _a : []).forEach((Improvement) => note(Improvement, `an improvement of ${what}`));
        });
        ((_b = seat.units) !== null && _b !== void 0 ? _b : []).forEach((unit) => {
            const what = `a ${nameOf(unit.type)} of ${who}`;
            note(unit.type, `the type of a unit of ${who}`);
            checkPosition(problems, map, what, unit.at, false);
            if (unit.count !== undefined &&
                (!Number.isInteger(unit.count) || unit.count < 1)) {
                problems.push(`${what} has a count of ${unit.count}`);
            }
        });
        ((_c = seat.advances) !== null && _c !== void 0 ? _c : []).forEach((AdvanceType) => note(AdvanceType, `an advance of ${who}`));
        if (seat.gold !== undefined &&
            (!Number.isFinite(seat.gold) || seat.gold < 0)) {
            problems.push(`${who} has ${seat.gold} gold`);
        }
        if (seat.government !== undefined) {
            note(seat.government, `the government of ${who}`);
        }
    });
    const pairs = new Set();
    ((_a = scenario.relations) !== null && _a !== void 0 ? _a : []).forEach(({ between: [one, other] }) => {
        const names = [one, other].map(nameOf), what = `the relation between ${names[0]} and ${names[1]}`;
        [one, other].forEach((CivilizationType) => {
            if (!scenario.seats.some((seat) => seat.civilization === CivilizationType)) {
                problems.push(`${what} names ${nameOf(CivilizationType)}, which has no seat`);
            }
        });
        if (one === other) {
            problems.push(`${what} is between a seat and itself`);
        }
        const pair = [...names].sort().join(' and ');
        if (pairs.has(pair)) {
            problems.push(`${what} is given more than once`);
        }
        pairs.add(pair);
    });
    if (scenario.calendar !== undefined) {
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
    return problems;
};
exports.checkScenario = checkScenario;
/** Throws a `ScenarioError` that lists everything `checkScenario` finds, if it finds anything. */
const assertScenario = (scenario) => {
    const problems = (0, exports.checkScenario)(scenario);
    if (problems.length > 0) {
        throw new ScenarioError(scenario.id, problems);
    }
};
exports.assertScenario = assertScenario;
exports.default = exports.checkScenario;
//# sourceMappingURL=checks.js.map