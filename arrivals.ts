import { Arrival, OpeningUnit, Scenario, seatOf } from './Scenario';
import Criterion from '@civ-clone/core-rule/Criterion';
import { DataObject } from '@civ-clone/core-data-object/DataObject';
import Effect from '@civ-clone/core-rule/Effect';
import { EntityRegistry } from '@civ-clone/core-registry/EntityRegistry';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import Unit from '@civ-clone/core-unit/Unit';
import World from '@civ-clone/core-world/World';
import { defineExtension } from '@civ-clone/core-game/Extension';

/** The engine event for units that have arrived: `(player, id, units)`, with the arrival's `id`. */
export const ARRIVED_EVENT = 'scenario:arrived';

/** That an arrival has come: saved with the game, so that it never comes twice. */
export class ArrivalCome extends DataObject {
  private _arrival: string;

  constructor(arrival: string) {
    super();

    this._arrival = arrival;
    this.addKey('arrival');
  }

  /** The arrival's id. */
  arrival(): string {
    return this._arrival;
  }
}

export class ArrivalComeRegistry extends EntityRegistry<ArrivalCome> {
  constructor() {
    super(ArrivalCome);
  }

  has(arrival: string): boolean {
    return this.entries().some(
      (come: ArrivalCome): boolean => come.arrival() === arrival
    );
  }
}

/** The arrivals that have come, one game's own. */
export const arrivalsCome = defineExtension('core-scenario:arrivals-come', {
  create: () => new ArrivalComeRegistry(),
  disposition: 'state',
});

/** The id of the rule for one of the scenario's arrivals. */
export const arrivalRuleId = (id: string, arrival: Arrival): string =>
  `${id}:player/turn-start/arrival/${arrival.id}`;

// A game doesn't hold its world, and everything on the map does: `null` when there is nothing on it at all.
const worldOf = (game: Game): World | null =>
  (game.units.entries()[0] ?? game.cities.entries()[0])?.tile().map() ?? null;

/**
 * Where units bound for `tile` can stand: there, or on the nearest tile with nobody else's unit or city on it that is
 *  land or water, as `over` says, or has one of the player's own cities. `null` when the map has none.
 */
export const landingFor = (
  game: Game,
  player: Player,
  tile: Tile,
  over: 'land' | 'water' = tile.isLand() ? 'land' : 'water'
): Tile | null => {
  const seen = new Set<Tile>([tile]),
    queue: Tile[] = [tile],
    free = (candidate: Tile): boolean => {
      const city = game.cities.getByTile(candidate);

      return (
        (city === null
          ? candidate.isLand() === (over === 'land')
          : city.player() === player) &&
        game.units
          .getByTile(candidate)
          .every((unit: Unit): boolean => unit.player() === player)
      );
    };

  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    if (free(next)) {
      return next;
    }

    next.getNeighbours().forEach((neighbour: Tile): void => {
      if (!seen.has(neighbour)) {
        seen.add(neighbour);
        queue.push(neighbour);
      }
    });
  }

  return null;
};

/**
 * A rule for each of the scenario's arrivals: as its seat's turn starts in the turn it names, its units are put on the
 *  map (`landingFor`), and `ARRIVED_EVENT` is emitted. It comes once, whatever a host does: that it has is
 *  saved (`arrivalsCome`). A seat whose player is out of the game gets nothing,
 *  and nor does anyone in a game with no unit or city left in it.
 *
 * `scenarioRules` makes these with the rest.
 */
export const arrivalRules = (scenario: Scenario, game: Game): TurnStart[] => {
  const arrivals = scenario.arrivals ?? [];

  // For a save to name it: a scenario with no arrivals adds nothing to one.
  if (arrivals.length > 0 && game.classes.get('ArrivalCome') === null) {
    game.classes.register(ArrivalCome);
  }

  return arrivals.map(
    (arrival: Arrival): TurnStart =>
      new TurnStart(
        arrivalRuleId(scenario.id, arrival),
        new Criterion(
          (player: Player): boolean =>
            game.turn.value() === arrival.turn &&
            game.players.includes(player) &&
            !game.extension(arrivalsCome).has(arrival.id) &&
            seatOf(scenario, player)?.civilization === arrival.civilization
        ),
        new Effect((player: Player): void => {
          const world = worldOf(game),
            arrived: Unit[] = [];

          if (world === null) {
            return;
          }

          game.extension(arrivalsCome).register(new ArrivalCome(arrival.id));

          arrival.units.forEach(
            ({ type: UnitType, at, count = 1 }: OpeningUnit): void => {
              const tile = landingFor(
                game,
                player,
                world.get(at.x, at.y),
                arrival.over
              );

              for (let made = 0; tile !== null && made < count; made++) {
                arrived.push(new UnitType(null, player, tile, game.rules));
              }
            }
          );

          if (arrived.length > 0) {
            game.engine.emit(ARRIVED_EVENT, player, arrival.id, arrived);
          }
        })
      )
  );
};

export default arrivalRules;
