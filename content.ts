import Game from '@civ-clone/core-game/Game';
import { SaveableClass } from '@civ-clone/core-data-object/ClassRegistry';
import { typeNameOf } from '@civ-clone/core-data-object/DataObject';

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
 *  taken out: a class that wasn't in the registry is left alone. If one can't be kept, for having the name of another
 *  class the game knows, it throws with nothing changed.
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
  // Only what is there to take out, each once.
  const registered = registry.entries(),
    taken = Classes.filter(
      (Class: T, index: number): boolean =>
        registered.includes(Class) && Classes.indexOf(Class) === index
    ),
    names = new Map<string, T>();

  // Every class is looked at before anything is changed: `ClassRegistry#register` refuses a class named as another
  //  is, and would by then have kept those before it.
  taken.forEach((Class: T): void => {
    const name = typeNameOf(Class as unknown as SaveableClass),
      known = game.classes.get(name) ?? names.get(name);

    if (name.length <= 1) {
      throw new TypeError(
        `A class with no name of its own can't be kept loadable: a save names each thing by its class.`
      );
    }

    if (known !== undefined && known !== null && known !== Class) {
      throw new TypeError(
        `Two classes are named '${name}', so a save couldn't tell them apart: nothing was taken out.`
      );
    }

    names.set(name, Class);
  });

  keepLoadable(game, ...taken);

  registry.unregister(...taken);

  return taken;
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
