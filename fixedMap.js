"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fixedMap = void 0;
const checks_1 = require("./checks");
const Generator_1 = require("@civ-clone/core-world-generator/Generator");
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
const fixedMap = (map) => {
    const problems = (0, checks_1.checkMap)(map);
    if (problems.length > 0) {
        throw new checks_1.ScenarioError((0, checks_1.said)(map === null || map === void 0 ? void 0 : map.id), problems, false, 'map');
    }
    const letters = (0, checks_1.mapRows)(map).reduce((all, row) => all.concat(row), []);
    return class FixedMapGenerator extends Generator_1.default {
        constructor(height, width, options = {}) {
            // A topology made for the size that was asked for wouldn't fit: the generator makes its own from the id. The
            //  edges are the map's too, so its options say those, and not what the setup asked for.
            super(map.height, map.width, {
                ...options,
                topology: undefined,
                topologyId: map.topologyId,
                wrapX: (0, checks_1.wrapOf)(map).x,
                wrapY: (0, checks_1.wrapOf)(map).y,
            });
        }
        id() {
            return map.id;
        }
        // The map's own edges, whatever the options say: a subclass that changes them changes nothing.
        wrap() {
            return (0, checks_1.wrapOf)(map);
        }
        async generate() {
            return letters.map((letter) => new map.legend[letter]());
        }
    };
};
exports.fixedMap = fixedMap;
exports.default = exports.fixedMap;
//# sourceMappingURL=fixedMap.js.map