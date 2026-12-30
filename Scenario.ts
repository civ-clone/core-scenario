import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import Advance from '@civ-clone/core-science/Advance';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Civilization from '@civ-clone/core-civilization/Civilization';
import Government from '@civ-clone/core-government/Government';
import Leader from '@civ-clone/core-civilization/Leader';
import Player from '@civ-clone/core-player/Player';
import Terrain from '@civ-clone/core-terrain/Terrain';
import { TopologyId } from '@civ-clone/core-world/topologies';
import Unit from '@civ-clone/core-unit/Unit';

/** A tile of the map: `x` from the west edge and `y` from the north, both from 0. */
export interface Position {
  x: number;
  y: number;
}

/**
 * A map that is always the same: one letter per tile, one line per row, rows north to south and tiles west to east,
 *  with a legend that says which terrain each letter is. Blank lines and the white space around a row are ignored, so
 *  it can be written as an indented template literal.
 *
 * A layered map for the hexagonal grid (`@civ-clone/core-terrain-layers`' `LayeredMap`) isn't taken yet: it would be a
 *  second kind of map beside this one, told apart by having `layers` in place of `terrain` and `legend`.
 */
export interface FixedMap {
  /** What `World#generatorId()` records, and a save keeps: never change it once a save exists. */
  id: string;
  topologyId: TopologyId;
  width: number;
  height: number;
  terrain: string;
  legend: { [letter: string]: typeof Terrain };
  /**
   * Whether the world goes round: `x` east to west, and `y` north to south. Either that is `false` gives the map edges
   *  there, with nothing beyond them. Each is `true` if not given, so a map with no `wrap` goes round both ways.
   */
  wrap?: { x?: boolean; y?: boolean };
}

/** A city that stands as the game opens. */
export interface OpeningCity {
  name: string;
  at: Position;
  /**
   * The seat's capital, which is founded before its other cities: a rule set that gives a player's first city its
   *  palace gives it to this one. One city a seat at most; with none marked, the first listed is the capital.
   */
  capital?: boolean;
  /** How many citizens it has: 1 if not given. */
  size?: number;
  /** What already stands in it, besides anything the rule set gives a new city itself. */
  improvements?: (typeof CityImprovement)[];
}

/** Units that stand on a tile as the game opens, supported by no city. */
export interface OpeningUnit {
  type: typeof Unit;
  at: Position;
  /** How many of them: 1 if not given. */
  count?: number;
}

/** One participant: who it is, where it starts and what it starts with. */
export interface Seat {
  civilization: typeof Civilization;
  /** Its leaders, the first being the one it has unless another is chosen. */
  leaders: (typeof Leader)[];
  /** Whether a person may play it. The rest are always the computer's. */
  choosable: boolean;
  /** Where the rule set puts the units it gives every player. */
  start: Position;
  cities?: OpeningCity[];
  units?: OpeningUnit[];
  /** Advances known from the start, counted as starting advances and not as discoveries. */
  advances?: (typeof Advance)[];
  /** What is in its treasury as the game opens. Left as the rule set has it if not given. */
  gold?: number;
  /** Left as the rule set has it if not given. */
  government?: typeof Government;
}

export type Treaty = 'war' | 'peace' | 'ceasefire' | 'alliance';

/**
 * Two seats that have met as the game opens, and the treaty between them, if any. What having met with no treaty means
 *  is the rule set's: in Civilization it is war. Seats in no relation haven't met.
 */
export interface Relation {
  between: [typeof Civilization, typeof Civilization];
  treaty?: Treaty;
}

export interface Calendar {
  /** The year of the first turn. A year before 1 AD is negative. */
  firstYear: number;
  yearsPerTurn: number;
  /** The game ends with the turn in this year, or the first after it. It runs on if not given. */
  lastYear?: number;
  /**
   * Why a game that reaches `lastYear` ends (`GameResult#reason`), for a scenario that names its own ending:
   *  lower-case words joined by hyphens, as `han-restored`. `scenario-ended` (`LAST_YEAR_REASON`) if not given.
   */
  lastYearReason?: string;
}

/** Units that come once the game is under way: a reserve, a rearguard, a fleet from home. */
export interface Arrival {
  /** Unique in the scenario: lower-case words and digits joined by hyphens. */
  id: string;
  /** Whose they are: the civilization of a seat. */
  civilization: typeof Civilization;
  /** They come as the seat's turn starts in this turn, 2 or later: what is there on turn 1 is the opening's. */
  turn: number;
  /** Each by its tile, or the nearest it can stand on when someone else is there. */
  units: OpeningUnit[];
  /**
   * What the units can stand on besides one of their player's cities: what their own tile is, if not given. Say
   *  `water` for ships bound for a port, whose tile is land and may be someone else's by then.
   */
  over?: 'land' | 'water';
}

/** What has been built on one tile as the game opens: roads, irrigation, mines, whatever the rule set has. */
export interface OpeningTileImprovements {
  position: Position;
  improvements: (typeof TileImprovement)[];
}

/**
 * A scenario, as data: the map, who takes part, the position the game opens in and its calendar. Classes stand for the
 *  kinds of thing (a terrain, a unit, an advance), so a scenario's data package imports them from the rule set it is
 *  played on, or declares its own.
 */
export interface Scenario {
  /** Begins the id of every rule made for the scenario (`<id>:world-generator/pick`), so use the plugin's own id. */
  id: string;
  map: FixedMap;
  seats: Seat[];
  relations?: Relation[];
  /** The rule set's own calendar if not given. */
  calendar?: Calendar;
  /** Roads and the like that are there as the game opens, on any tile of the map, a city's or nobody's. */
  tileImprovements?: OpeningTileImprovements[];
  arrivals?: Arrival[];
}

/**
 * The seat `player` has in `scenario`, by its civilization, or `undefined` for a player that isn't one of the
 *  scenario's (a civil war's rebels, the barbarians) or hasn't a civilization yet.
 */
export const seatOf = (
  scenario: Scenario,
  player: Player
): Seat | undefined => {
  let civilization: Civilization;

  try {
    // Throws while the player hasn't chosen one.
    civilization = player.civilization();
  } catch {
    return undefined;
  }

  // A list with a gap in it has `undefined` where a seat would be: `checkScenario` says so, and this finds none there.
  return (Array.isArray(scenario?.seats) ? scenario.seats : []).find(
    (seat: Seat | undefined): boolean =>
      civilization.sourceClass() === seat?.civilization
  );
};

export default Scenario;
