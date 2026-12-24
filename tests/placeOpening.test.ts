import {
  Bronze,
  Elsewhere,
  Junk,
  Paper,
  Shu,
  Spearman,
  Walls,
  Warlords,
  Wei,
  Wu,
  Yan,
  buildWorld,
  census,
  glueStub,
  scenario,
  seat,
  setUp,
} from './lib/setUp';
import {
  REFUSED_REASON,
  checkOpening,
  endRefused,
  placeOpening,
} from '../placeOpening';
import CityTiles from '@civ-clone/core-city/Rules/Tiles';
import GameOver from '@civ-clone/core-turn-based-game/Rules/GameOver';
import GameResult from '@civ-clone/core-turn-based-game/GameResult';
import City from '@civ-clone/core-city/City';
import CityCreated from '@civ-clone/core-city/Rules/Created';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Grow from '@civ-clone/core-city-growth/Rules/Grow';
import CityName from '@civ-clone/core-civilization/CityName';
import Game from '@civ-clone/core-game/Game';
import Player from '@civ-clone/core-player/Player';
import { Scenario } from '../Scenario';
import { ScenarioError } from '../checks';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import UnitCreated from '@civ-clone/core-unit/Rules/Created';
import World from '@civ-clone/core-world/World';
import { expect } from 'chai';
import scenarioRules from '../scenarioRules';

const improvementsOf = (game: Game, city: City): string[] =>
  game.cityImprovements
    .getByCity(city)
    .map((improvement) => improvement.constructor.name);

describe('placeOpening', (): void => {
  it('founds each seat’s cities, the capital first, where and as they are described', async (): Promise<void> => {
    const { game, founded, players, scenario, world } = await setUp(),
      [wei, shu, wu] = players,
      opening = placeOpening(scenario, game, world, players, glueStub().glue);

    expect(
      founded.map((city: City) => [
        city.name(),
        city.player(),
        city.tile().x(),
        city.tile().y(),
      ])
    ).eql([
      ['Luoyang', wei, 1, 1],
      ['Xuchang', wei, 3, 3],
      ['Chengdu', shu, 1, 4],
    ]);
    expect(opening.cities).eql(founded);
    expect(game.cities.entries()).eql(founded);
    expect(game.cities.getByPlayer(wu)).eql([]);
  });

  it('gives each city its size and improvements, and no second of what the rule set gave it', async (): Promise<void> => {
    const { game, founded, players, scenario, world } = await setUp();

    placeOpening(scenario, game, world, players, glueStub().glue);

    const [luoyang, xuchang, chengdu] = founded;

    expect(
      founded.map((city: City) => game.cityGrowth.getByCity(city).size())
    ).eql([3, 2, 1]);
    // The stand-in rule set gives a player's first city a Palace, and the description lists one too.
    expect(improvementsOf(game, luoyang)).eql(['Palace', 'Walls']);
    expect(improvementsOf(game, xuchang)).eql(['Granary']);
    expect(improvementsOf(game, chengdu)).eql(['Palace']);
    expect(game.cityImprovements.entries().map((entry) => entry.city())).eql([
      luoyang,
      luoyang,
      xuchang,
      chengdu,
    ]);
  });

  it('takes each city’s name out of every pool of names', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp();

    // Another civilization has one of the names among its own.
    game.cityNames.register(
      new CityName('Chengdu', Yan),
      new CityName('Ji', Yan)
    );

    placeOpening(scenario, game, world, players, glueStub().glue);

    expect(
      game.cityNames
        .taken()
        .map((name: CityName) => name.name())
        .sort()
    ).eql(['Chengdu', 'Luoyang', 'Xuchang']);
    expect(game.cityNames.takeByCivilization(Yan)).equal('Ji');
  });

  it('puts each unit on its tile, as many as are asked for, supported by no city', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp(),
      [wei, shu, wu] = players,
      opening = placeOpening(scenario, game, world, players, glueStub().glue);

    expect(
      game.units
        .entries()
        .map((unit: Unit) => [
          unit.constructor,
          unit.player(),
          unit.tile().x(),
          unit.tile().y(),
          unit.city(),
        ])
    ).eql([
      [Spearman, wei, 1, 1, null],
      [Spearman, wei, 1, 1, null],
      [Junk, wei, 0, 1, null],
      [Spearman, shu, 2, 4, null],
    ]);
    expect(opening.units).eql(game.units.entries());
    expect(game.units.getByPlayer(wu)).eql([]);
  });

  it('gives each seat its advances as starting advances, and its government', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp(),
      [wei, shu, wu] = players.map((player: Player) => ({
        government: game.playerGovernments.getByPlayer(player),
        research: game.playerResearch.getByPlayer(player),
      }));

    placeOpening(scenario, game, world, players, glueStub().glue);

    expect(wei.research.complete().map((advance) => advance.constructor)).eql([
      Bronze,
      Paper,
    ]);
    expect(wei.research.startingAdvances()).eql(wei.research.complete());
    expect(shu.research.completed(Bronze)).true;
    expect(shu.research.completed(Paper)).false;
    expect(wu.research.complete()).eql([]);

    expect(wei.government.current()).instanceOf(Warlords);
    expect(shu.government.current()).null;
    expect(wu.government.current()).null;
  });

  it('asks the glue for the gold, the meetings and the treaties, in the description’s order', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp(),
      [wei, shu, wu] = players,
      { calls, glue } = glueStub();

    placeOpening(scenario, game, world, players, glue);

    expect(calls).eql([
      ['setGold', wei, 250],
      ['setGold', shu, 100],
      ['makeContact', wei, shu],
      ['makeTreaty', 'war', wei, shu],
      ['makeContact', shu, wu],
      ['makeTreaty', 'alliance', shu, wu],
      // Met, with no treaty.
      ['makeContact', wei, wu],
    ]);
  });

  it('finds each seat’s player by civilization, whatever order they sit in', async (): Promise<void> => {
    const { game, founded, players, scenario, world } = await setUp(),
      [wei, shu, wu] = players,
      { calls, glue } = glueStub();

    placeOpening(scenario, game, world, [wu, seat(game, Yan), shu, wei], glue);

    expect(founded.map((city: City) => city.player())).eql([wei, wei, shu]);
    expect(calls.slice(0, 3)).eql([
      ['setGold', wei, 250],
      ['setGold', shu, 100],
      ['makeContact', wei, shu],
    ]);
  });

  it('founds a city the glue’s way when it has one, and names it as described', async (): Promise<void> => {
    const { game, founded, players, scenario, world } = await setUp(),
      asked: string[] = [];

    placeOpening(scenario, game, world, players, {
      ...glueStub().glue,
      // As a rule set's founding does: the city takes a name of the rule set's choosing.
      foundCity: (player, tile, name) => {
        asked.push(name);

        return new City(
          player,
          tile,
          `City #${asked.length}`,
          game.rules,
          game.workedTiles
        );
      },
    });

    expect(asked).eql(['Luoyang', 'Xuchang', 'Chengdu']);
    expect(founded.map((city: City) => city.name())).eql(asked);
  });

  describe('a rule set that puts a citizen to work only on land its player has seen', (): void => {
    // As Civilization does: a city's first citizen as it is founded (civ1-city's `Created`), and one more each time
    //  it grows (its `Grow`), each on the first tile of the city's that its player has seen and nobody works. One
    //  with no such tile is left idle. There, an idle citizen is an Entertainer, who grows no food.
    const settle = async (seeing: boolean) => {
      const { game, founded, players, scenario, world } = await setUp(),
        seen = new Map<Player, Set<Tile>>(
          players.map((player: Player): [Player, Set<Tile>] => [
            player,
            new Set(),
          ])
        ),
        worked = new Map<City, Tile[]>(),
        idle = new Map<City, number>(),
        place = (city: City): void => {
          const taken = [...worked.values()].flat(),
            tile = city
              .tiles()
              .entries()
              .find(
                (candidate: Tile): boolean =>
                  candidate !== city.tile() &&
                  seen.get(city.player())!.has(candidate) &&
                  !taken.includes(candidate)
              );

          if (tile === undefined) {
            idle.set(city, (idle.get(city) ?? 0) + 1);

            return;
          }

          worked.set(city, [...(worked.get(city) ?? []), tile]);
        };

      // Each player's view of the world, as core-player-world's `PlayerWorld` takes tiles in. With none, as in a rule
      //  set that keeps no such view, there is nothing for `placeOpening` to add to.
      Object.defineProperty(game, 'playerWorlds', {
        value: {
          getBy: (key: string, player: Player) =>
            seeing
              ? [
                  {
                    register: (...tiles: Tile[]): void =>
                      tiles.forEach((tile: Tile) =>
                        seen.get(player)!.add(tile)
                      ),
                  },
                ]
              : [],
        },
      });

      game.rules.register(
        new CityTiles(
          new Effect((city: City) => city.tile().getSurroundingArea(2))
        ),
        new CityCreated(new Effect((city: City): void => place(city))),
        new Grow(new Effect((growth: CityGrowth): void => place(growth.city())))
      );

      placeOpening(scenario, game, world, players, glueStub().glue);

      return { founded, idle, seen, worked };
    };

    it('shows each city’s land to its player first, so every citizen it is placed with has work', async (): Promise<void> => {
      const { founded, idle, seen, worked } = await settle(true);

      // One for the city as it is founded, and one for each time it grew: Luoyang is placed at 3, Xuchang at 2.
      expect(founded.map((city: City) => worked.get(city)!.length)).eql([
        3, 2, 1,
      ]);
      expect([...idle.values()]).eql([]);

      // All of each city's own land, and not only what is next to it.
      founded.forEach((city: City): void =>
        city
          .tiles()
          .entries()
          .forEach(
            (tile: Tile) => expect(seen.get(city.player())!.has(tile)).true
          )
      );
    });

    it('leaves them idle where a player has no view of the world to show it in', async (): Promise<void> => {
      const { founded, idle, worked } = await settle(false);

      expect(founded.map((city: City) => idle.get(city))).eql([3, 2, 1]);
      expect([...worked.values()]).eql([]);
    });
  });

  it('endRefused ends the game once, with no winner, for a reason of its own', async (): Promise<void> => {
    const { game } = await setUp(),
      over: GameResult[] = [];

    game.rules.register(
      new GameOver(
        new Effect((result: GameResult): void => {
          over.push(result);
        })
      )
    );

    expect(endRefused(game)).true;
    expect(endRefused(game)).false;

    expect(over).length(1);
    expect(game.gameResult.get()).equal(over[0]);
    expect(over[0].reason()).equal(REFUSED_REASON);
    expect(over[0].winner()).null;
    expect(over[0].turn()).equal(0);
  });

  it('says so, and does not go on for ever, when the rule set will not let a city grow as far as described', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp();

    // A rule set that keeps every city at 2 or less.
    game.rules.register(
      new Grow(
        new Criterion((growth: CityGrowth): boolean => growth.size() > 2),
        new Effect((growth: CityGrowth): void => growth.shrink())
      )
    );

    expect(() => placeOpening(scenario, game, world, players, glueStub().glue))
      .throw(
        ScenarioError,
        "'Luoyang' was to have a size of 3, and the rule set left it at 2"
      )
      // The city is there: this is no check that came before any change.
      .with.property('changed', true);
  });

  it('founds no second city when the glue’s founding returns nothing, and finds the one it made', async (): Promise<void> => {
    const { game, founded, players, scenario, world } = await setUp();

    placeOpening(scenario, game, world, players, {
      ...glueStub().glue,
      // As a unit's action does: the city is made, and nothing is returned.
      foundCity: ((player: Player, tile: Tile, name: string): void => {
        new City(player, tile, name, game.rules, game.workedTiles);
      }) as any,
    });

    expect(founded.map((city: City) => city.name())).eql([
      'Luoyang',
      'Xuchang',
      'Chengdu',
    ]);
    expect(game.cities.length).equal(3);
  });

  it('says so, and founds nothing itself, when the glue’s founding makes no city', async (): Promise<void> => {
    const { game, founded, players, scenario, world } = await setUp();

    expect(() =>
      placeOpening(scenario, game, world, players, {
        ...glueStub().glue,
        foundCity: ((): void => {}) as any,
      })
    )
      .throw(
        ScenarioError,
        "'Luoyang' was founded at 1,1, and the game has no such city there"
      )
      .with.property('changed', true);
    expect(founded).eql([]);
  });

  it('takes a civilization’s names for a capital with its capital, so no later city is given one', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp();

    game.cityNames.register(
      // Wei's own names, as a rule set registers them: one for the capital, which isn't the scenario's name for it.
      new CityName('Ye', Wei, true),
      new CityName('Chenliu', Wei),
      // Wu has no cities in the scenario, so its capital is still to come.
      new CityName('Jianye', Wu, true),
      new CityName('Wuchang', Wu)
    );

    placeOpening(scenario, game, world, players, glueStub().glue);

    // What a city-founding unit asks for, every time (base-unit-action-found-city).
    expect(game.cityNames.takeCapitalByCivilization(Wei)).equal('Chenliu');
    expect(game.cityNames.takeCapitalByCivilization(Wu)).equal('Jianye');
  });

  it('gives an improvement by its own class, whatever classes of it the city has', async (): Promise<void> => {
    class Bastion extends Walls {}

    const described = scenario();

    described.seats[0].cities![1].improvements = [Bastion, Walls, Walls];

    const { game, founded, players, world } = await setUp(described);

    placeOpening(described, game, world, players, glueStub().glue);

    expect(improvementsOf(game, founded[0])).eql([
      'Palace',
      'Bastion',
      'Walls',
    ]);
  });

  it('gives a seat its government and advances before its cities and units are made', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp(),
      seen: [string, unknown, number][] = [],
      see = (what: string, player: Player): void => {
        seen.push([
          what,
          game.playerGovernments.getByPlayer(player).current()?.constructor,
          game.playerResearch.getByPlayer(player).complete().length,
        ]);
      };

    game.rules.register(
      new CityCreated(
        new Effect((city: City): void => see(city.name(), city.player()))
      ),
      new UnitCreated(
        new Effect((unit: Unit): void =>
          see(unit.constructor.name, unit.player())
        )
      )
    );

    placeOpening(scenario, game, world, players, glueStub().glue);

    expect(seen).eql([
      ['Luoyang', Warlords, 2],
      ['Xuchang', Warlords, 2],
      ['Spearman', Warlords, 2],
      ['Spearman', Warlords, 2],
      ['Junk', Warlords, 2],
      ['Chengdu', undefined, 1],
      ['Spearman', undefined, 1],
    ]);
  });

  it('needs none of the glue for a scenario with no gold and no relations', async (): Promise<void> => {
    const plain = scenario();

    plain.relations = [];
    plain.seats.forEach((described) => delete described.gold);

    const { game, players, world } = await setUp(plain);

    expect(placeOpening(plain, game, world, players).cities).length(3);
  });

  it('says so when the rule set puts a founded city nowhere', async (): Promise<void> => {
    // No rule set's rules at all: a city made is in no registry.
    const described = scenario(),
      game = new Game();

    described.seats.forEach((each) => {
      delete each.government;
      delete each.advances;
    });
    game.rules.register(...scenarioRules(described, game));

    const world = await buildWorld(game),
      players = [Wei, Shu, Wu].map((Type) => seat(game, Type));

    expect(() => placeOpening(described, game, world, players, glueStub().glue))
      .throw(
        ScenarioError,
        /'Luoyang' was founded at 1,1, and the game has no such city/
      )
      .with.property('changed', true);
  });

  describe('refuses, with nothing changed and nothing asked of the glue', (): void => {
    // The scenario after `change`, placed in a game `prepare` has been at: what is thrown, and whether anything moved.
    const refused = async (
      change: (scenario: Scenario) => void = (): void => {},
      prepare: (set: Awaited<ReturnType<typeof setUp>>) => {
        players?: Player[];
        world?: World;
        glue?: object;
      } | void = (): void => {}
    ): Promise<string[]> => {
      const set = await setUp(),
        { calls, glue } = glueStub();

      change(set.scenario);

      const prepared = prepare(set) ?? {},
        before = census(set.game);
      let problems: string[] | null = null;

      try {
        placeOpening(
          set.scenario,
          set.game,
          prepared.world ?? set.world,
          prepared.players ?? set.players,
          prepared.glue ?? glue
        );
      } catch (error) {
        expect(error).instanceOf(ScenarioError);
        expect((error as ScenarioError).changed).false;

        problems = (error as ScenarioError).problems;
      }

      expect(problems, 'placeOpening should have thrown').not.null;
      expect(census(set.game)).eql(before);
      expect(calls).eql([]);

      return problems!;
    };

    it('a description with something wrong in it', async (): Promise<void> => {
      expect(
        await refused((bad) => (bad.seats[1].cities![0].name = 'luoyang'))
      ).eql(["more than one city is named 'luoyang'"]);
      // The last thing described, so everything before it would have been placed.
      expect(
        await refused((bad) => bad.relations!.push({ between: [Wu, Yan] }))
      ).eql(['the relation between Wu and Yan names Yan, which has no seat']);
    });

    it('a seat with no player, or with two', async (): Promise<void> => {
      expect(
        await refused(undefined, ({ players }) => ({
          players: players.slice(0, 2),
        }))
      ).eql(['Wu has a seat, and no player has that civilization']);
      expect(
        await refused(undefined, ({ game, players }) => ({
          players: [...players, seat(game, Shu)],
        }))
      ).eql(['Shu has one seat, and 2 players have that civilization']);
    });

    it('a world that is not the scenario’s map', async (): Promise<void> => {
      const { game, players, scenario, world } = await setUp(),
        other = await new World(
          new Elsewhere(6, 8),
          game.rules,
          game.landMasses
        ).build();

      expect(checkOpening(scenario, game, other, players, glueStub().glue)).eql(
        [
          "the world is 8x6 from 'null', not the scenario's map, 8x6 from 'test-scenario-map'",
        ]
      );
      expect(world.generatorId()).equal('test-scenario-map');
      expect(await refused(undefined, () => ({ world: other }))).length(1);
    });

    it('a city or a start that is not on land in the world itself', async (): Promise<void> => {
      expect(
        await refused(undefined, ({ world }) => {
          // The world has moved on from the map: the sea has taken two tiles.
          world.get(1, 4).setTerrain(world.get(0, 0).terrain());
          world.get(6, 2).setTerrain(world.get(0, 0).terrain());
        })
      ).eql([
        'the start of Shu is at 1,4, which is not land in the world',
        "Shu's city 'Chengdu' is at 1,4, which is not land in the world",
        'the start of Wu is at 6,2, which is not land in the world',
      ]);
    });

    it('a city where one stands, or named as one that stands', async (): Promise<void> => {
      expect(
        await refused(undefined, ({ game, players, world }) => {
          new City(
            players[2],
            world.get(3, 3),
            'Jianye',
            game.rules,
            game.workedTiles
          );
        })
      ).eql(["Wei's city 'Xuchang' is at 3,3, where a city stands"]);
      expect(
        await refused(undefined, ({ game, players, world }) => {
          new City(
            players[2],
            world.get(6, 2),
            'CHENGDU',
            game.rules,
            game.workedTiles
          );
        })
      ).eql(["Shu's city 'Chengdu' has the name of a city that stands"]);
    });

    it('an opening placed a second time', async (): Promise<void> => {
      const { game, players, scenario, world } = await setUp();

      placeOpening(scenario, game, world, players, glueStub().glue);

      const before = census(game);

      expect(() =>
        placeOpening(scenario, game, world, players, glueStub().glue)
      ).throw(ScenarioError, /where a city stands/);
      expect(census(game)).eql(before);
    });

    it('a player with nothing to keep its advances or its government in', async (): Promise<void> => {
      expect(
        await refused(undefined, ({ game, players }) => {
          game.playerResearch.unregister(
            game.playerResearch.getByPlayer(players[1])
          );
          game.playerGovernments.unregister(
            game.playerGovernments.getByPlayer(players[0])
          );
        })
      ).eql([
        'Wei is given a government, and its player has none to set',
        'Shu is given advances, and its player has no research to add them to',
      ]);
    });

    it('glue without a function the description needs', async (): Promise<void> => {
      expect(await refused(undefined, () => ({ glue: {} }))).eql([
        'seats have met, and the glue has no `makeContact`',
        'seats have treaties, and the glue has no `makeTreaty`',
        'seats are given gold, and the glue has no `setGold`',
      ]);
    });

    it('a description with problems, told as those alone', async (): Promise<void> => {
      expect(
        await refused(
          (bad) => (bad.seats[0].start = { x: 9, y: 9 }),
          ({ players }) => ({ glue: {}, players: players.slice(1) })
        )
      ).eql(['the start of Wei is at 9,9, which is off the map']);
    });

    it('a description that is not one, as a ScenarioError and not whatever reading it throws', async (): Promise<void> => {
      expect(await refused((bad) => delete (bad.seats[0] as any).leaders)).eql([
        'Wei has no leader',
      ]);
      expect(
        await refused((bad) => ((bad.seats[1] as any).civilization = 'Shu'))
      ).include('the civilization of seat 1 is not a class');
      expect(
        await refused((bad) => ((bad.seats[1] as any).civilization = null))
      ).include('the civilization of seat 1 is not a class');
      expect(await refused((bad) => ((bad as any).seats = null))).include(
        'the seats are not a list'
      );
    });

    it('two seats on one tile', async (): Promise<void> => {
      expect(await refused((bad) => (bad.seats[2].start = { x: 3, y: 3 }))).eql(
        ["the start of Wu is at 3,3, where Wei's city 'Xuchang' is"]
      );
    });

    it('everything wrong with the game at once, each said', async (): Promise<void> => {
      expect(
        await refused(undefined, ({ players }) => ({
          glue: {},
          players: players.slice(1),
        }))
      ).eql([
        'Wei has a seat, and no player has that civilization',
        'seats have met, and the glue has no `makeContact`',
        'seats have treaties, and the glue has no `makeTreaty`',
        'seats are given gold, and the glue has no `setGold`',
      ]);
    });
  });

  it('checkOpening finds nothing wrong with an opening that can be placed, and changes nothing', async (): Promise<void> => {
    const { game, players, scenario, world } = await setUp(),
      before = census(game);

    expect(checkOpening(scenario, game, world, players, glueStub().glue)).eql(
      []
    );
    expect(census(game)).eql(before);

    // A rule the scenario doesn't use is one more thing in the game, and no problem.
    game.rules.register(new CityCreated());

    expect(checkOpening(scenario, game, world, players, glueStub().glue)).eql(
      []
    );
  });
});
