import {
  ARRIVED_EVENT,
  ArrivalCome,
  arrivalsCome,
  arrivalRuleId,
  checkScenario,
  daysPerTurn,
  yearOf,
  yearOfDate,
} from '../index';
import City from '@civ-clone/core-city/City';
import { Arrival } from '../Scenario';
import Player from '@civ-clone/core-player/Player';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import Unit from '@civ-clone/core-unit/Unit';
import { Junk, Shu, Spearman, Wei, Yan, scenario, setUp } from './lib/setUp';
import { expect } from 'chai';
import { save } from '@civ-clone/core-save-game/save';
import scenarioRules from '../scenarioRules';
import End from '@civ-clone/core-turn-based-game/Rules/End';
import Game from '@civ-clone/core-game/Game';

const RESERVE: Arrival = {
    id: 'the-reserve',
    civilization: Wei,
    turn: 3,
    units: [
      { type: Spearman, at: { x: 2, y: 1 }, count: 2 },
      { type: Junk, at: { x: 0, y: 1 } },
    ],
  },
  playing = async (arrivals: Arrival[] = [RESERVE]) => {
    const set = await setUp({ ...scenario(), arrivals }),
      told: [Player, string, Unit[]][] = [];

    // As a game in play has: Wu's own, out of everyone's way.
    new Spearman(null, set.players[2], set.world.get(6, 2), set.game.rules);
    set.game.engine.on(ARRIVED_EVENT, (player, id, units) => {
      told.push([player, id, units]);
    });

    return {
      ...set,
      told,
      turn: (): void => {
        set.game.turn.increment();
        set.players.forEach((player: Player) =>
          set.game.rules.process(TurnStart, player)
        );
      },
      places: (player: Player): string[] =>
        set.game.units
          .getByPlayer(player)
          .map(
            (unit) =>
              `${unit.constructor.name} ${unit.tile().x()},${unit.tile().y()}`
          ),
    };
  };

describe('arrivals', (): void => {
  it('come once, in their turn, for their seat alone, and are told of', async (): Promise<void> => {
    const { places, players, told, turn } = await playing(),
      [wei, shu] = players;

    turn();
    turn();

    expect(places(wei)).eql([]);

    turn();

    expect(places(wei)).eql(['Spearman 2,1', 'Spearman 2,1', 'Junk 0,1']);
    expect(places(shu)).eql([]);
    expect(
      told.map(([player, id, units]) => [player === wei, id, units.length])
    ).eql([[true, 'the-reserve', 3]]);

    turn();

    expect(places(wei)).length(3);
  });

  it('stand on the nearest tile of the same kind when someone else is in the way', async (): Promise<void> => {
    const { game, places, players, turn, world } = await playing(),
      [wei, shu] = players;

    new Spearman(null, shu, world.get(2, 1), game.rules);
    turn();
    turn();
    turn();

    const [first, second, junk] = places(wei);

    expect(first).equal(second);
    expect(first).not.equal('Spearman 2,1');
    expect(junk).equal('Junk 0,1');

    const tile = game.units.getByPlayer(wei)[0].tile();

    expect(tile.isLand()).true;
    expect(world.get(2, 1).getNeighbours().includes(tile)).true;
  });

  it('come once even if the same turn is started again, as a host may after a load', async (): Promise<void> => {
    const { game, places, players, turn } = await playing();

    turn();
    turn();
    turn();
    game.rules.process(TurnStart, players[0]);

    expect(places(players[0])).length(3);
    expect(game.classes.get('ArrivalCome')).equal(ArrivalCome);
    expect(
      game
        .extension(arrivalsCome)
        .entries()
        .map((come) => come.arrival())
    ).eql(['the-reserve']);

    game.engine.registerPlugins({ '@civ-clone/core-scenario': 'test' });

    // Loaded, a game has the record and nothing else to go by.
    const file = JSON.parse(
      JSON.stringify(save(game, { name: 'test', createdAt: 0 }))
    );

    expect(JSON.stringify(file)).contain('the-reserve');
  });

  it('bring ships bound for a port that has fallen to the water by it', async (): Promise<void> => {
    const port = { x: 1, y: 1 },
      { game, players, turn, world } = await playing([
        { ...RESERVE, over: 'water', units: [{ type: Junk, at: port }] },
      ]),
      [wei, shu] = players;

    new City(shu, world.get(1, 1), 'Luoyang', game.rules, game.workedTiles);
    turn();
    turn();
    turn();

    const [junk] = game.units.getByPlayer(wei);

    expect(junk.tile().isWater()).true;
    expect(junk.tile().getNeighbours().includes(world.get(1, 1))).true;
  });

  it('don’t come for a player who is out of the game', async (): Promise<void> => {
    const { game, players, told, turn } = await playing();

    game.players.unregister(players[0]);
    turn();
    turn();
    turn();

    expect(told).eql([]);
  });

  it('are rules with ids', async (): Promise<void> => {
    const { game } = await playing();

    expect(arrivalRuleId('test-scenario', RESERVE)).equal(
      'test-scenario:player/turn-start/arrival/the-reserve'
    );
    expect(game.rules.getById(arrivalRuleId('test-scenario', RESERVE))).not
      .null;
  });

  it('are checked', (): void => {
    const problems = (...arrivals: unknown[]): string[] =>
      checkScenario({ ...scenario(), arrivals } as any);

    expect(problems(RESERVE)).eql([]);
    expect(problems(RESERVE, { ...RESERVE, civilization: Shu })).eql([
      "more than one arrival is 'the-reserve'",
    ]);
    expect(
      problems(
        { ...RESERVE, id: 'The reserve' },
        { ...RESERVE, civilization: Yan, turn: 1, units: [] },
        undefined
      )
    ).eql([
      'arrival 0 needs an id of lower-case words and digits joined by hyphens',
      "the arrival 'the-reserve' is of Yan, which has no seat",
      "the arrival 'the-reserve' is in turn 1, and not a whole number from 2",
      "the arrival 'the-reserve' has no units",
      'arrival 2 is not a description',
    ]);
    expect(
      problems({
        ...RESERVE,
        units: [{ type: Spearman, at: { x: 90, y: 1 }, count: 0 }],
      })
    ).eql([
      "a Spearman of the arrival 'the-reserve' is at 90,1, which is off the map",
      "a Spearman of the arrival 'the-reserve' has a count of 0, which is not a whole number from 1 to 50",
    ]);
  });
});

describe('dates', (): void => {
  it('are years with a fraction, by the Julian calendar', (): void => {
    expect(yearOfDate({ year: 1066, month: 1, day: 1 })).equal(1066);
    expect(yearOfDate({ year: 1066, month: 7, day: 2, hour: 12 })).equal(
      1066.5
    );
    // 1100 is a leap year there, and not on ours.
    expect(yearOfDate({ year: 1100, month: 3, day: 1 })).closeTo(
      1100 + 60 / 366,
      1e-9
    );
  });

  it('refuses a day there isn’t', (): void => {
    [
      { year: 1066, month: 2, day: 29 },
      { year: 1066, month: 13, day: 1 },
      { year: 1066, month: 0, day: 1 },
      { year: 1066, month: 1, day: 1, hour: 24 },
      { year: 0, month: 1, day: 1 },
    ].forEach((date) => expect(() => yearOfDate(date)).throw(RangeError));
  });

  it('end a game in the turn that is the last day, however the fractions round', (): void => {
    // Eight one-day turns from 14 October add up to a hair under 22 October.
    const calendar = {
        firstYear: yearOfDate({ year: 1066, month: 10, day: 14 }),
        yearsPerTurn: daysPerTurn(1, 1066),
        lastYear: yearOfDate({ year: 1066, month: 10, day: 22 }),
      },
      game = new Game();

    expect(yearOf(calendar, 9)).below(calendar.lastYear);
    game.rules.register(...scenarioRules({ ...scenario(), calendar }, game));

    for (let turn = 1; turn <= 9; turn++) {
      expect(game.gameResult.get(), String(turn)).null;
      game.turn.increment();
      game.rules.process(End, game.turn);
    }

    expect(game.gameResult.get()).not.null;
  });

  it('make a calendar of hours, whose turns are where they should be', (): void => {
    const calendar = {
      firstYear: yearOfDate({ year: 1066, month: 10, day: 14, hour: 9 }),
      yearsPerTurn: daysPerTurn(1 / 48, 1066),
    };

    // Half an hour a turn from nine: the seventeenth is five in the afternoon.
    expect(yearOf(calendar, 17)).closeTo(
      yearOfDate({ year: 1066, month: 10, day: 14, hour: 17 }),
      1e-8
    );
  });
});
