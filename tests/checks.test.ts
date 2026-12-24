import {
  Bronze,
  CaoCao,
  Deep,
  LiuBei,
  Meadow,
  Shu,
  Spearman,
  Wei,
  Yan,
  scenario,
} from './lib/setUp';
import {
  ScenarioError,
  assertScenario,
  capitalOf,
  checkScenario,
  terrainAt,
} from '../checks';
import Advance from '@civ-clone/core-science/Advance';
import { Scenario } from '../Scenario';
import Unit from '@civ-clone/core-unit/Unit';
import { expect } from 'chai';

// What `checkScenario` says of the test scenario once `change` has been made to it.
const problemsWith = (change: (scenario: Scenario) => void): string[] => {
  const changed = scenario();

  change(changed);

  return checkScenario(changed);
};

describe('checkScenario', (): void => {
  it('finds nothing wrong with a scenario that can be played', (): void => {
    expect(checkScenario(scenario())).eql([]);
    expect(() => assertScenario(scenario())).not.throw();
  });

  it('finds a scenario or a map with no id', (): void => {
    expect(problemsWith((bad) => (bad.id = ''))).eql([
      'the scenario has no id',
    ]);
    expect(problemsWith((bad) => (bad.map.id = ''))).eql(['the map has no id']);
  });

  it('finds what is wrong with the map', (): void => {
    expect(
      problemsWith(
        (bad) =>
          (bad.map.terrain = bad.map.terrain.replace('.MRMM.M.', '.MRMM.M'))
      )
    ).eql(['row 2 of the map has 7 tiles, and its width is 8']);
  });

  it('finds a scenario with no seats', (): void => {
    expect(
      problemsWith((bad) => {
        bad.seats = [];
        bad.relations = [];
      })
    ).eql(['the scenario has no seats']);
  });

  it('finds a civilization with two seats', (): void => {
    expect(
      problemsWith(
        (bad) =>
          (bad.seats[2] = {
            ...bad.seats[2],
            civilization: Wei,
            leaders: [CaoCao],
          })
      )
    ).include('Wei has more than one seat');
  });

  it('finds a seat with no leader, or with another civilization’s', (): void => {
    expect(problemsWith((bad) => (bad.seats[0].leaders = []))).eql([
      'Wei has no leader',
    ]);
    expect(problemsWith((bad) => bad.seats[0].leaders.push(LiuBei))).eql([
      "LiuBei is listed as a leader of Wei, and isn't one",
    ]);
  });

  it('finds a start tile off the map or in the sea', (): void => {
    expect(problemsWith((bad) => (bad.seats[2].start = { x: 8, y: 2 }))).eql([
      'the start of Wu is at 8,2, which is off the map',
    ]);
    expect(problemsWith((bad) => (bad.seats[2].start = { x: 6, y: -1 }))).eql([
      'the start of Wu is at 6,-1, which is off the map',
    ]);
    expect(problemsWith((bad) => (bad.seats[2].start = { x: 1.5, y: 2 }))).eql([
      'the start of Wu is at 1.5,2, which is off the map',
    ]);
    expect(problemsWith((bad) => (bad.seats[2].start = { x: 5, y: 2 }))).eql([
      'the start of Wu is at 5,2, which is Deep and not land',
    ]);
  });

  it('finds a city off the map, in the sea, or where another is', (): void => {
    expect(
      problemsWith((bad) => (bad.seats[1].cities![0].at = { x: 1, y: 6 }))
    ).eql(["Shu's city 'Chengdu' is at 1,6, which is off the map"]);
    expect(
      problemsWith((bad) => (bad.seats[1].cities![0].at = { x: 0, y: 0 }))
    ).eql(["Shu's city 'Chengdu' is at 0,0, which is Deep and not land"]);
    expect(
      problemsWith((bad) => (bad.seats[1].cities![0].at = { x: 3, y: 3 }))
    ).eql(['more than one city is at 3,3']);
  });

  it('finds two cities of one name, whatever its case, and a city with none', (): void => {
    expect(
      problemsWith((bad) => (bad.seats[1].cities![0].name = 'LUOYANG'))
    ).eql(["more than one city is named 'LUOYANG'"]);
    expect(problemsWith((bad) => (bad.seats[1].cities![0].name = ' '))).eql([
      'a city of Shu at 1,4 has no name',
    ]);
  });

  it('finds a seat with two capitals, and a city of no size', (): void => {
    expect(problemsWith((bad) => (bad.seats[0].cities![0].capital = true))).eql(
      ['Wei has more than one capital']
    );
    expect(problemsWith((bad) => (bad.seats[0].cities![0].size = 0))).eql([
      "Wei's city 'Xuchang' has a size of 0",
    ]);
  });

  it('finds a unit off the map, but lets one stand in the sea', (): void => {
    expect(
      problemsWith((bad) => (bad.seats[0].units![1].at = { x: -1, y: 1 }))
    ).eql(['a Junk of Wei is at -1,1, which is off the map']);
    expect(problemsWith((bad) => (bad.seats[0].units![1].count = 0))).eql([
      'a Junk of Wei has a count of 0',
    ]);
  });

  it('finds a treasury below nothing', (): void => {
    expect(problemsWith((bad) => (bad.seats[0].gold = -1))).eql([
      'Wei has -1 gold',
    ]);
  });

  it('finds a relation with a civilization that has no seat, with itself, or given twice', (): void => {
    expect(
      problemsWith((bad) => bad.relations!.push({ between: [Wei, Yan] }))
    ).eql(['the relation between Wei and Yan names Yan, which has no seat']);
    expect(
      problemsWith((bad) => bad.relations!.push({ between: [Wei, Wei] }))
    ).eql(['the relation between Wei and Wei is between a seat and itself']);
    expect(
      problemsWith((bad) =>
        bad.relations!.push({ between: [Shu, Wei], treaty: 'peace' })
      )
    ).eql(['the relation between Shu and Wei is given more than once']);
  });

  it('finds a calendar that stands still, or ends before it begins', (): void => {
    expect(
      problemsWith(
        (bad) => (bad.calendar = { firstYear: 194, yearsPerTurn: 0 })
      )
    ).eql(['the calendar has 0 years to a turn']);
    expect(
      problemsWith(
        (bad) =>
          (bad.calendar = { firstYear: 194, yearsPerTurn: 1, lastYear: 190 })
      )
    ).eql(["the calendar's last year, 190, is before its first, 194"]);
  });

  it('finds two classes of one name, whatever kind each is', (): void => {
    // An advance named as the scenario's unit is: a save would take one for the other.
    const Clash = { Spearman: class extends Advance {} }.Spearman;

    expect(Clash.name).equal('Spearman');
    expect(Clash).not.equal(Spearman);
    expect(problemsWith((bad) => bad.seats[1].advances!.push(Clash))).eql([
      "two different classes are named 'Spearman'",
    ]);

    // The same class named twice is no clash.
    expect(problemsWith((bad) => (bad.seats[2].advances = [Bronze]))).eql([]);
  });

  it('finds a class with no name, and something that is no class', (): void => {
    const nameless = [class extends Unit {}][0];

    expect(nameless.name).equal('');
    expect(
      problemsWith(
        (bad) => (bad.seats[2].units = [{ type: nameless, at: { x: 6, y: 2 } }])
      )
    ).eql(['the type of a unit of Wu is a class with no name of its own']);
    expect(
      problemsWith((bad) => (bad.seats[1].advances = [undefined as any]))
    ).eql(['an advance of Shu is not a class']);
  });

  it('finds every problem, not only the first', (): void => {
    const problems = problemsWith((bad) => {
      bad.seats[0].start = { x: 0, y: 0 };
      bad.seats[1].leaders = [];
      bad.seats[1].cities![0].name = 'Xuchang';
    });

    expect(problems).length(3);

    const bad = scenario();

    bad.seats[0].start = { x: 0, y: 0 };
    bad.seats[1].leaders = [];

    expect(() => assertScenario(bad))
      .throw(ScenarioError, /can't be used:\n- .*\n- Shu has no leader/)
      .with.property('problems')
      .length(2);
  });
});

describe('terrainAt', (): void => {
  it('is the legend’s terrain for the letter there, or null', (): void => {
    const { map } = scenario();

    expect(terrainAt(map, { x: 1, y: 1 })).equal(Meadow);
    expect(terrainAt(map, { x: 7, y: 5 })).equal(Deep);
    expect(terrainAt(map, { x: 8, y: 5 })).null;
  });
});

describe('capitalOf', (): void => {
  it('is the city marked, or the first listed, or none', (): void => {
    const [wei, shu, wu] = scenario().seats;

    expect(capitalOf(wei)?.name).equal('Luoyang');
    expect(capitalOf(shu)?.name).equal('Chengdu');
    expect(capitalOf(wu)).undefined;
  });
});
