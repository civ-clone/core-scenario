import {
  OpeningCity,
  OpeningTileImprovements,
  OpeningUnit,
  Position,
  Relation,
  Scenario,
  Seat,
  Treaty,
  seatOf,
} from './Scenario';
import {
  REFUSED_REASON,
  ScenarioError,
  capitalOf,
  checkScenario,
  nameOf,
  sameName,
  wrapOf,
} from './checks';
import CityName from '@civ-clone/core-civilization/CityName';
import City from '@civ-clone/core-city/City';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Civilization from '@civ-clone/core-civilization/Civilization';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import Unit from '@civ-clone/core-unit/Unit';
import World from '@civ-clone/core-world/World';
import endGame from '@civ-clone/core-turn-based-game/lib/endGame';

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

const at = ({ x, y }: Position): string => `${x},${y}`;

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
export const checkOpening = (
  scenario: Scenario,
  game: Game,
  world: World,
  players: Player[],
  glue: ScenarioGlue = {}
): string[] => {
  const problems = checkScenario(scenario);

  if (problems.length > 0) {
    return problems;
  }

  const { map } = scenario,
    wrap = wrapOf(map),
    sized =
      world.generatorId() === map.id &&
      world.width() === map.width &&
      world.height() === map.height,
    // A world that goes round where the map has an edge, or the other way about, is another world.
    fits = sized && world.wrapsX() === wrap.x && world.wrapsY() === wrap.y;

  if (!sized) {
    problems.push(
      `the world is ${world.width()}x${world.height()} from '${world.generatorId()}', not the scenario's map, ${
        map.width
      }x${map.height} from '${map.id}'`
    );
  }

  (
    [
      [world.wrapsX(), wrap.x, 'east to west', 'a west and an east edge'],
      [world.wrapsY(), wrap.y, 'north to south', 'a north and a south edge'],
    ] as [boolean, boolean, string, string][]
  ).forEach(([worldWraps, mapWraps, round, edges]): void => {
    if (worldWraps === mapWraps) {
      return;
    }

    problems.push(
      worldWraps
        ? `the world goes round ${round}, and the scenario's map has ${edges}`
        : `the world has ${edges}, and the scenario's map goes round ${round}`
    );
  });

  const land = (what: string, position: Position): void => {
    // Off the map is told by `checkScenario`, and a world that isn't the map's has other tiles.
    if (!fits) {
      return;
    }

    if (!world.get(position.x, position.y).isLand()) {
      problems.push(
        `${what} is at ${at(position)}, which is not land in the world`
      );
    }
  };

  scenario.seats.forEach((seat: Seat): void => {
    const who = nameOf(seat.civilization),
      seated = players.filter(
        (player: Player): boolean => seatOf(scenario, player) === seat
      );

    if (seated.length !== 1) {
      problems.push(
        seated.length === 0
          ? `${who} has a seat, and no player has that civilization`
          : `${who} has one seat, and ${seated.length} players have that civilization`
      );
    }

    land(`the start of ${who}`, seat.start);

    (seat.cities ?? []).forEach((city: OpeningCity): void => {
      const what = `${who}'s city '${city.name}'`;

      land(what, city.at);

      if (
        fits &&
        game.cities.getByTile(world.get(city.at.x, city.at.y)) !== null
      ) {
        problems.push(`${what} is at ${at(city.at)}, where a city stands`);
      }

      if (
        game.cities
          .entries()
          .some(
            (existing: City): boolean =>
              !existing.destroyed() && sameName(existing.name(), city.name)
          )
      ) {
        problems.push(`${what} has the name of a city that stands`);
      }
    });

    const [player] = seated;

    if (seated.length !== 1) {
      return;
    }

    if ((seat.advances ?? []).length > 0) {
      try {
        game.playerResearch.getByPlayer(player);
      } catch {
        problems.push(
          `${who} is given advances, and its player has no research to add them to`
        );
      }
    }

    if (seat.government !== undefined) {
      try {
        game.playerGovernments.getByPlayer(player);
      } catch {
        problems.push(
          `${who} is given a government, and its player has none to set`
        );
      }
    }
  });

  const unknown = new Set<typeof TileImprovement>();

  (scenario.tileImprovements ?? []).forEach(
    ({ improvements }: OpeningTileImprovements): void =>
      improvements.forEach((Improvement: typeof TileImprovement): void => {
        if (!game.availableTileImprovements.includes(Improvement)) {
          unknown.add(Improvement);
        }
      })
  );

  unknown.forEach((Improvement: typeof TileImprovement): void => {
    problems.push(
      `${nameOf(
        Improvement
      )} is a tile improvement the rule set doesn't offer: it is not in the game's available tile improvements`
    );
  });

  const relations = scenario.relations ?? [];

  if (relations.length > 0 && glue.makeContact === undefined) {
    problems.push('seats have met, and the glue has no `makeContact`');
  }

  if (
    relations.some(({ treaty }: Relation): boolean => treaty !== undefined) &&
    glue.makeTreaty === undefined
  ) {
    problems.push('seats have treaties, and the glue has no `makeTreaty`');
  }

  if (
    scenario.seats.some((seat: Seat): boolean => seat.gold !== undefined) &&
    glue.setGold === undefined
  ) {
    problems.push('seats are given gold, and the glue has no `setGold`');
  }

  return problems;
};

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
export const placeOpening = (
  scenario: Scenario,
  game: Game,
  world: World,
  players: Player[],
  glue: ScenarioGlue = {}
): Opening => {
  const problems = checkOpening(scenario, game, world, players, glue);

  if (problems.length > 0) {
    throw new ScenarioError(scenario.id, problems);
  }

  const opening: Opening = { cities: [], units: [], tileImprovements: [] },
    playerOf = (CivilizationType: typeof Civilization): Player =>
      players.find(
        (player: Player): boolean =>
          seatOf(scenario, player)?.civilization === CivilizationType
      ) as Player,
    // A player's view of the world takes `tiles` in. A rule set may place a citizen only on land the city's player
    //  has seen (Civilization does, and there only a unit reveals land), and a city of an opening is founded where
    //  none of its player's units has ever stood. A rule set that keeps no such view has none to add to.
    see = (player: Player, tiles: Tile[]): void => {
      const [playerWorld] = game.playerWorlds.getBy('player', player);

      // As a unit's sight reveals a tile (base-player's `revealTile`): what it yields to this player is worked out
      //  afresh, and not kept from before they could see it.
      tiles.forEach((tile: Tile): void => tile.clearYieldCache(player));

      playerWorld?.register(...tiles);
    },
    found = (player: Player, { name, at: position }: OpeningCity): City => {
      const tile = world.get(position.x, position.y);

      // What whoever founded it would have seen from there, so its first citizen has land to work.
      see(player, [tile, ...tile.getNeighbours()]);

      // One way or the other, never both: a glue's founding that returns nothing has still founded a city.
      const city =
        glue.foundCity !== undefined
          ? glue.foundCity(player, tile, name) ?? game.cities.getByTile(tile)
          : new City(player, tile, name, game.rules, game.workedTiles);

      // The rule set's `Created` rules put a city into the game: without them there is a city nothing knows of.
      if (city === null || game.cities.getByTile(tile) !== city) {
        throw new ScenarioError(
          scenario.id,
          [
            `'${name}' was founded at ${at(
              position
            )}, and the game has no such city there`,
          ],
          true
        );
      }

      if (city.name() !== name) {
        city.setName(name);
      }

      // All the land that is the city's, before it grows: each new citizen is put to work on it.
      see(player, city.tiles()?.entries() ?? []);

      // Out of every civilization's pool of names, so no city founded later is given it too.
      game.cityNames.claim(name);

      return city;
    };

  // Before any city, so that the land a city's player is shown is shown as it is, roads and all.
  (scenario.tileImprovements ?? []).forEach(
    ({ position, improvements }: OpeningTileImprovements): void => {
      const tile = world.get(position.x, position.y);

      improvements.forEach((Improvement: typeof TileImprovement): void => {
        // By its own class, as a city's improvements are: what is already there isn't built twice.
        if (
          game.tileImprovements
            .getByTile(tile)
            .some(
              (existing: TileImprovement): boolean =>
                existing.constructor === Improvement
            )
        ) {
          return;
        }

        // As a rule set gives a new city's tile its road: built on the game's rules, and kept in the game's registry,
        //  which is what a save holds.
        const improvement = new Improvement(tile, game.rules);

        game.tileImprovements.register(improvement);
        opening.tileImprovements.push(improvement);

        // What the tile yields has changed for everyone, whether or not the rule set's own `Built` rule says so.
        tile.clearYieldCache(null);
        players.forEach((player: Player): void => tile.clearYieldCache(player));
      });
    }
  );

  scenario.seats.forEach((seat: Seat): void => {
    const player = playerOf(seat.civilization),
      capital = capitalOf(seat);

    // First, so that what follows happens under them: a rule set may look at either as a city or a unit is made.
    if (seat.government !== undefined) {
      game.playerGovernments.getByPlayer(player).set(new seat.government());
    }

    if ((seat.advances ?? []).length > 0) {
      const research = game.playerResearch.getByPlayer(player);

      (seat.advances ?? []).forEach((AdvanceType): void =>
        research.addAdvance(AdvanceType, { starting: true })
      );
    }

    [
      ...(seat.cities ?? []).filter(
        (city: OpeningCity): boolean => city === capital
      ),
      ...(seat.cities ?? []).filter(
        (city: OpeningCity): boolean => city !== capital
      ),
    ].forEach((description: OpeningCity): void => {
      const city = found(player, description);

      opening.cities.push(city);

      // The names the civilization keeps for a capital go with it. A city-founding unit asks for a capital's name
      //  every time (base-unit-action-found-city), so one left in the pool would name the next city anyone founds.
      if (description === capital) {
        game.cityNames
          .filter(
            (cityName: CityName): boolean =>
              cityName.civilization() === seat.civilization &&
              cityName.capital()
          )
          .forEach((cityName: CityName): void =>
            game.cityNames.claim(cityName.name())
          );
      }

      (description.improvements ?? []).forEach(
        (Improvement: typeof CityImprovement): void => {
          // What the rule set gave the city itself, as a first city's palace, isn't given twice. By its own class: one
          //  that extends it is another improvement.
          if (
            game.cityImprovements
              .getByCity(city)
              .some(
                (improvement: CityImprovement): boolean =>
                  improvement.constructor === Improvement
              )
          ) {
            return;
          }

          // As a city that completes one makes it: the rule set's `Created` rules put it in the game.
          new Improvement(city, game.rules);
        }
      );

      const size = description.size ?? 1;

      if (size > 1) {
        const growth = game.cityGrowth.getByCity(city);

        // A set number of times, and not until it is the size: a rule set that won't let a city grow so far would
        //  otherwise never be done.
        for (let grown = growth.size(); grown < size; grown++) {
          growth.grow();
        }

        if (growth.size() !== size) {
          throw new ScenarioError(
            scenario.id,
            [
              `'${
                description.name
              }' was to have a size of ${size}, and the rule set left it at ${growth.size()}`,
            ],
            true
          );
        }
      }
    });

    (seat.units ?? []).forEach(
      ({ type: UnitType, at: position, count = 1 }: OpeningUnit): void => {
        const tile = world.get(position.x, position.y);

        for (let made = 0; made < count; made++) {
          opening.units.push(new UnitType(null, player, tile, game.rules));
        }
      }
    );

    if (seat.gold !== undefined) {
      glue.setGold!(player, seat.gold);
    }
  });

  (scenario.relations ?? []).forEach(
    ({ between: [one, other], treaty }: Relation): void => {
      const player = playerOf(one),
        otherPlayer = playerOf(other);

      glue.makeContact!(player, otherPlayer);

      if (treaty !== undefined) {
        glue.makeTreaty!(treaty, player, otherPlayer);
      }
    }
  );

  // A rule set may take one improvement away as another is built, or as a city is founded on it (in Civilization a
  //  mine and irrigation replace each other, and a city's tile keeps neither a mine nor a fortress): only what is
  //  still on the map was placed.
  opening.tileImprovements = opening.tileImprovements.filter(
    (improvement: TileImprovement): boolean =>
      game.tileImprovements.includes(improvement)
  );

  return opening;
};

export { REFUSED_REASON };

/**
 * Ends `game` with no winner, for `REFUSED_REASON`: for the glue's catch, whatever `placeOpening` threw, and whether
 *  or not anything was placed.
 *
 * A glue that switches off the units a rule set gives every player has, by then, a game in which nobody has anything,
 *  and a rule set may start its turns all the same. Ended, the game says why it can't be played, through the rule
 *  set's own `GameOver` rules. A game that has already ended is left as it is. Returns whether this ended it.
 */
export const endRefused = (game: Game): boolean =>
  endGame(REFUSED_REASON, null, game.gameResult, game.rules, game.turn) !==
  null;

export default placeOpening;
