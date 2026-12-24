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
      "Wei's city 'Xuchang' has a size of 0, which is not a whole number from 1 to 50",
    ]);
  });

  it('finds a unit off the map, but lets one stand in the sea', (): void => {
    expect(
      problemsWith((bad) => (bad.seats[0].units![1].at = { x: -1, y: 1 }))
    ).eql(['a Junk of Wei is at -1,1, which is off the map']);
    expect(problemsWith((bad) => (bad.seats[0].units![1].count = 0))).eql([
      'a Junk of Wei has a count of 0, which is not a whole number from 1 to 50',
    ]);
  });

  it('finds a treasury below nothing', (): void => {
    expect(problemsWith((bad) => (bad.seats[0].gold = -1))).eql([
      'Wei has -1 gold, which is not a whole number of 0 or more',
    ]);
    expect(problemsWith((bad) => (bad.seats[0].gold = 0.5))).eql([
      'Wei has 0.5 gold, which is not a whole number of 0 or more',
    ]);
    expect(problemsWith((bad) => (bad.seats[0].gold = 0))).eql([]);
  });

  it('finds a count that is not a whole number from 1 to 50', (): void => {
    [0, -2, 1.5, 51, NaN, '3' as any].forEach((count) =>
      expect(
        problemsWith((bad) => (bad.seats[0].units![0].count = count)),
        String(count)
      ).eql([
        `a Spearman of Wei has a count of ${count}, which is not a whole number from 1 to 50`,
      ])
    );
    expect(problemsWith((bad) => (bad.seats[0].units![0].count = 50))).eql([]);
  });

  it('finds a tile two seats claim, as a start, a city or where a unit stands', (): void => {
    // Two seats start on one tile.
    expect(problemsWith((bad) => (bad.seats[2].start = { x: 1, y: 4 }))).eql([
      'the start of Wu is at 1,4, where the start of Shu is',
    ]);
    // A seat starts on another's city.
    expect(problemsWith((bad) => (bad.seats[2].start = { x: 3, y: 3 }))).eql([
      "the start of Wu is at 3,3, where Wei's city 'Xuchang' is",
    ]);
    // A seat's city is on another's start.
    expect(
      problemsWith((bad) => (bad.seats[1].cities![0].at = { x: 6, y: 2 }))
    ).eql(["the start of Wu is at 6,2, where Shu's city 'Chengdu' is"]);
    // A unit stands on another seat's city, and on another seat's start.
    expect(
      problemsWith((bad) => (bad.seats[1].units![0].at = { x: 3, y: 3 }))
    ).eql(["a Spearman of Shu is at 3,3, where Wei's city 'Xuchang' is"]);
    expect(
      problemsWith((bad) => (bad.seats[1].units![0].at = { x: 6, y: 2 }))
    ).eql(['the start of Wu is at 6,2, where a Spearman of Shu is']);
    // Two seats' units stand on one tile.
    expect(
      problemsWith((bad) => (bad.seats[1].units![0].at = { x: 0, y: 1 }))
    ).eql(['a Spearman of Shu is at 0,1, where a Junk of Wei is']);
  });

  it('lets a seat have its own start, city and units on one tile', (): void => {
    // As the test scenario has them: Wei starts at 1,1, where Luoyang and two Spearmen are.
    expect(checkScenario(scenario())).eql([]);
    expect(
      problemsWith((bad) => (bad.seats[0].units![1].at = { x: 3, y: 3 }))
    ).eql([]);
  });

  it('says what is wrong with a description that is not one, and never throws', (): void => {
    const broken = (change: (bad: any) => void): string[] =>
      problemsWith(change as (bad: Scenario) => void);

    expect(checkScenario(undefined as any)).eql([
      'the scenario is not a description',
    ]);
    expect(checkScenario({} as any)).eql([
      'the scenario has no id',
      'the scenario has no map',
      'the scenario has no seats',
    ]);
    expect(broken((bad) => delete bad.seats[0].leaders)).eql([
      'Wei has no leader',
    ]);
    expect(broken((bad) => (bad.seats[0].leaders = 'CaoCao'))).eql([
      'the leaders of Wei are not a list',
      'Wei has no leader',
    ]);
    expect(broken((bad) => (bad.seats[0].leaders = [undefined]))).eql([
      'a leader of Wei is not a class',
    ]);
    expect(broken((bad) => (bad.seats[1].civilization = 'Shu'))).include(
      'the civilization of seat 1 is not a class'
    );
    expect(broken((bad) => (bad.seats[1] = null))).include(
      'seat 1 is not a description'
    );
    expect(broken((bad) => delete bad.seats[2].start)).eql([
      'the start of Wu has no position',
    ]);
    expect(broken((bad) => (bad.seats[0].cities = {}))).eql([
      'the cities of Wei are not a list',
    ]);
    expect(broken((bad) => (bad.seats[0].cities = [null]))).eql([
      'city 0 of Wei is not a description',
    ]);
    expect(broken((bad) => delete bad.seats[1].cities[0].at)).eql([
      "Shu's city 'Chengdu' has no position",
    ]);
    expect(broken((bad) => delete bad.seats[1].cities[0].name)).eql([
      'a city of Shu at 1,4 has no name',
    ]);
    expect(broken((bad) => (bad.seats[0].units = 3))).eql([
      'the units of Wei are not a list',
    ]);
    expect(broken((bad) => (bad.seats[0].units = [{}]))).eql([
      'the type of a unit of Wei is not a class',
      'a undefined of Wei has no position',
    ]);
    expect(broken((bad) => (bad.seats[0].advances = Bronze))).eql([
      'the advances of Wei are not a list',
    ]);
    expect(
      broken((bad) => (bad.relations = [{}, null, { between: [Wei] }]))
    ).eql([
      'relation 0 is not between two seats',
      'relation 1 is not between two seats',
      'relation 2 is not between two seats',
    ]);
    expect(
      broken(
        (bad) => (bad.relations = [{ between: [Wei, Shu], treaty: 'truce' }])
      )
    ).eql(["the relation between Wei and Shu has the treaty 'truce'"]);
    expect(broken((bad) => (bad.calendar = 194))).eql([
      'the calendar is not a description',
    ]);
    expect(broken((bad) => (bad.map.terrain = ['....']))).include(
      "the map's terrain is not a string"
    );
    expect(broken((bad) => delete bad.map.legend)).include(
      'the map has no legend'
    );
    expect(broken((bad) => (bad.seats = 'three'))).eql([
      'the seats are not a list',
      'the scenario has no seats',
      'the relation between Wei and Shu names Wei, which has no seat',
      'the relation between Wei and Shu names Shu, which has no seat',
      'the relation between Shu and Wu names Shu, which has no seat',
      'the relation between Shu and Wu names Wu, which has no seat',
      'the relation between Wei and Wu names Wei, which has no seat',
      'the relation between Wei and Wu names Wu, which has no seat',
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

  it('counts a letter outside the basic plane as one tile, as the map’s size does', (): void => {
    const { map } = scenario(),
      astral = {
        ...map,
        terrain: map.terrain.replace('.MMMR.M.', '.M🌊MR.M.'),
        legend: { ...map.legend, '🌊': Deep },
      };

    expect(checkScenario({ ...scenario(), map: astral })).not.include(
      'row 1 of the map has 9 tiles, and its width is 8'
    );
    expect(terrainAt(astral, { x: 2, y: 1 })).equal(Deep);
    expect(terrainAt(astral, { x: 3, y: 1 })).equal(Meadow);
    expect(terrainAt(astral, { x: 4, y: 1 })).not.equal(Meadow);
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
