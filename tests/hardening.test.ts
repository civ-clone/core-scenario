import {
  MAX_CITY_SIZE,
  ScenarioError,
  assertScenario,
  capitalOf,
  checkMap,
  checkScenario,
} from '../checks';
import { OpeningCity, Scenario, Seat, seatOf } from '../Scenario';
import { census, glueStub, scenario, setUp } from './lib/setUp';
import { checkOpening, placeOpening } from '../placeOpening';
import City from '@civ-clone/core-city/City';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import { expect } from 'chai';
import fixedMap from '../fixedMap';
import scenarioRules from '../scenarioRules';

const problemsWith = (change: (scenario: Scenario) => void): string[] => {
  const changed = scenario();

  change(changed);

  return checkScenario(changed);
};

// A list with a gap in it, as `[a, , b]` is: the gap is no entry at all, and `find` visits it as `undefined`.
const gapped = <T>(...entries: (T | null)[]): T[] => {
  const list: T[] = [];

  entries.forEach((entry: T | null, index: number): void => {
    if (entry !== null) {
      list[index] = entry;
    }
  });

  list.length = entries.length;

  return list;
};

describe('a list with a gap in it', (): void => {
  it('is refused, each gap as what should be there', (): void => {
    expect(
      problemsWith((bad) => {
        const [wei, shu, wu] = bad.seats;

        bad.seats = gapped<Seat>(wei, null, shu, wu);
      })
    ).eql(['seat 1 is not a description']);

    expect(
      problemsWith(
        (bad) => (bad.seats[1].cities = gapped(null, bad.seats[1].cities![0]))
      )
    ).eql(['city 0 of Shu is not a description']);

    expect(
      problemsWith(
        (bad) => (bad.seats[1].units = gapped(null, bad.seats[1].units![0]))
      )
    ).eql(['unit 0 of Shu is not a description']);

    expect(
      problemsWith((bad) => (bad.relations = gapped(null, ...bad.relations!)))
    ).eql(['relation 0 is not between two seats']);

    expect(
      problemsWith(
        (bad) => (bad.seats[1].leaders = gapped(null, bad.seats[1].leaders[0]))
      )
    ).eql(['a leader of Shu is not a class']);
  });

  it('throws a ScenarioError from everything that takes a scenario, and nothing else', async (): Promise<void> => {
    const { game, players, world } = await setUp(),
      bad = scenario(),
      [wei, shu, wu] = bad.seats;

    bad.seats = gapped<Seat>(wei, null, shu, wu);
    bad.seats[2].cities = gapped(null, shu.cities![0]);

    const before = census(game);

    expect(() => assertScenario(bad)).throw(ScenarioError);
    expect(() => scenarioRules(bad, game)).throw(ScenarioError);
    expect(checkOpening(bad, game, world, players)).eql(checkScenario(bad));
    expect(() => placeOpening(bad, game, world, players, glueStub().glue))
      .throw(ScenarioError)
      .with.property('changed', false);
    expect(census(game)).eql(before);
  });

  it('is nothing to seatOf or capitalOf, which find what is there', async (): Promise<void> => {
    const { players } = await setUp(),
      bad = scenario(),
      [wei, shu, wu] = bad.seats;

    bad.seats = gapped<Seat>(null, wei, null, shu, wu);

    expect(players.map((player: Player) => seatOf(bad, player))).eql([
      wei,
      shu,
      wu,
    ]);
    expect(seatOf({ ...bad, seats: undefined as any }, players[0])).undefined;

    expect(
      capitalOf({ ...shu, cities: gapped(null, shu.cities![0]) })?.name
    ).equal('Chengdu');
    expect(
      capitalOf({ ...wei, cities: gapped(null, ...wei.cities!) })?.name
    ).equal('Luoyang');
    expect(capitalOf({ ...shu, cities: gapped<OpeningCity>(null, null) }))
      .undefined;
    expect(capitalOf({ ...shu, cities: 'none' as any })).undefined;
  });
});

describe('a city’s size', (): void => {
  it(`is at most ${MAX_CITY_SIZE}`, async (): Promise<void> => {
    expect(MAX_CITY_SIZE).equal(50);
    expect(
      problemsWith((bad) => (bad.seats[0].cities![0].size = MAX_CITY_SIZE))
    ).eql([]);

    [MAX_CITY_SIZE + 1, 1e308, Infinity].forEach((size: number): void => {
      expect(problemsWith((bad) => (bad.seats[0].cities![0].size = size))).eql([
        `Wei's city 'Xuchang' has a size of ${size}, which is not a whole number from 1 to 50`,
      ]);
    });

    // Refused before a city is grown at all, so the loop that grows one is never asked to count so far.
    const { game, players, world } = await setUp(),
      bad = scenario(),
      before = census(game);

    bad.seats[0].cities![0].size = 1e308;

    expect(() => placeOpening(bad, game, world, players, glueStub().glue))
      .throw(ScenarioError, /has a size of 1e\+308/)
      .with.property('changed', false);
    expect(census(game)).eql(before);
  });
});

describe('a map that cannot be put into words', (): void => {
  const unreadable: [string, (map: any) => void][] = [
    ['a symbol for a width', (map) => (map.width = Symbol('wide'))],
    ['a symbol for a height', (map) => (map.height = Symbol('tall'))],
    [
      'a width with no way to be a string',
      (map) => (map.width = Object.create(null)),
    ],
    [
      'a height with no way to be a string',
      (map) => (map.height = Object.create(null)),
    ],
    ['a symbol for `wrap.x`', (map) => (map.wrap = { x: Symbol('no') })],
    [
      'a `wrap.y` with no way to be a string',
      (map) => (map.wrap = { y: Object.create(null) }),
    ],
    [
      'an id with no way to be a string',
      (map) => (map.id = Object.create(null)),
    ],
  ];

  unreadable.forEach(([what, change]): void => {
    it(`is refused with a ScenarioError: ${what}`, (): void => {
      const { map } = scenario();

      change(map);

      expect(() => checkMap(map)).not.throw();
      expect(checkMap(map)).not.eql([]);
      checkMap(map).forEach((problem: string) => expect(problem).a('string'));
      expect(() => fixedMap(map)).throw(ScenarioError);
      expect(() => checkScenario({ ...scenario(), map })).not.throw();
      expect(() => assertScenario({ ...scenario(), map })).throw(ScenarioError);
    });
  });

  it('says a `wrap.x` that is a symbol as that', (): void => {
    expect(
      checkMap({ ...scenario().map, wrap: { x: Symbol('no') as any } })
    ).eql(["the map's `wrap.x` is Symbol(no), and not true or false"]);
  });
});

describe('fixedMap’s refusal', (): void => {
  it('names the map, which is what it was given, and not a scenario', (): void => {
    expect(() => fixedMap({ ...scenario().map, height: 5 })).throw(
      ScenarioError,
      /^The map 'test-scenario-map' can't be used:\n- /
    );
    expect(() => assertScenario({ ...scenario(), seats: [] })).throw(
      ScenarioError,
      /^The scenario 'test-scenario' can't be used:\n- /
    );
  });
});

describe('a part of a description of the wrong kind', (): void => {
  it('is refused: a `wrap` that is a list', (): void => {
    expect(checkMap({ ...scenario().map, wrap: [] as any })).eql([
      "the map's `wrap` is not a description",
    ]);
    expect(checkMap({ ...scenario().map, wrap: [false, false] as any })).eql([
      "the map's `wrap` is not a description",
    ]);
    expect(() => fixedMap({ ...scenario().map, wrap: [] as any })).throw(
      ScenarioError
    );
  });

  it('is refused: a `capital` that is not true or false', (): void => {
    expect(
      problemsWith((bad) => (bad.seats[0].cities![0].capital = 'yes' as any))
    ).eql([
      "Wei's city 'Xuchang' has a `capital` of yes, and not true or false",
    ]);
    expect(
      problemsWith((bad) => (bad.seats[0].cities![0].capital = 1 as any))
    ).eql(["Wei's city 'Xuchang' has a `capital` of 1, and not true or false"]);
    expect(
      problemsWith((bad) => (bad.seats[0].cities![0].capital = false))
    ).eql([]);
  });

  it('is refused: a `choosable` that is not true or false', (): void => {
    expect(problemsWith((bad) => (bad.seats[2].choosable = 'no' as any))).eql([
      'Wu has a `choosable` of no, and not true or false',
    ]);
    expect(
      problemsWith((bad) => delete (bad.seats[2] as Partial<Seat>).choosable)
    ).eql(['Wu has a `choosable` of undefined, and not true or false']);
  });

  it('is refused: a last year that is not a number', (): void => {
    expect(problemsWith((bad) => (bad.calendar!.lastYear = '280' as any))).eql([
      "the calendar's last year is 280, and not a number",
    ]);
    expect(problemsWith((bad) => (bad.calendar!.lastYear = NaN))).eql([
      "the calendar's last year is NaN, and not a number",
    ]);
    expect(problemsWith((bad) => (bad.calendar!.lastYear = null as any))).eql([
      "the calendar's last year is null, and not a number",
    ]);
    expect(problemsWith((bad) => delete bad.calendar!.lastYear)).eql([]);
  });
});

describe('the land a city’s player is shown', (): void => {
  it('has its yields worked out afresh for that player, as a tile a unit reveals has', async (): Promise<void> => {
    const {
        game,
        founded,
        players,
        scenario: described,
        world,
      } = await setUp(),
      cleared = new Map<Player | null, Set<Tile>>(),
      clearYieldCache = Tile.prototype.clearYieldCache;

    Tile.prototype.clearYieldCache = function (
      this: Tile,
      player: Player | null = null
    ): void {
      cleared.set(player, (cleared.get(player) ?? new Set()).add(this));

      clearYieldCache.call(this, player);
    };

    try {
      placeOpening(described, game, world, players, glueStub().glue);
    } finally {
      Tile.prototype.clearYieldCache = clearYieldCache;
    }

    expect(founded).length(3);

    founded.forEach((city: City): void =>
      [city.tile(), ...city.tile().getNeighbours()].forEach(
        (tile: Tile) =>
          expect(cleared.get(city.player())?.has(tile), city.name()).true
      )
    );

    // For the city's own player alone: Wu has no city, and was shown nothing.
    expect(cleared.has(players[2])).false;
  });
});
