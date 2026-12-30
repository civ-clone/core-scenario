import { Arrival, Scenario } from './Scenario';
import { DataObject } from '@civ-clone/core-data-object/DataObject';
import { EntityRegistry } from '@civ-clone/core-registry/EntityRegistry';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
/** The engine event for units that have arrived: `(player, id, units)`, with the arrival's `id`. */
export declare const ARRIVED_EVENT = 'scenario:arrived';
/** That an arrival has come: saved with the game, so that it never comes twice. */
export declare class ArrivalCome extends DataObject {
  private _arrival;
  constructor(arrival: string);
  /** The arrival's id. */
  arrival(): string;
}
export declare class ArrivalComeRegistry extends EntityRegistry<ArrivalCome> {
  constructor();
  has(arrival: string): boolean;
}
/** The arrivals that have come, one game's own. */
export declare const arrivalsCome: import('@civ-clone/core-game/Extension').Extension<ArrivalComeRegistry>;
/** The id of the rule for one of the scenario's arrivals. */
export declare const arrivalRuleId: (id: string, arrival: Arrival) => string;
/**
 * Where units bound for `tile` can stand: there, or on the nearest tile with nobody else's unit or city on it that is
 *  land or water, as `over` says, or has one of the player's own cities. `null` when the map has none.
 */
export declare const landingFor: (
  game: Game,
  player: Player,
  tile: Tile,
  over?: 'land' | 'water'
) => Tile | null;
/**
 * A rule for each of the scenario's arrivals: as its seat's turn starts in the turn it names, its units are put on the
 *  map (`landingFor`), and `ARRIVED_EVENT` is emitted. It comes once, whatever a host does: that it has is
 *  saved (`arrivalsCome`). A seat whose player is out of the game gets nothing,
 *  and nor does anyone in a game with no unit or city left in it.
 *
 * `scenarioRules` makes these with the rest.
 */
export declare const arrivalRules: (
  scenario: Scenario,
  game: Game
) => TurnStart[];
export default arrivalRules;
