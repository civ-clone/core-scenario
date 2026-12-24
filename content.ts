import Game from '@civ-clone/core-game/Game';
import { SaveableClass } from '@civ-clone/core-data-object/ClassRegistry';

/** What content is taken out of: one of a game's registries of classes (`advances`, `availableCityBuildItems`…). */
export interface ContentRegistry<T> {
  entries(): T[];
  unregister(...entries: T[]): void;
}

/**
 * Keeps `Classes` known to this game's saves, whatever registries they are in or out of. For a class a scenario puts
 *  into play without registering it anywhere a save looks: a unit it only places, which no city can build.
 *
 * A save names each thing by its class, and a game only knows the classes in its registries when it starts or loads
 *  (core-save-game's `registerClasses`), and those registered here.
 */
export const keepLoadable = (game: Game, ...Classes: unknown[]): void =>
  game.classes.register(...(Classes as SaveableClass[]));

/**
 * Takes `Classes` out of one of `game`'s registries, and keeps them known to its saves (`keepLoadable`). Returns those
 *  taken out.
 *
 * Taking a class out stops it being offered: an advance to research, something for a city to build, a civilization to
 *  play. It doesn't stop it entering play another way. A goody hut or the barbarians can still make a unit no city can
 *  build any more, and a save holding one couldn't be loaded if its class weren't kept
 *  (civ-clone/web-renderer#2355).
 */
export const removeContent = <T>(
  game: Game,
  registry: ContentRegistry<T>,
  Classes: T[]
): T[] => {
  // Before anything is taken out: a class of a name another has is refused here, with nothing changed.
  keepLoadable(game, ...Classes);

  registry.unregister(...Classes);

  return Classes;
};

/**
 * Takes everything out of one of `game`'s registries but `Kept`, as `removeContent` does, and returns what it took
 *  out. For a scenario that says what stays and not what goes, so content added to the rule set later stays out too.
 */
export const keepOnlyContent = <T>(
  game: Game,
  registry: ContentRegistry<T>,
  Kept: T[]
): T[] =>
  removeContent(
    game,
    registry,
    registry.entries().filter((Class: T): boolean => !Kept.includes(Class))
  );

export default removeContent;
