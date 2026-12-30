"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertScenario = exports.checkScenario = exports.capitalOf = exports.checkMap = exports.terrainAt = exports.onMap = exports.wrapOf = exports.mapRows = exports.MAX_CITY_SIZE = exports.MAX_UNIT_COUNT = exports.REFUSED_REASON = exports.said = exports.nameOf = exports.sameName = exports.ScenarioError = void 0;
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
    constructor(id, problems, changed = false, what = 'scenario') {
        super(`The ${what} '${id}' ${changed ? 'was only part placed' : "can't be used"}:\n${problems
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
/** `value` as words for a problem: never throws, as `String` does for an object with no way to be a string. */
const said = (value) => {
    try {
        return String(value);
    }
    catch (_a) {
        return `a value that can't be read (${typeof value})`;
    }
};
exports.said = said;
// A list a description may leave out. Anything else that isn't a list is said once, and read as none.
const listOf = (problems, what, value) => {
    if (value === undefined) {
        return [];
    }
    if (!Array.isArray(value)) {
        problems.push(`${what} are not a list`);
        return [];
    }
    // A gap in a list becomes `undefined`, which is then told as whatever else isn't a description there.
    return Array.from(value);
};
/** What a reason of a scenario's own for ending must be: lower-case words joined by hyphens. */
const REASON = /^[a-z]+(-[a-z]+)*$/;
/** Why a game whose opening was refused ended (`GameResult#reason`), when the glue ends it with `endRefused`. */
exports.REFUSED_REASON = 'scenario-refused';
/** What an arrival's id must be. */
const ARRIVAL_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TREATIES = ['war', 'peace', 'ceasefire', 'alliance'];
/** The largest `count` an opening unit may have: more than this on one tile is a slip of the hand. */
exports.MAX_UNIT_COUNT = 50;
/** The largest `size` an opening city may have: `placeOpening` grows a city one citizen at a time. */
exports.MAX_CITY_SIZE = 50;
/** The map's rows, north to south, each as its letters, without blank lines or the white space around each. */
const mapRows = (map) => (typeof (map === null || map === void 0 ? void 0 : map.terrain) === 'string' ? map.terrain : '')
    .split('\n')
    .map((row) => row.trim())
    .filter((row) => row !== '')
    // By code point, as the legend's letters are.
    .map((row) => Array.from(row));
exports.mapRows = mapRows;
// A description's own part: an object that isn't a list.
const isDescription = (value) => isObject(value) && !Array.isArray(value);
/** Which ways a map goes round: both, but for an axis its `wrap` says `false` for. */
const wrapOf = (map) => ({
    x: (isDescription(map === null || map === void 0 ? void 0 : map.wrap) ? map.wrap.x : undefined) !== false,
    y: (isDescription(map === null || map === void 0 ? void 0 : map.wrap) ? map.wrap.y : undefined) !== false,
});
exports.wrapOf = wrapOf;
/**
 * Whether `position` is a tile of a map of this size. A world that goes round answers for any position, so this asks
 *  the map's own size.
 */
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
    const problems = [];
    try {
        describeMap(problems, map);
    }
    catch (error) {
        // As `checkScenario` does: a width that is a symbol, say, can't even be put into words.
        problems.push(`the map can't be read: ${(0, exports.said)(error === null || error === void 0 ? void 0 : error.message)}`);
    }
    return problems;
};
exports.checkMap = checkMap;
const describeMap = (problems, map) => {
    const rows = (0, exports.mapRows)(map), legend = isObject(map.legend) ? map.legend : {};
    if (typeof map.id !== 'string' || map.id === '') {
        problems.push('the map has no id');
    }
    if (typeof map.terrain !== 'string') {
        problems.push("the map's terrain is not a string");
    }
    if (!isObject(map.legend)) {
        problems.push('the map has no legend');
    }
    const wrap = (0, exports.wrapOf)(map), wraps = isDescription(map.wrap)
        ? map.wrap
        : {};
    if (map.wrap !== undefined && !isDescription(map.wrap)) {
        problems.push("the map's `wrap` is not a description");
    }
    ['x', 'y'].forEach((axis) => {
        if (wraps[axis] !== undefined && typeof wraps[axis] !== 'boolean') {
            problems.push(`the map's \`wrap.${axis}\` is ${(0, exports.said)(wraps[axis])}, and not true or false`);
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
        return;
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
};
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
    var _a;
    // Only what is a city: a list with a gap in it has `undefined` there, which `checkScenario` tells.
    const cities = (Array.isArray(seat === null || seat === void 0 ? void 0 : seat.cities) ? seat.cities : []).filter((city) => isObject(city));
    return ((_a = cities.find((city) => city.capital === true)) !== null && _a !== void 0 ? _a : cities[0]);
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
const checkScenario = (scenario) => {
    if (!isObject(scenario)) {
        return ['the scenario is not a description'];
    }
    const problems = [];
    try {
        describe(problems, scenario);
    }
    catch (error) {
        // Each shape of bad description is meant to be told above: this is for the one nobody thought of.
        problems.push(`the description can't be read: ${(0, exports.said)(error === null || error === void 0 ? void 0 : error.message)}`);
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
    // A unit of `who`'s; `placed` is told of one that is on the map.
    const describeUnit = (unit, nth, who, placed) => {
        if (!isObject(unit)) {
            problems.push(`unit ${nth} of ${who} is not a description`);
            return;
        }
        const what = `a ${(0, exports.nameOf)(unit.type)} of ${who}`;
        note(unit.type, `the type of a unit of ${who}`);
        if (position(what, unit.at, false)) {
            placed(what);
        }
        if (unit.count !== undefined &&
            (!Number.isInteger(unit.count) ||
                unit.count < 1 ||
                unit.count > exports.MAX_UNIT_COUNT)) {
            problems.push(`${what} has a count of ${unit.count}, which is not a whole number from 1 to ${exports.MAX_UNIT_COUNT}`);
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
        if (typeof seat.choosable !== 'boolean') {
            problems.push(`${who} has a \`choosable\` of ${(0, exports.said)(seat.choosable)}, and not true or false`);
        }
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
            if (city.capital !== undefined && typeof city.capital !== 'boolean') {
                problems.push(`${what} has a \`capital\` of ${(0, exports.said)(city.capital)}, and not true or false`);
            }
            if (city.size !== undefined &&
                (!Number.isInteger(city.size) ||
                    city.size < 1 ||
                    city.size > exports.MAX_CITY_SIZE)) {
                problems.push(`${what} has a size of ${(0, exports.said)(city.size)}, which is not a whole number from 1 to ${exports.MAX_CITY_SIZE}`);
            }
            listOf(problems, `the improvements of ${what}`, city.improvements).forEach((Improvement) => note(Improvement, `an improvement of ${what}`));
        });
        listOf(problems, `the units of ${who}`, seat.units).forEach((unit, nth) => describeUnit(unit, nth, who, (what) => claim(index, what, unit.at)));
        listOf(problems, `the advances of ${who}`, seat.advances).forEach((AdvanceType) => note(AdvanceType, `an advance of ${who}`));
        if (seat.gold !== undefined &&
            (!Number.isInteger(seat.gold) || seat.gold < 0)) {
            problems.push(`${who} has ${seat.gold} gold, which is not a whole number of 0 or more`);
        }
        if (seat.government !== undefined) {
            note(seat.government, `the government of ${who}`);
        }
    });
    const improved = new Set();
    listOf(problems, 'the tile improvements', scenario.tileImprovements).forEach((entry, index) => {
        if (!isObject(entry)) {
            problems.push(`tile improvements ${index} is not a description`);
            return;
        }
        const what = `tile improvements ${index}`, placed = position(what, entry.position, false), where = placed ? `the tile improvements at ${at(entry.position)}` : what;
        if (placed) {
            if (improved.has(at(entry.position))) {
                problems.push(`${where} are given more than once`);
            }
            improved.add(at(entry.position));
        }
        const improvements = listOf(problems, `the improvements of ${where}`, entry.improvements);
        if (improvements.length === 0) {
            problems.push(`${where} have no improvements`);
        }
        improvements.forEach((Improvement, nth) => {
            note(Improvement, `an improvement of ${where}`);
            if (typeof Improvement === 'function' &&
                improvements.indexOf(Improvement) !== nth) {
                problems.push(`${where} have ${(0, exports.nameOf)(Improvement)} more than once`);
            }
        });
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
    const arrivalIds = new Set();
    listOf(problems, 'the arrivals', scenario.arrivals).forEach((arrival, index) => {
        if (!isObject(arrival)) {
            problems.push(`arrival ${index} is not a description`);
            return;
        }
        const { id, civilization, turn } = arrival, named = typeof id === 'string' && ARRIVAL_ID.test(id), what = named ? `the arrival '${id}'` : `arrival ${index}`;
        if (!named) {
            problems.push(`${what} needs an id of lower-case words and digits joined by hyphens`);
        }
        else if (arrivalIds.has(id)) {
            problems.push(`more than one arrival is '${id}'`);
        }
        else {
            arrivalIds.add(id);
        }
        if (!seats.some((seat) => isObject(seat) && seat.civilization === civilization)) {
            problems.push(`${what} is of ${(0, exports.nameOf)(civilization)}, which has no seat`);
        }
        if (!Number.isInteger(turn) || turn < 2) {
            problems.push(`${what} is in turn ${(0, exports.said)(turn)}, and not a whole number from 2`);
        }
        if (arrival.over !== undefined &&
            !['land', 'water'].includes(arrival.over)) {
            problems.push(`${what} is \`over\` ${(0, exports.said)(arrival.over)}, and not land or water`);
        }
        const units = listOf(problems, `the units of ${what}`, arrival.units);
        if (units.length === 0) {
            problems.push(`${what} has no units`);
        }
        units.forEach((unit, nth) => describeUnit(unit, nth, what, () => { }));
    });
    if (scenario.calendar !== undefined) {
        if (!isObject(scenario.calendar)) {
            problems.push('the calendar is not a description');
            return;
        }
        const { firstYear, yearsPerTurn, lastYear, lastYearReason } = scenario.calendar;
        if (lastYearReason !== undefined) {
            if (lastYearReason === '') {
                problems.push("the calendar's reason for ending is empty");
            }
            else if (typeof lastYearReason !== 'string' ||
                !REASON.test(lastYearReason)) {
                problems.push(`the calendar's reason for ending is ${(0, exports.said)(lastYearReason)}, and not lower-case words joined by hyphens`);
            }
            else if (lastYearReason === exports.REFUSED_REASON) {
                // A game that ran its course would be told as one that never began.
                problems.push(`the calendar's reason for ending is '${exports.REFUSED_REASON}', which is the reason of a game whose opening was refused`);
            }
            if (lastYear === undefined) {
                problems.push('the calendar has a reason for ending, and no last year to end in');
            }
        }
        if (!Number.isFinite(firstYear)) {
            problems.push(`the calendar's first year is ${firstYear}`);
        }
        if (!Number.isFinite(yearsPerTurn) || yearsPerTurn <= 0) {
            problems.push(`the calendar has ${yearsPerTurn} years to a turn`);
        }
        if (lastYear !== undefined && !Number.isFinite(lastYear)) {
            problems.push(`the calendar's last year is ${(0, exports.said)(lastYear)}, and not a number`);
        }
        else if (lastYear !== undefined && !(lastYear >= firstYear)) {
            problems.push(`the calendar's last year, ${lastYear}, is before its first, ${firstYear}`);
        }
    }
};
/** Throws a `ScenarioError` that lists everything `checkScenario` finds, if it finds anything. */
const assertScenario = (scenario) => {
    const problems = (0, exports.checkScenario)(scenario);
    if (problems.length > 0) {
        throw new ScenarioError((0, exports.said)(scenario === null || scenario === void 0 ? void 0 : scenario.id), problems);
    }
};
exports.assertScenario = assertScenario;
exports.default = exports.checkScenario;
//# sourceMappingURL=checks.js.map