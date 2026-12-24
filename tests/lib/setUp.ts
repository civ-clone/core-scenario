import { Land, Water } from '@civ-clone/core-terrain/Types';
import { Scenario, Treaty } from '../../Scenario';
import Advance from '@civ-clone/core-science/Advance';
import City from '@civ-clone/core-city/City';
import CityCreated from '@civ-clone/core-city/Rules/Created';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Civilization from '@civ-clone/core-civilization/Civilization';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import Generator from '@civ-clone/core-world-generator/Generator';
import Government from '@civ-clone/core-government/Government';
import ImprovementCreated from '@civ-clone/core-city-improvement/Rules/Created';
import Leader from '@civ-clone/core-civilization/Leader';
import PickGenerator from '@civ-clone/core-world-generator/Rules/PickGenerator';
import Player from '@civ-clone/core-player/Player';
import PlayerGovernment from '@civ-clone/core-government/PlayerGovernment';
import PlayerResearch from '@civ-clone/core-science/PlayerResearch';
import { ScenarioGlue } from '../../placeOpening';
import Unit from '@civ-clone/core-unit/Unit';
import UnitCreated from '@civ-clone/core-unit/Rules/Created';
import World from '@civ-clone/core-world/World';
import scenarioRules from '../../scenarioRules';

export class Meadow extends Land {}
export class Ridge extends Land {}
export class Deep extends Water {}

export class Wei extends Civilization {}
export class Shu extends Civilization {}
export class Wu extends Civilization {}
// Takes part in no scenario here.
export class Yan extends Civilization {}

const leader = (Of: typeof Civilization): typeof Leader =>
  class extends Leader {
    static civilization(): typeof Civilization {
      return Of;
    }
  };

export class CaoCao extends leader(Wei) {}
export class CaoPi extends leader(Wei) {}
export class LiuBei extends leader(Shu) {}
export class SunQuan extends leader(Wu) {}

export class Spearman extends Unit {}
export class Junk extends Unit {}

export class Palace extends CityImprovement {}
export class Granary extends CityImprovement {}
export class Walls extends CityImprovement {}

export class Bronze extends Advance {}
export class Paper extends Advance {}

export class Warlords extends Government {}

// Wider than it is tall, so that a width taken for a height is noticed. The sea is all round it.
export const TERRAIN = `
  ........
  .MMMR.M.
  .MRMM.M.
  .MMMM.M.
  .MMMM...
  ........
`;

/** A whole scenario: change a copy of it to make a bad one. */
export const scenario = (): Scenario => ({
  id: 'test-scenario',
  map: {
    id: 'test-scenario-map',
    topologyId: 'hex-odd-r',
    width: 8,
    height: 6,
    terrain: TERRAIN,
    legend: { '.': Deep, M: Meadow, R: Ridge },
  },
  seats: [
    {
      civilization: Wei,
      leaders: [CaoCao, CaoPi],
      choosable: true,
      start: { x: 1, y: 1 },
      cities: [
        // The capital is not the first listed.
        {
          name: 'Xuchang',
          at: { x: 3, y: 3 },
          size: 2,
          improvements: [Granary],
        },
        {
          name: 'Luoyang',
          at: { x: 1, y: 1 },
          capital: true,
          size: 3,
          improvements: [Palace, Walls],
        },
      ],
      units: [
        { type: Spearman, at: { x: 1, y: 1 }, count: 2 },
        { type: Junk, at: { x: 0, y: 1 } },
      ],
      advances: [Bronze, Paper],
      gold: 250,
      government: Warlords,
    },
    {
      civilization: Shu,
      leaders: [LiuBei],
      choosable: true,
      start: { x: 1, y: 4 },
      cities: [{ name: 'Chengdu', at: { x: 1, y: 4 } }],
      units: [{ type: Spearman, at: { x: 2, y: 4 } }],
      advances: [Bronze],
      gold: 100,
    },
    {
      civilization: Wu,
      leaders: [SunQuan],
      choosable: false,
      start: { x: 6, y: 2 },
    },
  ],
  relations: [
    { between: [Wei, Shu], treaty: 'war' },
    { between: [Shu, Wu], treaty: 'alliance' },
    { between: [Wei, Wu] },
  ],
  calendar: { firstYear: 194, yearsPerTurn: 2, lastYear: 200 },
});

/** A player seated as `CivilizationType`, with what a rule set gives every player to keep its research and government. */
export const seat = (
  game: Game,
  CivilizationType: typeof Civilization | null
): Player => {
  const player = new Player(game.rules);

  if (CivilizationType !== null) {
    player.setCivilization(
      new CivilizationType(game.attributes, game.cityNames)
    );
  }

  game.players.register(player);
  game.playerResearch.register(
    new PlayerResearch(player, game.advances, game.rules)
  );
  game.playerGovernments.register(
    new PlayerGovernment(player, game.availableGovernments, game.rules)
  );

  return player;
};

/** The world, built as base-world-start's `startWorld` builds one: the first `PickGenerator` answer, made with the size and grid the setup asked for. */
export const buildWorld = (
  game: Game,
  asked: { height: number; width: number; topologyId: string } = {
    height: 40,
    width: 60,
    topologyId: 'square',
  }
): Promise<World> => {
  const [Picked] = game.rules.process(PickGenerator),
    generator = new Picked(asked.height, asked.width, {
      landCoverage: 0.3,
      topologyId: asked.topologyId,
    });

  generator.topology().validate(generator.width(), generator.height());

  return new World(generator, game.rules, game.landMasses).build();
};

/** A world from another generator, of the scenario map's size. */
export class Elsewhere extends Generator {
  async generate() {
    return Array.from(
      { length: this.height() * this.width() },
      () => new Meadow()
    );
  }
}

export type Call =
  | ['makeContact', Player, Player]
  | ['makeTreaty', Treaty, Player, Player]
  | ['setGold', Player, number];

/** Stand-ins for a rule set's glue, which say what was asked of them. */
export const glueStub = (): {
  calls: Call[];
  glue: Required<Omit<ScenarioGlue, 'foundCity'>>;
} => {
  const calls: Call[] = [];

  return {
    calls,
    glue: {
      makeContact: (player, other) => {
        calls.push(['makeContact', player, other]);
      },
      makeTreaty: (treaty, player, other) => {
        calls.push(['makeTreaty', treaty, player, other]);
      },
      setGold: (player, gold) => {
        calls.push(['setGold', player, gold]);
      },
    },
  };
};

/**
 * A game with `described`'s rules in it, its world built, and a player for each of its seats, with the least a rule
 *  set does for anything made: a unit, a city (with its growth) and an improvement are put in the game's registries,
 *  and a player's first city is given a Palace, as Civilization's is. `founded` is every city in the order it was made.
 */
export const setUp = async (described: Scenario = scenario()) => {
  const game = new Game(),
    founded: City[] = [];

  game.rules.register(
    new UnitCreated(
      new Effect((unit: Unit): void => game.units.register(unit))
    ),
    new CityCreated(
      new Effect((city: City): void => {
        founded.push(city);
        game.cityGrowth.register(new CityGrowth(city, game.rules));
      })
    ),
    new CityCreated(
      new Criterion(
        (city: City): boolean =>
          game.cities.getByPlayer(city.player()).length === 0
      ),
      new Effect((city: City): void => {
        new Palace(city, game.rules);
      })
    ),
    new CityCreated(
      new Effect((city: City): void => game.cities.register(city))
    ),
    new ImprovementCreated(
      new Effect((improvement: CityImprovement): void =>
        game.cityImprovements.register(improvement)
      )
    ),
    ...scenarioRules(described, game)
  );

  const world = await buildWorld(game),
    players = described.seats.map(({ civilization }) =>
      seat(game, civilization)
    );

  return { game, founded, players, scenario: described, world };
};

/** How much is in the game, to tell whether anything changed. */
export const census = (game: Game) => ({
  cities: game.cities.length,
  cityNames: game.cityNames.taken().length,
  governments: game.playerGovernments
    .entries()
    .map((government) => government.current()),
  improvements: game.cityImprovements.length,
  research: game.playerResearch
    .entries()
    .map((research) => research.complete().length),
  units: game.units.length,
});

export default setUp;
