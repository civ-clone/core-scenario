import { Arrival, Scenario } from './Scenario';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
/** The engine event for units that have arrived: `(player, id, units)`, with the arrival's `id`. */
export declare const ARRIVED_EVENT = 'scenario:arrived';
/** The id of the rule for the scenario's `index`th arrival. */
export declare const arrivalRuleId: (id: string, arrival: Arrival) => string;
/**
 * Where units bound for `tile` can stand: there, or on the nearest tile of the same kind (land or water) with nobody
 *  else's unit or city on it. `null` when the map has none.
 */
export declare const landingFor: (
  game: Game,
  player: Player,
  tile: Tile
) => Tile | null;
/**
 * A rule for each of the scenario's arrivals: as its seat's turn starts in the turn it names, its units are put on the
 *  map (`landingFor`), and `ARRIVED_EVENT` is emitted. It comes once, as a turn starts once, and a save is made
 *  between turns' starts. A seat whose player is out of the game gets nothing,
 *  and nor does anyone in a game with no unit or city left in it.
 *
 * `scenarioRules` makes these with the rest.
 */
export declare const arrivalRules: (
  scenario: Scenario,
  game: Game
) => TurnStart[];
export default arrivalRules;
