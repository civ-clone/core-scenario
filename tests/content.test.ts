import { Bronze, Paper, Spearman, Wei, seat } from './lib/setUp';
import { hydrate, registerClasses, save } from '@civ-clone/core-save-game';
import { keepLoadable, keepOnlyContent, removeContent } from '../content';
import Advance from '@civ-clone/core-science/Advance';
import Game from '@civ-clone/core-game/Game';
import { expect } from 'chai';
import { gameForLoad } from '@civ-clone/core-save-game';

class Stirrup extends Advance {}

// A game with three advances to research, as a rule set registers them.
const gameWithAdvances = (): Game => {
  const game = new Game();

  game.engine.registerPlugins({ '@civ-clone/core-scenario': 'test' });
  game.advances.register(Bronze, Paper, Stirrup);
  // A civilization is known from its registry too, until it is seated: a host gathers the classes before then.
  game.classes.register(Wei);

  return game;
};

// What a host does around a save: the classes are gathered from the registries as a game starts or loads, and a save
//  is loaded into a game with the same definitions and none of the state.
const saveAndLoad = (game: Game): Game => {
  registerClasses(game);

  const file = save(game, { name: 'test', createdAt: 0 }),
    loaded = gameForLoad(game);

  hydrate(file, loaded);

  return loaded;
};

describe('removeContent', (): void => {
  it('takes the classes out of the registry, and says which', (): void => {
    const game = gameWithAdvances();

    expect(removeContent(game, game.advances, [Paper, Stirrup])).eql([
      Paper,
      Stirrup,
    ]);
    expect(game.advances.entries()).eql([Bronze]);
  });

  it('keeps them known to the game’s saves', (): void => {
    const game = gameWithAdvances();

    removeContent(game, game.advances, [Paper]);

    expect(game.classes.get('Paper')).equal(Paper);
    // Only what was taken out: the rest is gathered from the registries as it always was.
    expect(game.classes.has('Bronze')).false;
  });

  it('leaves a save that holds one loadable, which plainly unregistering does not', (): void => {
    // A player knows an advance, from a goody hut say, that the scenario has taken out of the game.
    const withPaperKnown = (
      takeOut: (game: Game) => void
    ): { game: Game; load: () => Game } => {
      const game = gameWithAdvances();

      takeOut(game);

      game.playerResearch
        .getByPlayer(seat(game, Wei))
        .addAdvance(Paper, { starting: true });

      return { game, load: (): Game => saveAndLoad(game) };
    };

    // The control: without the helper, the save can't be loaded.
    expect(
      withPaperKnown((game) => game.advances.unregister(Paper)).load
    ).throw(/Unknown entity type 'Paper'/);

    const loaded = withPaperKnown((game) =>
        removeContent(game, game.advances, [Paper])
      ).load(),
      [research] = loaded.playerResearch.entries();

    expect(loaded.advances.entries()).eql([Bronze, Stirrup]);
    expect(research.complete()).length(1);
    expect(research.complete()[0]).instanceOf(Paper);
    expect(research.completed(Paper)).true;
  });

  it('refuses a class named as another the game already knows, with nothing taken out', (): void => {
    const game = gameWithAdvances(),
      Clash = { Paper: class extends Advance {} }.Paper;

    game.advances.register(Clash);
    keepLoadable(game, Paper);

    // Bronze comes first, and could be kept: it isn't, as the clash after it is found before anything is changed.
    expect(() => removeContent(game, game.advances, [Bronze, Clash])).throw(
      /Two classes are named 'Paper'.*nothing was taken out/
    );
    expect(game.advances.entries()).eql([Bronze, Paper, Stirrup, Clash]);
    expect(game.classes.has('Bronze')).false;
  });

  it('refuses two classes of one name in what it is given, with nothing changed', (): void => {
    const game = gameWithAdvances(),
      Clash = { Paper: class extends Advance {} }.Paper;

    game.advances.register(Clash);

    expect(() =>
      removeContent(game, game.advances, [Bronze, Paper, Clash])
    ).throw(/Two classes are named 'Paper'/);
    expect(game.advances.entries()).eql([Bronze, Paper, Stirrup, Clash]);
    expect(game.classes.has('Bronze')).false;
    expect(game.classes.has('Paper')).false;
  });

  it('leaves alone, and does not return, a class that was not in the registry', (): void => {
    const game = gameWithAdvances();

    class Unknown extends Advance {}

    expect(removeContent(game, game.advances, [Unknown, Paper, Paper])).eql([
      Paper,
    ]);
    expect(game.advances.entries()).eql([Bronze, Stirrup]);
    expect(game.classes.has('Unknown')).false;
  });
});

describe('keepOnlyContent', (): void => {
  it('takes out everything but what is kept, and keeps what it took out loadable', (): void => {
    const game = gameWithAdvances();

    expect(keepOnlyContent(game, game.advances, [Stirrup])).eql([
      Bronze,
      Paper,
    ]);
    expect(game.advances.entries()).eql([Stirrup]);
    expect(game.classes.get('Bronze')).equal(Bronze);
    expect(game.classes.get('Paper')).equal(Paper);
    expect(game.classes.has('Stirrup')).false;
  });

  it('works on any of the game’s registries of classes', (): void => {
    const game = new Game();

    game.civilizations.register(Wei);

    expect(keepOnlyContent(game, game.civilizations, [])).eql([Wei]);
    expect(game.civilizations.entries()).eql([]);
    expect(game.classes.get('Wei')).equal(Wei);
  });
});

describe('keepLoadable', (): void => {
  it('makes a class that is in no registry known to the game’s saves', (): void => {
    const game = new Game();

    keepLoadable(game, Spearman);

    expect(game.classes.get('Spearman')).equal(Spearman);
    // Again is no clash.
    expect(() => keepLoadable(game, Spearman)).not.throw();
  });
});
