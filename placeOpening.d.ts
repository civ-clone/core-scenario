import { Scenario, Treaty } from './Scenario';
import { REFUSED_REASON } from './checks';
import City from '@civ-clone/core-city/City';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import Unit from '@civ-clone/core-unit/Unit';
import World from '@civ-clone/core-world/World';
/**
 * What a rule set's glue supplies for an opening: the parts that no `core-` package can do, because the functions
 *  live in the rule sets' own packages. Each is needed only by a scenario whose description uses it, and `placeOpening`
 *  says so, before changing anything, if one that is needed is missing.
 */
export interface ScenarioGlue {
  /** The two meet. Needed for any relation. */
  makeContact?(player: Player, other: Player): void;
  /** The two, who have met, go to war, or make peace, a ceasefire or an alliance. Needed for a relation with a treaty. */
  makeTreaty?(treaty: Treaty, player: Player, other: Player): void;
  /** The player's treasury holds `gold`, whatever it held. Needed for a seat with `gold`. */
  setGold?(player: Player, gold: number): void;
  /**
   * Founds a city of `player` named `name` on `tile` and returns it, for a rule set where making a `City` isn't all
   *  there is to founding one. Without it, the city is made as a city-founding unit's action makes one: `new City`, on
   *  the game's rules and worked tiles, with the rule set's `Created` rules doing the rest.
   */
  foundCity?(player: Player, tile: Tile, name: string): City;
}
/**
 * What `placeOpening` put on the map, in the order it did. Of the tile improvements, those still there once it was
 *  done: a rule set may remove one as another is built on its tile, or as a city is founded there.
 */
export interface Opening {
  cities: City[];
  units: Unit[];
  tileImprovements: TileImprovement[];
}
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
export declare const checkOpening: (
  scenario: Scenario,
  game: Game,
  world: World,
  players: Player[],
  glue?: ScenarioGlue
) => string[];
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
export declare const placeOpening: (
  scenario: Scenario,
  game: Game,
  world: World,
  players: Player[],
  glue?: ScenarioGlue
) => Opening;
export { REFUSED_REASON };
/**
 * Ends `game` with no winner, for `REFUSED_REASON`: for the glue's catch, whatever `placeOpening` threw, and whether
 *  or not anything was placed.
 *
 * A glue that switches off the units a rule set gives every player has, by then, a game in which nobody has anything,
 *  and a rule set may start its turns all the same. Ended, the game says why it can't be played, through the rule
 *  set's own `GameOver` rules. A game that has already ended is left as it is. Returns whether this ended it.
 */
export declare const endRefused: (game: Game) => boolean;
export default placeOpening;
