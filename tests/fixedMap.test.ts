import { Deep, Meadow, Ridge, scenario } from './lib/setUp';
import Game from '@civ-clone/core-game/Game';
import { ScenarioError } from '../checks';
import World from '@civ-clone/core-world/World';
import { expect } from 'chai';
import fixedMap from '../fixedMap';

describe('fixedMap', (): void => {
  const { map } = scenario();

  it('builds a world of the map, tile for tile', async (): Promise<void> => {
    const game = new Game(),
      FixedMap = fixedMap(map),
      world = await new World(
        new FixedMap(40, 60),
        game.rules,
        game.landMasses
      ).build();

    expect(world.width()).equal(8);
    expect(world.height()).equal(6);
    expect(world.generatorId()).equal('test-scenario-map');

    // Each row as its terrain classes' names' first letters, to read against the map.
    const rows = Array.from({ length: 6 }, (_, y: number): string =>
      Array.from({ length: 8 }, (_, x: number): string =>
        world.get(x, y).terrain() instanceof Deep
          ? '.'
          : world.get(x, y).terrain().constructor.name[0]
      ).join('')
    );

    expect(rows).eql([
      '........',
      '.MMMR.M.',
      '.MRMM.M.',
      '.MMMM.M.',
      '.MMMM...',
      '........',
    ]);
    expect(world.get(4, 1).terrain()).instanceOf(Ridge);
    expect(world.get(2, 2).terrain()).instanceOf(Ridge);
    expect(world.get(1, 4).terrain()).instanceOf(Meadow);
    expect(world.get(1, 4).isLand()).true;
    expect(world.get(0, 0).isWater()).true;
  });

  it('makes each tile a terrain of its own', async (): Promise<void> => {
    const terrain = await new (fixedMap(map))(6, 8).generate();

    expect(terrain).length(48);
    expect(new Set(terrain).size).equal(48);
  });

  it('keeps its own size and grid, whatever the setup asks for', (): void => {
    const generator = new (fixedMap(map))(40, 60, {
      landCoverage: 0.3,
      topologyId: 'square',
    });

    expect(generator.width()).equal(8);
    expect(generator.height()).equal(6);
    expect(generator.options().topologyId).equal('hex-odd-r');
    expect(generator.options().landCoverage).equal(0.3);
    expect(generator.topology().id()).equal('hex-odd-r');
    expect(generator.id()).equal('test-scenario-map');
  });

  it('is a class of its own for each map, in no registry', (): void => {
    const game = new Game();

    expect(fixedMap(map)).not.equal(fixedMap(map));
    expect(game.generators.entries()).eql([]);
  });

  it('refuses a map with a row too short or too long', (): void => {
    expect(() =>
      fixedMap({
        ...map,
        terrain: map.terrain.replace('.MMMR.M.', '.MMMR.M'),
      })
    ).throw(ScenarioError, /row 1 of the map has 7 tiles, and its width is 8/);
    expect(() =>
      fixedMap({
        ...map,
        terrain: map.terrain.replace('.MMMR.M.', '.MMMR.M..'),
      })
    ).throw(ScenarioError, /row 1 of the map has 9 tiles/);
  });

  it('refuses a map with a row missing, or one too many', (): void => {
    expect(() =>
      fixedMap({ ...map, terrain: map.terrain.replace('.MRMM.M.', '') })
    ).throw(ScenarioError, /5 rows of terrain, and its height is 6/);
    expect(() => fixedMap({ ...map, terrain: map.terrain + '........' })).throw(
      ScenarioError,
      /7 rows of terrain/
    );
  });

  it('refuses a size that is not the terrain’s, though the tiles add up', (): void => {
    expect(() => fixedMap({ ...map, width: 6, height: 8 })).throw(
      ScenarioError,
      /6 rows of terrain, and its height is 8/
    );
  });

  it('refuses a letter the legend has no terrain for, naming it', (): void => {
    expect(() =>
      fixedMap({
        ...map,
        terrain: map.terrain.replace('.MMMR.M.', '.MXMR.Q.'),
      })
    ).throw(ScenarioError, /no terrain for 'Q', 'X'/);
  });

  it('refuses a grid the size cannot be laid out on, or one that is not known', (): void => {
    // Six rows of eight read as three of sixteen: the hexagonal grid needs an even height.
    expect(() =>
      fixedMap({
        ...map,
        width: 16,
        height: 3,
        terrain: map.terrain.replace(/(\S+)\s+(\S+)/g, '$1$2'),
      })
    ).throw(ScenarioError, /the map's grid/);
    expect(() => fixedMap({ ...map, topologyId: 'triangles' as any })).throw(
      ScenarioError,
      /unknown topology 'triangles'/
    );
  });
});
