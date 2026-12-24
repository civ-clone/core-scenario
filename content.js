"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.keepOnlyContent = exports.removeContent = exports.keepLoadable = void 0;
const DataObject_1 = require("@civ-clone/core-data-object/DataObject");
/**
 * Keeps `Classes` known to this game's saves, whatever registries they are in or out of. For a class a scenario puts
 *  into play without registering it anywhere a save looks: a unit it only places, which no city can build.
 *
 * A save names each thing by its class, and a game only knows the classes in its registries when it starts or loads
 *  (core-save-game's `registerClasses`), and those registered here.
 */
const keepLoadable = (game, ...Classes) => game.classes.register(...Classes);
exports.keepLoadable = keepLoadable;
/**
 * Takes `Classes` out of one of `game`'s registries, and keeps them known to its saves (`keepLoadable`). Returns those
 *  taken out: a class that wasn't in the registry is left alone. If one can't be kept, for having the name of another
 *  class the game knows, it throws with nothing changed.
 *
 * Taking a class out stops it being offered: an advance to research, something for a city to build, a civilization to
 *  play. It doesn't stop it entering play another way. A goody hut or the barbarians can still make a unit no city can
 *  build any more, and a save holding one couldn't be loaded if its class weren't kept
 *  (civ-clone/web-renderer#2355).
 */
const removeContent = (game, registry, Classes) => {
    // Only what is there to take out, each once.
    const registered = registry.entries(), taken = Classes.filter((Class, index) => registered.includes(Class) && Classes.indexOf(Class) === index), names = new Map();
    // Every class is looked at before anything is changed: `ClassRegistry#register` refuses a class named as another
    //  is, and would by then have kept those before it.
    taken.forEach((Class) => {
        var _a;
        const name = (0, DataObject_1.typeNameOf)(Class), known = (_a = game.classes.get(name)) !== null && _a !== void 0 ? _a : names.get(name);
        if (name.length <= 1) {
            throw new TypeError(`A class with no name of its own can't be kept loadable: a save names each thing by its class.`);
        }
        if (known !== undefined && known !== null && known !== Class) {
            throw new TypeError(`Two classes are named '${name}', so a save couldn't tell them apart: nothing was taken out.`);
        }
        names.set(name, Class);
    });
    (0, exports.keepLoadable)(game, ...taken);
    registry.unregister(...taken);
    return taken;
};
exports.removeContent = removeContent;
/**
 * Takes everything out of one of `game`'s registries but `Kept`, as `removeContent` does, and returns what it took
 *  out. For a scenario that says what stays and not what goes, so content added to the rule set later stays out too.
 */
const keepOnlyContent = (game, registry, Kept) => (0, exports.removeContent)(game, registry, registry.entries().filter((Class) => !Kept.includes(Class)));
exports.keepOnlyContent = keepOnlyContent;
exports.default = exports.removeContent;
//# sourceMappingURL=content.js.map