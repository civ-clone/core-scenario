import {
  CaoCao,
  CaoPi,
  Deep,
  Granary,
  LiuBei,
  Meadow,
  Palace,
  Ridge,
  Shu,
  Spearman,
  Junk,
  Bronze,
  Paper,
  SunQuan,
  Walls,
  Warlords,
  Wei,
  Wu,
  census,
  glueStub,
  scenario,
  setUp,
} from './lib/setUp';
import { ScenarioError, checkScenario } from '../checks';
import { checkOpening, placeOpening } from '../placeOpening';
import {
  gameForLoad,
  hydrate,
  registerClasses,
  save,
} from '@civ-clone/core-save-game';
import Built from '@civ-clone/core-tile-improvement/Rules/Built';
import City from '@civ-clone/core-city/City';
import CityCreated from '@civ-clone/core-city/Rules/Created';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import { Scenario } from '../Scenario';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import { expect } from 'chai';

class Road extends TileImprovement {}
class Mine extends TileImprovement {}
// One no rule set here offers.
class Canal extends TileImprovement {}

// Beside Luoyang (1,1), on Xuchang's own tile (3,3), and on the island in the east, which is nobody's.
const improved = (): Scenario => ({
  ...scenario(),
  tileImprovements: [
    { position: { x: 2, y: 1 }, improvements: [Road, Mine] },
    { position: { x: 3, y: 3 }, improvements: [Road] },
    { position: { x: 6, y: 3 }, improvements: [Mine] },
  ],
});

const offering = async (described: Scenario = improved()) => {
  const set = await setUp(described);

  set.game.availableTileImprovements.register(Road, Mine);

  return set;
};

const built = (game: Game): [string, number, number][] =>
  game.tileImprovements
    .entries()
    .map((improvement: TileImprovement): [string, number, number] => [
      improvement.constructor.name,
      improvement.tile().x(),
      improvement.tile().y(),
    ]);

describe('tile improvements', (): void => {
  it('are built on the land as the opening is placed, in the order given', async (): Promise<void> => {
    const { game, players, scenario: described, world } = await offering();

    expect(checkOpening(described, game, world, players, glueStub().glue)).eql(
      []
    );

    const opening = placeOpening(
      described,
      game,
      world,
      players,
      glueStub().glue
    );

    expect(built(game)).eql([
      ['Road', 2, 1],
      ['Mine', 2, 1],
      ['Road', 3, 3],
      ['Mine', 6, 3],
    ]);
    expect(opening.tileImprovements).eql(game.tileImprovements.entries());
    expect(
      game.tileImprovements
        .getByTile(world.get(2, 1))
        .map((improvement: TileImprovement) => improvement.constructor)
    ).eql([Road, Mine]);
    expect(game.tileImprovements.getByTile(world.get(1, 1))).eql([]);
    expect(opening.cities).length(3);
  });

  it('are there before a city’s land is shown to its player, who sees them', async (): Promise<void> => {
    const { game, players, scenario: described, world } = await offering(),
      // What each player was shown on each tile, as it was when they were shown it: a view keeps what it took in.
      shown = new Map<Player, Map<Tile, string[]>>(
        players.map((player: Player): [Player, Map<Tile, string[]>] => [
          player,
          new Map(),
        ])
      );

    Object.defineProperty(game, 'playerWorlds', {
      value: {
        getBy: (key: string, player: Player) => [
          {
            register: (...tiles: Tile[]): void =>
              tiles.forEach((tile: Tile): void => {
                if (!shown.get(player)!.has(tile)) {
                  shown.get(player)!.set(
                    tile,
                    game.tileImprovements
                      .getByTile(tile)
                      .map(
                        (improvement: TileImprovement) =>
                          improvement.constructor.name
                      )
                  );
                }
              }),
          },
        ],
      },
    });

    placeOpening(described, game, world, players, glueStub().glue);

    const [wei, shu] = players;

    expect(shown.get(wei)!.get(world.get(2, 1))).eql(['Road', 'Mine']);
    expect(shown.get(wei)!.get(world.get(3, 3))).eql(['Road']);
    expect(shown.get(wei)!.get(world.get(1, 1))).eql([]);
    // Nobody's land: built, and shown to no one.
    expect(shown.get(wei)!.has(world.get(6, 3))).false;
    expect(shown.get(shu)!.has(world.get(6, 3))).false;
  });

  it('are still there after a save and a load', async (): Promise<void> => {
    const { game, players, scenario: described, world } = await offering();

    placeOpening(described, game, world, players, glueStub().glue);

    game.engine.registerPlugins({ '@civ-clone/core-scenario': 'test' });
    registerClasses(game);
    game.classes.register(
      Wei,
      Shu,
      Wu,
      CaoCao,
      CaoPi,
      LiuBei,
      SunQuan,
      Spearman,
      Junk,
      Palace,
      Granary,
      Walls,
      Bronze,
      Paper,
      Warlords,
      Meadow,
      Ridge,
      Deep
    );

    const loaded: Game = gameForLoad(game);

    hydrate(save(game, { name: 'test', createdAt: 0 }), loaded);

    expect(loaded.tileImprovements).not.equal(game.tileImprovements);
    expect(built(loaded)).eql([
      ['Road', 2, 1],
      ['Mine', 2, 1],
      ['Road', 3, 3],
      ['Mine', 6, 3],
    ]);

    const [unit] = loaded.units.entries(),
      loadedWorld = unit.tile().map();

    expect(
      loaded.tileImprovements
        .getByTile(loadedWorld.get(2, 1))
        .map((improvement: TileImprovement) => improvement.constructor)
    ).eql([Road, Mine]);
  });

  it('are returned only if the rule set left them on the map', async (): Promise<void> => {
    const described = improved();

    // On Chengdu's own tile.
    described.tileImprovements!.push({
      position: { x: 1, y: 4 },
      improvements: [Road, Mine],
    });

    const { game, players, world } = await offering(described),
      remove = (tile: Tile, Removed: typeof TileImprovement): void =>
        game.tileImprovements
          .getByTile(tile)
          .filter(
            (existing: TileImprovement): boolean =>
              existing.constructor === Removed
          )
          .forEach((existing: TileImprovement): void =>
            game.tileImprovements.unregister(existing)
          );

    game.rules.register(
      // As Civilization's mine and irrigation replace each other: here a mine takes the place of a road.
      new Built(
        new Criterion(
          (tile: Tile, improvement: TileImprovement): boolean =>
            improvement instanceof Mine && tile.x() === 2
        ),
        new Effect((tile: Tile): void => remove(tile, Road))
      ),
      // As Civilization's city keeps no mine under it.
      new CityCreated(
        new Effect((city: City): void => remove(city.tile(), Mine))
      )
    );

    const opening = placeOpening(
      described,
      game,
      world,
      players,
      glueStub().glue
    );

    expect(built(game)).eql([
      ['Mine', 2, 1],
      ['Road', 3, 3],
      ['Mine', 6, 3],
      ['Road', 1, 4],
    ]);
    expect(opening.tileImprovements).eql(game.tileImprovements.entries());
  });

  it('have their tile’s yields worked out afresh, for everyone', async (): Promise<void> => {
    const { game, players, scenario: described, world } = await offering(),
      cleared = new Map<Tile, (Player | null)[]>(),
      clearYieldCache = Tile.prototype.clearYieldCache;

    Tile.prototype.clearYieldCache = function (
      this: Tile,
      player: Player | null = null
    ): void {
      cleared.set(this, [...(cleared.get(this) ?? []), player]);

      clearYieldCache.call(this, player);
    };

    try {
      placeOpening(described, game, world, players, glueStub().glue);
    } finally {
      Tile.prototype.clearYieldCache = clearYieldCache;
    }

    // Nobody's land, which no city's player is shown: cleared for the improvement alone.
    expect(cleared.get(world.get(6, 3))).eql([null, ...players]);
    expect(cleared.get(world.get(2, 1))).include.members([null, ...players]);
    expect(cleared.has(world.get(6, 1))).false;
  });

  it('are not built twice where one already is', async (): Promise<void> => {
    const { game, players, scenario: described, world } = await offering(),
      road = new Road(world.get(2, 1), game.rules);

    game.tileImprovements.register(road);

    const opening = placeOpening(
      described,
      game,
      world,
      players,
      glueStub().glue
    );

    expect(game.tileImprovements.getByTile(world.get(2, 1))).length(2);
    expect(game.tileImprovements.getByTile(world.get(2, 1))[0]).equal(road);
    expect(opening.tileImprovements).length(3);
  });

  it('are refused, with nothing changed, when the rule set does not offer one', async (): Promise<void> => {
    const described = improved();

    described.tileImprovements!.push({
      position: { x: 4, y: 1 },
      improvements: [Road, Canal],
    });
    described.tileImprovements![2].improvements.push(Canal);

    const { game, players, world } = await offering(described),
      before = census(game);

    expect(checkScenario(described)).eql([]);
    expect(checkOpening(described, game, world, players, glueStub().glue)).eql([
      "Canal is a tile improvement the rule set doesn't offer: it is not in the game's available tile improvements",
    ]);
    expect(() => placeOpening(described, game, world, players, glueStub().glue))
      .throw(ScenarioError, /Canal is a tile improvement/)
      .with.property('changed', false);
    expect(census(game)).eql(before);
    expect(game.tileImprovements.length).equal(0);
  });

  it('are refused off the map, with nothing changed', async (): Promise<void> => {
    const described = improved();

    described.tileImprovements![0].position = { x: 8, y: 1 };

    const { game, players, world } = await offering(scenario()),
      before = census(game);

    expect(checkScenario(described)).eql([
      'tile improvements 0 is at 8,1, which is off the map',
    ]);
    expect(() => placeOpening(described, game, world, players, glueStub().glue))
      .throw(ScenarioError, /off the map/)
      .with.property('changed', false);
    expect(census(game)).eql(before);
    expect(game.tileImprovements.length).equal(0);
  });

  it('are refused when they are not a description of what is built where', (): void => {
    const problemsWith = (tileImprovements: any): string[] =>
      checkScenario({ ...scenario(), tileImprovements });

    expect(problemsWith('roads')).eql(['the tile improvements are not a list']);
    expect(problemsWith([null])).eql([
      'tile improvements 0 is not a description',
    ]);
    expect(problemsWith([{ improvements: [Road] }])).eql([
      'tile improvements 0 has no position',
    ]);
    expect(problemsWith([{ position: { x: 2, y: 1 } }])).eql([
      'the tile improvements at 2,1 have no improvements',
    ]);
    expect(problemsWith([{ position: { x: 2, y: 1 }, improvements: [] }])).eql([
      'the tile improvements at 2,1 have no improvements',
    ]);
    expect(
      problemsWith([{ position: { x: 2, y: 1 }, improvements: ['Road'] }])
    ).eql(['an improvement of the tile improvements at 2,1 is not a class']);
    expect(
      problemsWith([{ position: { x: 2, y: 1 }, improvements: [Road, Road] }])
    ).eql(['the tile improvements at 2,1 have Road more than once']);
    expect(
      problemsWith([
        { position: { x: 2, y: 1 }, improvements: [Road] },
        { position: { x: 2, y: 1 }, improvements: [Mine] },
      ])
    ).eql(['the tile improvements at 2,1 are given more than once']);
    // In the sea is the author's affair, as it is for a unit: a rule set may build there.
    expect(
      problemsWith([{ position: { x: 0, y: 0 }, improvements: [Road] }])
    ).eql([]);
  });

  it('change nothing for a scenario that has none', async (): Promise<void> => {
    const { game, players, scenario: described, world } = await setUp(),
      opening = placeOpening(described, game, world, players, glueStub().glue);

    expect(described.tileImprovements).undefined;
    expect(opening.tileImprovements).eql([]);
    expect(game.tileImprovements.length).equal(0);
    expect(opening.cities).length(3);
  });
});
