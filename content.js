"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.keepOnlyContent = exports.removeContent = exports.keepLoadable = void 0;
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
 *  taken out.
 *
 * Taking a class out stops it being offered: an advance to research, something for a city to build, a civilization to
 *  play. It doesn't stop it entering play another way. A goody hut or the barbarians can still make a unit no city can
 *  build any more, and a save holding one couldn't be loaded if its class weren't kept
 *  (civ-clone/web-renderer#2355).
 */
const removeContent = (game, registry, Classes) => {
    // Before anything is taken out: a class of a name another has is refused here, with nothing changed.
    (0, exports.keepLoadable)(game, ...Classes);
    registry.unregister(...Classes);
    return Classes;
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