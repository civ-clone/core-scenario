import { FixedMap, Position, Scenario, Seat } from './Scenario';
import { Land } from '@civ-clone/core-terrain/Types';
import Terrain from '@civ-clone/core-terrain/Terrain';
import createTopology from '@civ-clone/core-world/topologies';
import { typeNameOf } from '@civ-clone/core-data-object/DataObject';

/** What is wrong with a scenario, every problem found and not only the first: `problems` has one line for each. */
export class ScenarioError extends Error {
  readonly problems: string[];

  constructor(id: string, problems: string[]) {
    super(
      `The scenario '${id}' can't be used:\n${problems
        .map((problem: string): string => `- ${problem}`)
        .join('\n')}`
    );

    this.name = 'ScenarioError';
    this.problems = problems;
  }
}

// As core-civilization's `CityNameRegistry` compares names: two that differ only in case are one name to a player.
const collator = new Intl.Collator('en', { sensitivity: 'accent' });

export const sameName = (a: string, b: string): boolean =>
  collator.compare(a.trim(), b.trim()) === 0;

type Named = { name: string; type?: string };

const nameOf = (Class: unknown): string =>
  typeof Class === 'function' ? typeNameOf(Class as Named) : String(Class);

/** The map's rows, north to south, without blank lines or the white space around each. */
export const mapRows = (map: FixedMap): string[] =>
  map.terrain
    .split('\n')
    .map((row: string): string => row.trim())
    .filter((row: string): boolean => row !== '');

/** Whether `position` is a tile of a map of this size. A world wraps, so it would answer for any position. */
export const onMap = (
  { x, y }: Position,
  width: number,
  height: number
): boolean =>
  Number.isInteger(x) &&
  Number.isInteger(y) &&
  x >= 0 &&
  x < width &&
  y >= 0 &&
  y < height;

/** The terrain the map has at `position`, or `null` off the map or for a letter the legend hasn't. */
export const terrainAt = (
  map: FixedMap,
  position: Position
): typeof Terrain | null => {
  if (!onMap(position, map.width, map.height)) {
    return null;
  }

  const letter = mapRows(map)[position.y]?.[position.x];

  return (letter !== undefined && map.legend[letter]) || null;
};

const isLand = (TerrainType: typeof Terrain | null): boolean =>
  TerrainType !== null &&
  (TerrainType === Land ||
    Object.prototype.isPrototypeOf.call(Land.prototype, TerrainType.prototype));

const at = ({ x, y }: Position): string => `${x},${y}`;

/**
 * What is wrong with a map, one line for each problem, and none for a map that can be played: its id, its grid and
 *  size, each row's length, and a terrain for every letter.
 */
export const checkMap = (map: FixedMap): string[] => {
  const problems: string[] = [],
    rows = mapRows(map);

  if (typeof map.id !== 'string' || map.id === '') {
    problems.push('the map has no id');
  }

  try {
    createTopology(map.topologyId, map.width, map.height);
  } catch (error) {
    problems.push(`the map's grid: ${(error as Error).message}`);
  }

  if (rows.length !== map.height) {
    problems.push(
      `the map has ${rows.length} rows of terrain, and its height is ${map.height}`
    );
  }

  rows.forEach((row: string, y: number): void => {
    // By code point, as the legend's letters are.
    const letters = Array.from(row);

    if (letters.length !== map.width) {
      problems.push(
        `row ${y} of the map has ${letters.length} tiles, and its width is ${map.width}`
      );
    }
  });

  const unknown = new Set<string>();

  rows.forEach((row: string): void =>
    Array.from(row).forEach((letter: string): void => {
      if (typeof map.legend[letter] !== 'function') {
        unknown.add(letter);
      }
    })
  );

  if (unknown.size > 0) {
    problems.push(
      `the map's legend has no terrain for ${[...unknown]
        .sort()
        .map((letter: string): string => `'${letter}'`)
        .join(', ')}`
    );
  }

  return problems;
};

const checkPosition = (
  problems: string[],
  map: FixedMap,
  what: string,
  position: Position,
  land: boolean
): void => {
  if (!onMap(position, map.width, map.height)) {
    problems.push(`${what} is at ${at(position)}, which is off the map`);

    return;
  }

  // A letter with no terrain is the map's problem, told once there.
  const TerrainType = terrainAt(map, position);

  if (land && TerrainType !== null && !isLand(TerrainType)) {
    problems.push(
      `${what} is at ${at(position)}, which is ${nameOf(
        TerrainType
      )} and not land`
    );
  }
};

/** The city of `seat` that is its capital: the one marked, or the first listed. */
export const capitalOf = (seat: Seat) =>
  (seat.cities ?? []).find((city): boolean => city.capital === true) ??
  (seat.cities ?? [])[0];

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
export const checkScenario = (scenario: Scenario): string[] => {
  const problems: string[] = [],
    { map } = scenario,
    classes = new Map<string, unknown>(),
    // Every class the scenario names, so that two of one name are found whatever kind each is.
    note = (Class: unknown, what: string): void => {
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

  problems.push(...checkMap(map));

  Object.entries(map.legend).forEach(([letter, TerrainType]): void =>
    note(TerrainType, `the legend's terrain for '${letter}'`)
  );

  if (scenario.seats.length === 0) {
    problems.push('the scenario has no seats');
  }

  const cityNames: string[] = [],
    cityTiles = new Set<string>();

  scenario.seats.forEach((seat: Seat, index: number): void => {
    const who =
      typeof seat.civilization === 'function'
        ? nameOf(seat.civilization)
        : `seat ${index}`;

    note(seat.civilization, `the civilization of seat ${index}`);

    if (
      scenario.seats.findIndex(
        (other: Seat): boolean => other.civilization === seat.civilization
      ) !== index
    ) {
      problems.push(`${who} has more than one seat`);
    }

    if (seat.leaders.length === 0) {
      problems.push(`${who} has no leader`);
    }

    seat.leaders.forEach((LeaderType): void => {
      note(LeaderType, `a leader of ${who}`);

      let leads: unknown = null;

      try {
        leads = LeaderType.civilization();
      } catch {
        // Says so itself, below.
      }

      if (leads !== seat.civilization) {
        problems.push(
          `${nameOf(LeaderType)} is listed as a leader of ${who}, and isn't one`
        );
      }
    });

    checkPosition(problems, map, `the start of ${who}`, seat.start, true);

    const cities = seat.cities ?? [];

    if (cities.filter((city): boolean => city.capital === true).length > 1) {
      problems.push(`${who} has more than one capital`);
    }

    cities.forEach((city): void => {
      const what = `${who}'s city '${city.name}'`;

      if (typeof city.name !== 'string' || city.name.trim() === '') {
        problems.push(`a city of ${who} at ${at(city.at)} has no name`);
      } else if (
        cityNames.some((name: string): boolean => sameName(name, city.name))
      ) {
        problems.push(`more than one city is named '${city.name}'`);
      } else {
        cityNames.push(city.name);
      }

      checkPosition(problems, map, what, city.at, true);

      if (cityTiles.has(at(city.at))) {
        problems.push(`more than one city is at ${at(city.at)}`);
      }

      cityTiles.add(at(city.at));

      if (
        city.size !== undefined &&
        (!Number.isInteger(city.size) || city.size < 1)
      ) {
        problems.push(`${what} has a size of ${city.size}`);
      }

      (city.improvements ?? []).forEach((Improvement): void =>
        note(Improvement, `an improvement of ${what}`)
      );
    });

    (seat.units ?? []).forEach((unit): void => {
      const what = `a ${nameOf(unit.type)} of ${who}`;

      note(unit.type, `the type of a unit of ${who}`);
      checkPosition(problems, map, what, unit.at, false);

      if (
        unit.count !== undefined &&
        (!Number.isInteger(unit.count) || unit.count < 1)
      ) {
        problems.push(`${what} has a count of ${unit.count}`);
      }
    });

    (seat.advances ?? []).forEach((AdvanceType): void =>
      note(AdvanceType, `an advance of ${who}`)
    );

    if (
      seat.gold !== undefined &&
      (!Number.isFinite(seat.gold) || seat.gold < 0)
    ) {
      problems.push(`${who} has ${seat.gold} gold`);
    }

    if (seat.government !== undefined) {
      note(seat.government, `the government of ${who}`);
    }
  });

  const pairs = new Set<string>();

  (scenario.relations ?? []).forEach(({ between: [one, other] }): void => {
    const names = [one, other].map(nameOf),
      what = `the relation between ${names[0]} and ${names[1]}`;

    [one, other].forEach((CivilizationType): void => {
      if (
        !scenario.seats.some(
          (seat: Seat): boolean => seat.civilization === CivilizationType
        )
      ) {
        problems.push(
          `${what} names ${nameOf(CivilizationType)}, which has no seat`
        );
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
      problems.push(
        `the calendar's last year, ${lastYear}, is before its first, ${firstYear}`
      );
    }
  }

  return problems;
};

/** Throws a `ScenarioError` that lists everything `checkScenario` finds, if it finds anything. */
export const assertScenario = (scenario: Scenario): void => {
  const problems = checkScenario(scenario);

  if (problems.length > 0) {
    throw new ScenarioError(scenario.id, problems);
  }
};

export default checkScenario;
