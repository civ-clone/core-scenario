import { ScenarioError, checkMap, mapRows, said, wrapOf } from './checks';
import { FixedMap } from './Scenario';
import Generator from '@civ-clone/core-world-generator/Generator';
import Terrain from '@civ-clone/core-terrain/Terrain';

/**
 * A generator class for a map that is always the same. Whatever size and grid the game's setup asks for, the world is
 *  the map's own: a `PickGenerator` rule answers with the class, and the world is built from it with the setup's
 *  height, width and options.
 *
 * The map is checked here (`checkMap`), so one with a row too short or a letter its legend hasn't throws a
 *  `ScenarioError` as the scenario loads, and not part way through building a world.
 *
 * Never register the class in a game's `GeneratorRegistry`: random games draw their generator from there.
 */
export const fixedMap = (map: FixedMap): typeof Generator => {
  const problems = checkMap(map);

  if (problems.length > 0) {
    throw new ScenarioError(said(map?.id), problems, false, 'map');
  }

  const letters = mapRows(map).reduce(
    (all: string[], row: string[]): string[] => all.concat(row),
    []
  );

  return class FixedMapGenerator extends Generator {
    constructor(
      height?: number,
      width?: number,
      options: { [key: string]: any } = {}
    ) {
      // A topology made for the size that was asked for wouldn't fit: the generator makes its own from the id. The
      //  edges are the map's too, so its options say those, and not what the setup asked for.
      super(map.height, map.width, {
        ...options,
        topology: undefined,
        topologyId: map.topologyId,
        wrapX: wrapOf(map).x,
        wrapY: wrapOf(map).y,
      });
    }

    id(): string {
      return map.id;
    }

    // The map's own edges, whatever the options say: a subclass that changes them changes nothing.
    wrap(): { x: boolean; y: boolean } {
      return wrapOf(map);
    }

    async generate(): Promise<Terrain[]> {
      return letters.map((letter: string): Terrain => new map.legend[letter]());
    }
  };
};

export default fixedMap;
