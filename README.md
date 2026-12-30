# core-scenario

Scenarios for [civ-clone](https://github.com/civ-clone): a fixed map, fixed seats and the position a game opens in,
described as data, with the rules and functions that put them in place.

A scenario is a plugin loaded on top of a rule set. This package is the part every scenario shares. It holds no
scenario's own data and knows no rule set: a scenario's own packages hold its description and the few lines of glue
that tie it to the rule set it is played on. The design is tracked in
[civ-clone/web-renderer#2124](https://github.com/civ-clone/web-renderer/issues/2124).

## What's in it

| Export | What it is |
| - | - |
| `Scenario`, `FixedMap`, `Seat`, `OpeningCity`, `OpeningUnit`, `OpeningTileImprovements`, `Relation`, `Treaty`, `Calendar`, `Position` | The description, as plain data. Classes stand for kinds of thing |
| `seatOf(scenario, player)` | The seat a player has, by its civilization, or `undefined` |
| `fixedMap(map)` | A `Generator` class for a map, which keeps its own size and grid whatever the setup asks for |
| `scenarioRules(scenario, game)` | The rules that put the map, the start tiles and the calendar in place |
| `scenarioRuleIds(id)`, `yearOf(calendar, turn)`, `LAST_YEAR_REASON` | Those rules' ids, the calendar's arithmetic (turn 1 is the first year, and so is anything before it), and why a game that reaches its last year ends, unless its calendar gives a reason of its own: `scenario-ended` |
| `Arrival`, `arrivalRules(scenario, game)`, `arrivalRuleId(id, arrival)`, `ARRIVED_EVENT` | Units that come in a later turn, once (the save says which have come): `scenarioRules` makes the rules. The engine emits `scenario:arrived` with the player, the arrival's id and the units |
| `yearOfDate({ year, month, day, hour })`, `daysPerTurn(days, year)`, `daysInYear(year)` | A calendar in days or hours, by the Julian calendar: a date as a year with a fraction, and a turn as part of one |
| `placeOpening(scenario, game, world, players, glue)` | Places the opening position, once everyone is seated |
| `checkOpening(scenario, game, world, players, glue)` | What stops an opening being placed in this game, changing nothing |
| `endRefused(game)`, `REFUSED_REASON` | Ends a game whose opening was refused, with no winner and for the reason `scenario-refused`: for the glue's catch |
| `ScenarioGlue`, `Opening` | The functions a rule set's glue supplies to `placeOpening`, and what it returns: the cities and units it placed, in order |
| `checkScenario(scenario)`, `assertScenario(scenario)`, `checkMap(map)` | What is wrong with a description, with no game needed: for a scenario's own tests |
| `ScenarioError` | Thrown with every problem found, in `problems`. Its `changed` says whether the game was touched |
| `MAX_UNIT_COUNT`, `MAX_CITY_SIZE` | The largest `count` an opening unit may have, and the largest `size` an opening city: 50 each |
| `removeContent(game, registry, Classes)`, `keepOnlyContent(game, registry, Kept)`, `keepLoadable(game, ...Classes)` | Take content out of a game, and keep it loadable from a save |
| `ContentRegistry` | What `removeContent` and `keepOnlyContent` take for a registry: anything with `entries`, `includes` and `unregister` |

Only the package's root is its surface: import from `@civ-clone/core-scenario`. The files beside it, such as
`@civ-clone/core-scenario/checks`, hold helpers that may change in any release.

## The description

```ts
import { Scenario } from '@civ-clone/core-scenario';

export const threeKingdoms: Scenario = {
  // Begins every rule's id: use the plugin's own id.
  id: 'three-kingdoms',
  map: {
    // What the world records and a save keeps. Never change it once a save exists.
    id: 'three-kingdoms-map',
    topologyId: 'square',
    width: 8,
    height: 6,
    // One letter a tile, one line a row. Blank lines and indentation are ignored.
    terrain: `
      OOOOOOOO
      OGGPHOGO
      OGRGGOGO
      OGGFGOGO
      OGGGGOOO
      OOOOOOOO
    `,
    legend: { F: Forest, G: Grassland, H: Hills, O: Ocean, P: Plains, R: River },
  },
  seats: [
    {
      civilization: Wei,
      // The first is the default.
      leaders: [CaoCao, CaoPi],
      // Whether a person may play it.
      choosable: true,
      start: { x: 1, y: 1 },
      cities: [
        {
          name: 'Luoyang',
          at: { x: 1, y: 1 },
          capital: true,
          size: 3,
          improvements: [Palace, CityWalls],
        },
        { name: 'Xuchang', at: { x: 3, y: 3 } },
      ],
      units: [{ type: Spearman, at: { x: 1, y: 1 }, count: 2 }],
      advances: [BronzeWorking, Alphabet],
      gold: 250,
      government: Monarchy,
    },
    {
      civilization: Wu,
      leaders: [SunQuan],
      choosable: false,
      start: { x: 6, y: 2 },
    },
  ],
  // Seats in no relation haven't met. A relation with no treaty is a meeting alone.
  relations: [{ between: [Wei, Wu], treaty: 'peace' }],
  // Turn 1 is 194, a year a turn, and the game ends with the turn in 280.
  calendar: { firstYear: 194, yearsPerTurn: 1, lastYear: 280 },
  // What is built on the land as the game opens: classes the rule set offers.
  tileImprovements: [{ position: { x: 2, y: 1 }, improvements: [Road, Irrigation] }],
};
```

- **Positions** count from 0 at the west and north edges.
- **Edges.** A map goes round both ways unless its `wrap` says otherwise: `wrap: { x: false }` gives it a west and an
  east edge, `wrap: { y: false }` a north and a south one, and both give it all four. Positions next to an edge have
  fewer neighbours, and a city there has less land. `staggered-iso` and `hex-odd-r` need an even height only where
  the map goes round north to south. The engine holds such a world, saves it and loads it, but not all the rule sets'
  code copes with edges yet: computer players' units on an edge tile, and Civilization's barbarian uprisings, are
  known not to. That is tracked in civ-clone/web-renderer#2354, so play a map with edges through before relying on it.
- **The capital** is the city marked `capital`, or the first listed. It is founded first, so a rule set that gives a
  player's first city its palace gives it to that one. An improvement the rule set has already given a city isn't
  given again, so listing the palace is harmless.
- **City names.** Each city's name is taken out of every civilization's pool of names. The names its civilization
  keeps for a capital are taken out with its capital too, whatever the scenario calls it: a city-founding unit asks
  for a capital's name every time, so one left behind would name the next city founded. A name is claimed from every
  pool at once: another civilization's city of the same name goes with it.
- **A city's land is shown to its player** as it is founded: the tiles next to it, and then all the city's own. A
  rule set may put citizens to work only on land their player has seen, as Civilization does, and without this a city
  placed above size 1 starves in its first turn. It is shown once, as it is then, and not watched afterwards. Another
  seat's city on that land has been seen and no more: the two haven't met unless a relation says so.
- **A city's `size`** is from 1 to 50 (`MAX_CITY_SIZE`), and `capital` and a seat's `choosable` are `true` or `false`.
- **Units** are supported by no city, as a rule set's starting units are. A `count` is from 1 to 50.
- **Advances** are added as starting advances, not discoveries. They and the government are given before the seat's
  cities and units are made.
- **Gold** is a whole number.
- **No tile is shared by two seats**, as a start, a city or where a unit stands. A seat's own may share one.
- **Tile improvements** (`tileImprovements`) are built before any city, on any tile of the map, a city's or nobody's:
  each tile once, with the classes to build there. Each class must be one the rule set offers, in the game's
  `availableTileImprovements`, which is also what lets a save name it. They go in the game's own `tileImprovements`,
  so they are saved and loaded as any others, and one already on the tile isn't built again. A city's player sees
  those on the land it is shown. No check is made that the rule set would let one be built on that terrain.
  The rule set's own rules still apply as each is built, so one may take another away: in Civilization a mine and
  irrigation replace each other on a tile, and a city founded on a tile removes a mine or a fortress there.
  `placeOpening` returns only those still on the map when it is done.
- **`relations`, `calendar`, `tileImprovements`** and everything about a seat past `start` may be left out.

## Using it

As the plugin loads, register the rules. A bad description throws a `ScenarioError` here, listing everything wrong
with it:

```ts
import { scenarioRules } from '@civ-clone/core-scenario';

game.rules.register(...scenarioRules(threeKingdoms, game));
```

| Rule | Id | What it does |
| - | - | - |
| `PickGenerator`, `High` | `<id>:world-generator/pick` | The world is the scenario's map |
| `PickStartTile`, `High` | `<id>:player/pick-start-tile` | Each seat starts on its start tile. A player with no seat is left to the rule set |
| `Year`, `High` | `<id>:turn/year` | The scenario's calendar, if it has one |
| `End` | `<id>:turn/end/last-year` | The game ends, for the reason `scenario-ended` or the calendar's own and with no winner, if the calendar has a last year |
| `TurnStart` | `<id>:player/turn-start/arrival/<arrival id>` | An arrival's units are put on the map, on the nearest tile that isn't someone else's |

The rule sets' own rules for picking a generator and a start tile have no ids, and nor has Civilization's calendar,
so they can't be replaced. These answer first, the game takes the first answer, and the rule set's rules still run.

A game that reaches its last year ends for the reason `scenario-ended` (`LAST_YEAR_REASON`), or for the calendar's
own `lastYearReason`, which is lower-case words joined by hyphens: a scenario with more than one ending can name
each. A reason needs a last year, and can't be `scenario-refused`. Choose one no rule set uses (Civilization's own
end date is `date`), or a host will tell the ending in the rule set's words. What an author gets, as read from
core-turn-based-game's `endGame` and civ1-game-end:

- **No winner.** The result's `winner()` is `null`. Nothing works one out.
- **The rule set's `GameOver` rules run** as for any ending: none of Civilization's asks what the reason is. It
  sends `game:over`, and with only computer players it carries on with the score final.
- **The host words the ending from the reason**, so the scenario's UI package should supply the strings for it.

**Changed in 0.1.1:** the last year used to end the game for `date`, Civilization's own reason. It is now
`scenario-ended` unless the calendar names another.

Then, once every player is seated and before the first turn, the glue places the opening:

```ts
import { placeOpening } from '@civ-clone/core-scenario';

placeOpening(threeKingdoms, game, world, players, glue);
```

It checks everything first: the description, that the world came from the scenario's map, that every seat has a
player, that every city's tile is land and free, and that the glue has each function needed. If anything is wrong it
throws a `ScenarioError` listing every problem, **before changing anything**: its `changed` is `false`. A description
with problems of its own is told as those alone. Past that point nothing can be taken back: a `ScenarioError` whose
`changed` is `true`, or a throw from the rule set's own rules, leaves the position part placed.

A refused opening leaves a game nobody can play, if the glue has switched off the units the rule set gives every
player: every seat is there with no city and no unit, or with part of a position, and the rule set may start its
turns all the same. So the glue ends the game for anything thrown there, a `ScenarioError` or not, and whether or not
its `changed` is `true`. The game then says why through the rule set's own `GameOver` rules:

```ts
import { ScenarioError, endRefused, placeOpening } from '@civ-clone/core-scenario';

try {
  placeOpening(threeKingdoms, game, world, players, glue);
} catch (error) {
  // Whatever was thrown, and whether or not anything was placed (`error.changed`): the game can't be played.
  endRefused(game);

  if (!(error instanceof ScenarioError)) {
    throw error;
  }

  // Say `error.problems` wherever the host shows what went wrong.
}
```

End the game before throwing anything on. Civilization runs its hook in a `try`/`finally` inside a promise's `then`,
so what is thrown on is an unhandled rejection, and the game is announced as started all the same.

The game's result has the reason `REFUSED_REASON` (`scenario-refused`), no winner, and the turn it was ended in: 0,
from Civilization's hook.

What a host needs for it, none of which has been tried with a person playing:

- **Words for the reason.** web-renderer names a game's end by its reason, so it needs strings for
  `GameOver.scenario-refused.title` and `GameOver.scenario-refused.body`.
- **A refused game has a score**, as any ended game has, so it may be offered a place in a hall of fame.
- **"Keep playing" may be offered**, as after any ending, on a game with nothing in it.
- **The game is over before it has started**: from Civilization's hook, `game:over` is sent before `game:start`.

## What the glue must supply

The glue is a small package per scenario and rule set. It does what needs the rule set's own packages:

1. **Call `placeOpening` at the right moment.** In Civilization that is a `Seated` rule of civ1-player. That hook runs
   with no catch, so catch whatever is thrown there and end the game with `endRefused`, as above.
2. **The `ScenarioGlue` functions**, each needed only if the description uses it:

   | Function | Needed for | In Civilization and Civilization II |
   | - | - | - |
   | `makeContact(player, other)` | Any relation | base-diplomacy-interaction-contact's `makeContact` |
   | `makeTreaty(treaty, player, other)` | A relation with a treaty | base-diplomacy's `declareWar`, `makePeace`, `makeCeasefire`, `makeAlliance` |
   | `setGold(player, gold)` | A seat with `gold` | The player's treasury of base-city-yield-gold's `Gold` |
   | `foundCity(player, tile, name)` | Never: optional | A rule set whose founding is more than making a `City`. If it returns nothing, the city on the tile is taken as the one it founded |

   For Civilization, each of them from the game's own registries. `makeContact` takes the interactions, the rules
   and the turn. The treaty functions take base-diplomacy's `Dependencies` (`base-diplomacy/lib/Dependencies`), an
   object of thirteen of the game's registries, and not the game itself:

   ```ts
   import { declareWar, makeAlliance, makeCeasefire, makePeace } from '@civ-clone/base-diplomacy/lib/declareWar';
   import Dependencies from '@civ-clone/base-diplomacy/lib/Dependencies';
   import { Gold } from '@civ-clone/civ1-treasury/Yields';
   import { ScenarioGlue } from '@civ-clone/core-scenario';
   import makeContact from '@civ-clone/base-diplomacy-interaction-contact/makeContact';

   const diplomacy = (): Dependencies => ({
       cityRegistry: game.cities,
       clientRegistry: game.clients,
       interactionRegistry: game.interactions,
       landMassRegistry: game.landMasses,
       playerGovernmentRegistry: game.playerGovernments,
       playerRegistry: game.players,
       playerWorldRegistry: game.playerWorlds,
       playerResearchRegistry: game.playerResearch,
       playerTreasuryRegistry: game.playerTreasuries,
       ruleRegistry: game.rules,
       traitRegistry: game.traits,
       turn: game.turn,
       unitRegistry: game.units,
     }),
     glue: ScenarioGlue = {
       makeContact: (player, other) => {
         makeContact(game.interactions, player, other, game.rules, game.turn);
       },
       makeTreaty: (treaty, player, other) =>
         ({
           war: declareWar,
           peace: makePeace,
           ceasefire: makeCeasefire,
           alliance: makeAlliance,
         }[treaty](diplomacy(), player, other)),
       setGold: (player, gold) =>
         game.playerTreasuries.getByPlayerAndType(player, Gold).set(gold),
     };
   ```

   This is the glue of the test scenario, played on Civilization's rules. civ1-treasury's `Gold` is
   base-city-yield-gold's.

3. **Switch off what the rule set does for a random start** and the scenario doesn't want: the units every player is
   given, and any balancing of starts.
4. **Anything that replaces content**, with `removeContent` or `keepOnlyContent` so saves still load.

[docs/writing-a-scenario.md](docs/writing-a-scenario.md) has the rule ids and the traps for Civilization.

## Installing it in web-renderer

web-renderer takes every installed `@civ-clone` package that has a `main` for a plugin, and its build refuses one
that no set loads: "is installed, but no set loads it: add it to a set, or to `excludes`". This package has a `main`
and registers nothing as it loads. So it is never installed on its own:

- the scenario's plugin lists `@civ-clone/core-scenario` in its own `dependencies`, and
- the plugin is in a set's `plugins`, or is an add-on (`civ-clone.addOn` in its `package.json`), in web-renderer's
  `package.json`. A scenario declares a rule set of its own in its own `package.json`, as `civ-clone.set`
  (civ-clone/web-renderer#2352).
- A set loads what its plugins depend on, through `dependencies` and `peerDependencies`, this package with them.
  Don't list it in the plugin's `civ-clone.importsOnly`: what is listed there isn't followed from that plugin, so
  this package would be in no set.

A copy installed for any other reason, with no plugin that depends on it in a set, goes in `civ-clone.excludes`
there, by its directory's name: `core-scenario`.

## Replacing content

Taking a class out of a registry stops it being offered. It doesn't stop it entering play: a goody hut or the
barbarians can still make a unit no city can build. A save names things by class, and a game only knows the classes
still in its registries, so a save holding such a unit couldn't be loaded
([civ-clone/web-renderer#2355](https://github.com/civ-clone/web-renderer/issues/2355)). These keep what they take out
known to the game's saves:

```ts
import { keepLoadable, keepOnlyContent, removeContent } from '@civ-clone/core-scenario';

// Only these advances are left to research.
keepOnlyContent(game, game.advances, [Alphabet, BronzeWorking, Masonry]);

// No city can build these any more.
removeContent(game, game.availableCityBuildItems, [Chariot, Colosseum]);

// A unit the scenario places and nobody can build is in no registry at all.
keepLoadable(game, Envoy);
```

## What it leaves out

- **The hook that calls `placeOpening`.** Each rule set has its own moment for it, and Civilization II has none yet.
- **Diplomacy and the treasury.** The functions are the rule sets', so they come through `ScenarioGlue`.
- **Who plays.** `choosable` and `leaders` describe the seats, but seating the players is the host's: the page's
  setup decides who sits where.
- **Registering civilizations, units, buildings and advances of a scenario's own.** That is ordinary plugin work.
- **Layered maps for the hexagonal grid** (core-terrain-layers). `FixedMap` is one letter a tile for now, on any grid.
- **Anything but terrain on the map.** A generator returns terrain only: no huts or rivers along edges. Roads and the
  like are the description's `tileImprovements`, built as the opening is placed.
- **Rolling back.** Checking comes first, but a failure part way through placing can't be undone.
- **Colours far enough apart.** That is the renderer's check.

## Building

```sh
pnpm install --ignore-scripts
npm run build
npm test
```

The compiled `.js`, `.d.ts` and `.js.map` files are committed beside each `.ts`, so run `npm run build` before
committing.
