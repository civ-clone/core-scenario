import {
  CaoCao,
  Deep,
  LiuBei,
  Meadow,
  Palace,
  Shu,
  Spearman,
  Wei,
  glueStub,
  scenario,
  setUp,
} from './lib/setUp';
import { hydrate, registerClasses, save } from '@civ-clone/core-save-game';
import City from '@civ-clone/core-city/City';
import CityTiles from '@civ-clone/core-city/Rules/Tiles';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import PickStartTile from '@civ-clone/core-world-generator/Rules/PickStartTile';
import Player from '@civ-clone/core-player/Player';
import { Scenario } from '../Scenario';
import { ScenarioError } from '../checks';
import Tile from '@civ-clone/core-world/Tile';
import World from '@civ-clone/core-world/World';
import { checkMap } from '../checks';
import { checkOpening, placeOpening } from '../placeOpening';
import { expect } from 'chai';
import fixedMap from '../fixedMap';
import { gameForLoad } from '@civ-clone/core-save-game';

type Grid = 'square' | 'hex-odd-r' | 'staggered-iso';

// Land to every edge, five tiles each way: an odd height, which a grid that goes round north to south can't have
//  unless it is square. Wei has the north-west corner and Shu the south-east.
const edged = (
  topologyId: Grid,
  wrap: { x?: boolean; y?: boolean } | undefined = { x: false, y: false }
): Scenario => ({
  id: 'edged',
  map: {
    id: 'edged-map',
    topologyId,
    width: 5,
    height: 5,
    terrain: `
      MMMMM
      MMMMM
      MM.MM
      MMMMM
      MMMMM
    `,
    legend: { '.': Deep, M: Meadow },
    wrap,
  },
  seats: [
    {
      civilization: Wei,
      leaders: [CaoCao],
      choosable: true,
      start: { x: 0, y: 0 },
      cities: [{ name: 'Luoyang', at: { x: 0, y: 0 }, size: 2 }],
      units: [{ type: Spearman, at: { x: 0, y: 4 } }],
    },
    {
      civilization: Shu,
      leaders: [LiuBei],
      choosable: true,
      start: { x: 4, y: 4 },
      cities: [{ name: 'Chengdu', at: { x: 4, y: 4 } }],
      units: [{ type: Spearman, at: { x: 4, y: 0 } }],
    },
  ],
});

const coords = (tiles: Tile[]): string[] =>
  tiles.map((tile: Tile): string => `${tile.x()},${tile.y()}`).sort();

// A game on the edged map, with what each player has been shown kept, and each city given the land two tiles round it.
const settle = async (described: Scenario) => {
  const set = await setUp(described),
    seen = new Map<Player, Set<Tile>>(
      set.players.map((player: Player): [Player, Set<Tile>] => [
        player,
        new Set(),
      ])
    );

  Object.defineProperty(set.game, 'playerWorlds', {
    value: {
      getBy: (key: string, player: Player) => [
        {
          register: (...tiles: Tile[]): void =>
            tiles.forEach((tile: Tile) => seen.get(player)!.add(tile)),
        },
      ],
    },
  });

  set.game.rules.register(
    new CityTiles(new Effect((city: City) => city.tile().getSurroundingArea(2)))
  );

  return { ...set, seen };
};

describe('a map with edges', (): void => {
  it('goes round both ways unless it says otherwise', (): void => {
    const { map } = scenario(),
      wraps = (wrap?: { x?: boolean; y?: boolean }) => {
        const generator = new (fixedMap({ ...map, wrap }))(6, 8);

        return [generator.wrapsX(), generator.wrapsY()];
      };

    expect(wraps()).eql([true, true]);
    expect(wraps({})).eql([true, true]);
    expect(wraps({ x: false })).eql([false, true]);
    expect(wraps({ y: false })).eql([true, false]);
    expect(wraps({ x: false, y: false })).eql([false, false]);
    expect(wraps({ x: true, y: true })).eql([true, true]);
  });

  it('keeps its own edges, whatever the setup asks for', (): void => {
    const generator = new (fixedMap(edged('square').map))(40, 60, {
      wrapX: true,
      wrapY: true,
    });

    expect([generator.wrapsX(), generator.wrapsY()]).eql([false, false]);
    expect([generator.topology().wrapsX(), generator.topology().wrapsY()]).eql([
      false,
      false,
    ]);

    const round = new (fixedMap(scenario().map))(40, 60, {
      wrapX: false,
      wrapY: false,
    });

    expect([round.wrapsX(), round.wrapsY()]).eql([true, true]);
  });

  it('may have an odd height on a hexagonal or staggered grid, where it has a north and a south edge', (): void => {
    (['hex-odd-r', 'staggered-iso'] as Grid[]).forEach((grid: Grid): void => {
      expect(checkMap(edged(grid).map), grid).eql([]);
      expect(checkMap(edged(grid, { x: true, y: false }).map), grid).eql([]);
      expect(() => fixedMap(edged(grid).map), grid).not.throw();

      // Going round north to south, the grid itself refuses it.
      [undefined, {}, { x: false }, { x: false, y: true }].forEach((wrap) => {
        const problems = checkMap({ ...edged(grid).map, wrap });

        expect(problems, grid).length(1);
        expect(problems[0], grid).match(/^the map's grid: .*even/);
        expect(() => fixedMap({ ...edged(grid).map, wrap })).throw(
          ScenarioError
        );
      });
    });

    expect(checkMap(edged('square', {}).map)).eql([]);
  });

  it('is refused with a `wrap` that is not true or false each way', (): void => {
    expect(checkMap({ ...edged('square').map, wrap: { x: 0 as any } })).eql([
      "the map's `wrap.x` is 0, and not true or false",
    ]);
    expect(
      checkMap({ ...edged('square').map, wrap: { x: 'no', y: null } as any })
    ).eql([
      "the map's `wrap.x` is no, and not true or false",
      "the map's `wrap.y` is null, and not true or false",
    ]);
    expect(checkMap({ ...edged('square').map, wrap: false as any })).eql([
      "the map's `wrap` is not a description",
    ]);
    expect(() =>
      fixedMap({ ...edged('square').map, wrap: 'none' as any })
    ).throw(ScenarioError, /`wrap` is not a description/);
  });

  (
    [
      // A corner has three tiles round it on the square grid. On the hexagonal, whose even rows sit half a tile to
      //  the west, the north-west corner has two and the south-east three.
      ['square', ['0,1', '1,0', '1,1'], ['3,3', '3,4', '4,3'], [9, 9]],
      ['hex-odd-r', ['0,1', '1,0'], ['3,3', '3,4', '4,3'], [7, 8]],
    ] as [Grid, string[], string[], number[]][]
  ).forEach(([grid, northWest, southEast, areas]): void => {
    describe(`on the ${grid} grid`, (): void => {
      it('builds a world with edges, which has nothing beyond them', async (): Promise<void> => {
        const { world } = await setUp(edged(grid));

        expect([world.wrapsX(), world.wrapsY()]).eql([false, false]);
        expect(world.topologyId()).equal(grid);
        expect([world.width(), world.height()]).eql([5, 5]);
        expect(world.tileAt(-1, 0)).null;
        expect(world.tileAt(5, 4)).null;
        expect(world.tileAt(0, 5)).null;
        expect(() => world.get(-1, 0)).throw(RangeError);
        expect(world.get(4, 4).terrain()).instanceOf(Meadow);
        expect(world.get(2, 2).terrain()).instanceOf(Deep);
        expect(coords(world.get(0, 0).getNeighbours())).eql(northWest);
        expect(coords(world.get(4, 4).getNeighbours())).eql(southEast);
      });

      it('starts each seat on its corner', async (): Promise<void> => {
        const { game, players, world } = await setUp(edged(grid));

        expect(
          players.map((player: Player) => {
            const [tile] = game.rules.process(PickStartTile, world, player, []);

            return [tile.x(), tile.y()];
          })
        ).eql([
          [0, 0],
          [4, 4],
        ]);
      });

      it('places a city on a corner, with only the land that is there', async (): Promise<void> => {
        const described = edged(grid),
          { game, founded, players, seen, world } = await settle(described);

        expect(
          checkOpening(described, game, world, players, glueStub().glue)
        ).eql([]);

        const opening = placeOpening(described, game, world, players);

        expect(
          founded.map((city: City) => [
            city.name(),
            city.tile().x(),
            city.tile().y(),
            game.cityGrowth.getByCity(city).size(),
          ])
        ).eql([
          ['Luoyang', 0, 0, 2],
          ['Chengdu', 4, 4, 1],
        ]);
        expect(
          opening.units.map((unit) => [unit.tile().x(), unit.tile().y()])
        ).eql([
          [0, 4],
          [4, 0],
        ]);

        founded.forEach((city: City, index: number): void => {
          const tiles = city.tiles().entries(),
            area = areas[index],
            shown = seen.get(players[index])!;

          // Clipped at the edges: nothing from the far side of the map, and no tile twice.
          expect(tiles, city.name()).length(area);
          expect(new Set(tiles).size).equal(area);
          tiles.forEach((tile: Tile): void => {
            expect(Math.abs(tile.x() - city.tile().x())).most(2);
            expect(Math.abs(tile.y() - city.tile().y())).most(2);
          });

          // What its player was shown: the city's own tiles, and no more.
          expect(coords([...shown])).eql(coords(tiles));
          city
            .tile()
            .getNeighbours()
            .forEach((tile: Tile) => expect(shown.has(tile)).true);
        });
      });

      it('is still a world with edges after a save and a load', async (): Promise<void> => {
        const described = edged(grid),
          { game, players, world } = await setUp(described);

        placeOpening(described, game, world, players);

        game.engine.registerPlugins({ '@civ-clone/core-scenario': 'test' });
        registerClasses(game);
        game.classes.register(
          Wei,
          Shu,
          CaoCao,
          LiuBei,
          Spearman,
          Palace,
          Meadow,
          Deep
        );

        const loaded: Game = gameForLoad(game);

        hydrate(save(game, { name: 'test', createdAt: 0 }), loaded);

        const [unit] = loaded.units.entries(),
          loadedWorld: World = unit.tile().map();

        expect(loadedWorld).not.equal(world);
        expect([loadedWorld.wrapsX(), loadedWorld.wrapsY()]).eql([
          false,
          false,
        ]);
        expect(loadedWorld.generatorId()).equal('edged-map');
        expect(loadedWorld.tileAt(5, 0)).null;
        expect(() => loadedWorld.get(0, -1)).throw(RangeError);
        expect(coords(loadedWorld.get(0, 0).getNeighbours())).eql(northWest);
        expect(unit.tile()).equal(loadedWorld.get(0, 4));
      });
    });
  });

  it('is not the world of the same map going round', async (): Promise<void> => {
    const described = edged('square'),
      { game, players } = await setUp(described),
      round = await new World(
        new (fixedMap({ ...described.map, wrap: undefined }))(5, 5),
        game.rules,
        game.landMasses
      ).build();

    expect(round.wrapsX()).true;
    // The same size from the same map, so that is not what is said.
    expect(checkOpening(described, game, round, players)).eql([
      "the world goes round east to west, and the scenario's map has a west and an east edge",
      "the world goes round north to south, and the scenario's map has a north and a south edge",
    ]);
    expect(() => placeOpening(described, game, round, players))
      .throw(ScenarioError, /the world goes round east to west/)
      .with.property('changed', false);
  });

  it('is not the world of the same map with edges, and says which way', async (): Promise<void> => {
    const described = edged('square', { y: false }),
      { game, players, world } = await setUp(described),
      round: Scenario = {
        ...described,
        map: { ...described.map, wrap: { x: false } },
      };

    expect([world.wrapsX(), world.wrapsY()]).eql([true, false]);
    expect(checkOpening(described, game, world, players)).eql([]);
    expect(checkOpening(round, game, world, players)).eql([
      "the world goes round east to west, and the scenario's map has a west and an east edge",
      "the world has a north and a south edge, and the scenario's map goes round north to south",
    ]);
  });

  it('says a world of another size as that, and its edges as well', async (): Promise<void> => {
    const described = edged('square'),
      { game, players, world } = await setUp(described),
      wider: Scenario = {
        ...described,
        map: {
          ...described.map,
          width: 6,
          terrain: described.map.terrain
            .replace(/MMMMM/g, 'MMMMMM')
            .replace('MM.MM', 'MM.MMM'),
          wrap: { x: true, y: false },
        },
      };

    expect(checkOpening(wider, game, world, players)).eql([
      "the world is 5x5 from 'edged-map', not the scenario's map, 6x5 from 'edged-map'",
      "the world has a west and an east edge, and the scenario's map goes round east to west",
    ]);
  });

  it('says its own edges in its options, and not the setup’s', (): void => {
    const edges = new (fixedMap(edged('square').map))(40, 60, {
        wrapX: true,
        wrapY: true,
        seed: 7,
      }),
      round = new (fixedMap(scenario().map))(40, 60, { wrapX: false });

    expect(edges.options()).include({ wrapX: false, wrapY: false, seed: 7 });
    expect(round.options()).include({ wrapX: true, wrapY: true });
  });
});
