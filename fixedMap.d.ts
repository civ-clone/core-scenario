import { FixedMap } from './Scenario';
import Generator from '@civ-clone/core-world-generator/Generator';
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
export declare const fixedMap: (map: FixedMap) => typeof Generator;
export default fixedMap;
