import {
  Elsewhere,
  Meadow,
  Wei,
  Yan,
  buildWorld,
  scenario,
  seat,
  setUp,
} from './lib/setUp';
import scenarioRules, {
  LAST_YEAR_REASON,
  scenarioRuleIds,
  yearOf,
} from '../scenarioRules';
import Effect from '@civ-clone/core-rule/Effect';
import End from '@civ-clone/core-turn-based-game/Rules/End';
import Game from '@civ-clone/core-game/Game';
import Generator from '@civ-clone/core-world-generator/Generator';
import PickGenerator from '@civ-clone/core-world-generator/Rules/PickGenerator';
import PickStartTile from '@civ-clone/core-world-generator/Rules/PickStartTile';
import Player from '@civ-clone/core-player/Player';
import { REFUSED_REASON, ScenarioError, checkScenario } from '../checks';
import Terrain from '@civ-clone/core-terrain/Terrain';
import Tile from '@civ-clone/core-world/Tile';
import World from '@civ-clone/core-world/World';
import Year from '@civ-clone/core-game-year/Rules/Year';
import { expect } from 'chai';

class Random extends Generator {
  async generate(): Promise<Terrain[]> {
    return Array.from(
      { length: this.height() * this.width() },
      (): Terrain => new Meadow()
    );
  }
}

describe('scenarioRules', (): void => {
  it('names its rules after the scenario', (): void => {
    const game = new Game();

    game.rules.register(...scenarioRules(scenario(), game));

    expect(scenarioRuleIds('test-scenario')).eql({
      pickGenerator: 'test-scenario:world-generator/pick',
      pickStartTile: 'test-scenario:player/pick-start-tile',
      year: 'test-scenario:turn/year',
      lastYear: 'test-scenario:turn/end/last-year',
    });

    Object.values(scenarioRuleIds('test-scenario')).forEach(
      (id) => expect(game.rules.getById(id), id).not.null
    );
  });

  it('refuses a scenario that cannot be played, before making a rule', (): void => {
    const bad = scenario();

    bad.seats[0].start = { x: 0, y: 0 };

    expect(() => scenarioRules(bad, new Game())).throw(
      ScenarioError,
      /the start of Wei is at 0,0, which is Deep and not land/
    );
  });

  describe('the map', (): void => {
    it('is picked ahead of a rule set’s own generator, which still answers', async (): Promise<void> => {
      const game = new Game();
      let asked = 0;

      // A rule set's rule, registered first and at the usual priority, as civ1-world's is.
      game.rules.register(
        new PickGenerator(
          new Effect((): typeof Generator => {
            asked++;

            return Random;
          })
        ),
        ...scenarioRules(scenario(), game)
      );

      const answers = game.rules.process(PickGenerator);

      expect(answers).length(2);
      expect(answers[1]).equal(Random);
      expect(asked).equal(1);

      const world = await buildWorld(game, {
        height: 40,
        width: 60,
        topologyId: 'square',
      });

      expect(world.generatorId()).equal('test-scenario-map');
      expect([world.width(), world.height()]).eql([8, 6]);
      expect(world.topologyId()).equal('hex-odd-r');
    });
  });

  describe('start tiles', (): void => {
    // A rule set's own pick: always the same tile, so its answer is known.
    const withRuleSetPick = async () => {
      const set = await setUp(),
        elsewhere = set.world.get(4, 4);

      set.game.rules.register(
        new PickStartTile(new Effect((): Tile => elsewhere))
      );

      return { ...set, elsewhere };
    };

    it('gives each seat its own, ahead of the rule set’s pick', async (): Promise<void> => {
      const { elsewhere, game, players, world } = await withRuleSetPick(),
        picked = players.map((player: Player): Tile[] =>
          game.rules.process(PickStartTile, world, player, [])
        );

      expect(picked.map(([first]) => [first.x(), first.y()])).eql([
        [1, 1],
        [1, 4],
        [6, 2],
      ]);

      // The rule set's still answers, second.
      picked.forEach((answers) => expect(answers).eql([answers[0], elsewhere]));
    });

    it('leaves a player with no seat to the rule set', async (): Promise<void> => {
      const { elsewhere, game, world } = await withRuleSetPick();

      expect(game.rules.process(PickStartTile, world, seat(game, Yan), [])).eql(
        [elsewhere]
      );
    });

    it('leaves a player that has no civilization yet to the rule set', async (): Promise<void> => {
      const { elsewhere, game, world } = await withRuleSetPick();

      expect(
        game.rules.process(PickStartTile, world, seat(game, null), [])
      ).eql([elsewhere]);
    });

    it('goes by the civilization’s own class, not one that extends it', async (): Promise<void> => {
      class LaterWei extends Wei {}

      const { elsewhere, game, world } = await withRuleSetPick();

      expect(
        game.rules.process(PickStartTile, world, seat(game, LaterWei), [])
      ).eql([elsewhere]);
    });

    it('leaves a world that is not the scenario’s map alone', async (): Promise<void> => {
      const { elsewhere, game, players } = await withRuleSetPick(),
        other = await new World(
          new Elsewhere(6, 8),
          game.rules,
          game.landMasses
        ).build();

      expect(game.rules.process(PickStartTile, other, players[0], [])).eql([
        elsewhere,
      ]);
    });
  });

  describe('the calendar', (): void => {
    it('counts from the first year at turn 1', (): void => {
      const calendar = { firstYear: -200, yearsPerTurn: 5 };

      expect(yearOf(calendar, 1)).equal(-200);
      expect(yearOf(calendar, 2)).equal(-195);
      expect(yearOf(calendar, 41)).equal(0);
    });

    it('is the first year before the first turn, and never one before it', (): void => {
      const calendar = { firstYear: 194, yearsPerTurn: 2 },
        game = new Game();

      expect(yearOf(calendar, 0)).equal(194);
      expect(yearOf(calendar, -3)).equal(194);

      game.rules.register(...scenarioRules(scenario(), game));

      // A game counts turn 0 while it is set up.
      expect(game.turn.value()).equal(0);
      expect(game.year.value()).equal(194);
    });

    it('is the game’s year, ahead of a rule set’s own', (): void => {
      const game = new Game();

      game.rules.register(
        new Year(new Effect((turn: number): number => turn * 20 - 4020)),
        ...scenarioRules(scenario(), game)
      );

      expect(game.year.value(1)).equal(194);
      expect(game.year.value(2)).equal(196);
      expect(game.year.value(4)).equal(200);

      game.turn.increment();

      expect(game.year.value()).equal(194);
    });

    it('is left to the rule set by a scenario with no calendar', (): void => {
      const game = new Game(),
        { calendar, ...without } = scenario();

      game.rules.register(
        new Year(new Effect((turn: number): number => turn * 20 - 4020)),
        ...scenarioRules(without, game)
      );

      expect(game.year.value(1)).equal(-4000);
      expect(game.rules.get(End)).eql([]);
      expect(game.rules.getById(scenarioRuleIds(without.id).year)).null;
    });

    it('ends it for the calendar’s own reason, where it gives one', (): void => {
      const game = new Game(),
        described = scenario();

      described.calendar!.lastYearReason = 'han-restored';

      game.rules.register(...scenarioRules(described, game));

      [1, 2, 3, 4].forEach((): void => {
        game.turn.increment();
        game.rules.process(End, game.turn);
      });

      expect(game.gameResult.get()?.reason()).equal('han-restored');
      expect(game.gameResult.get()?.winner()).null;
    });

    it('refuses a reason that is not lower-case words joined by hyphens', (): void => {
      const problemsWith = (lastYearReason: any): string[] => {
        const described = scenario();

        described.calendar!.lastYearReason = lastYearReason;

        return checkScenario(described);
      };

      ['unified', 'han-restored', 'a-b-c'].forEach((reason: string): void => {
        expect(problemsWith(reason), reason).eql([]);
      });

      expect(problemsWith('')).eql([
        "the calendar's reason for ending is empty",
      ]);
      // A game that ran to its end is not one whose opening was refused.
      expect(problemsWith(REFUSED_REASON)).eql([
        "the calendar's reason for ending is 'scenario-refused', which is the reason of a game whose opening was refused",
      ]);

      const endless = scenario();

      delete endless.calendar!.lastYear;
      expect(checkScenario(endless)).eql([]);

      endless.calendar!.lastYearReason = 'han-restored';
      expect(checkScenario(endless)).eql([
        'the calendar has a reason for ending, and no last year to end in',
      ]);

      [
        'Han',
        'han restored',
        'han_restored',
        '-han',
        'han-',
        'han--restored',
        'han.title',
        'year-280',
        7,
        null,
      ].forEach((reason: unknown): void => {
        expect(problemsWith(reason), String(reason)).eql([
          `the calendar's reason for ending is ${reason}, and not lower-case words joined by hyphens`,
        ]);
      });

      const game = new Game(),
        described = scenario();

      described.calendar!.lastYearReason = 'Han Restored';

      expect(() => scenarioRules(described, game)).throw(ScenarioError);
    });

    it('ends the game with the turn that reaches the last year, once, with no winner', (): void => {
      const game = new Game();

      game.rules.register(...scenarioRules(scenario(), game));

      // Turns 1 to 3 are 194, 196 and 198.
      [1, 2, 3].forEach((): void => {
        game.turn.increment();
        game.rules.process(End, game.turn);

        expect(game.gameResult.get()).null;
      });

      game.turn.increment();
      game.rules.process(End, game.turn);

      const result = game.gameResult.get();

      expect(result?.reason()).equal(LAST_YEAR_REASON);
      // A reason of its own, and not Civilization's for its end date: a host would say that in Civilization's words.
      expect(LAST_YEAR_REASON).equal('scenario-ended');
      expect(result?.winner()).null;
      expect(result?.turn()).equal(4);

      game.turn.increment();
      game.rules.process(End, game.turn);

      expect(game.gameResult.get()).equal(result);
    });

    it('never ends a game whose calendar has no last year', (): void => {
      const game = new Game(),
        open = scenario();

      open.calendar = { firstYear: 194, yearsPerTurn: 1 };

      game.rules.register(...scenarioRules(open, game));

      expect(game.rules.get(End)).eql([]);
      expect(game.year.value(1)).equal(194);
    });
  });
});
