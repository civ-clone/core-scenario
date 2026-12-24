# Writing a scenario

What a scenario's author needs to know that the code doesn't say: how the pieces fit, which of Civilization's rules to
switch off or replace, what new content needs, and the traps. The package's own surface is in the
[README](../README.md).

Most of this was learnt from a test scenario played by computer players on Civilization's rules: a fixed 40×30 map,
four seats, two cities each, ten advances, and units, buildings, a city founder, civilizations and a calendar of its
own. Where something is only read from the code and not tried, it says so. Paths are packages under `@civ-clone`.

## How a scenario is put together

A scenario is a plugin loaded on top of a rule set. It has three parts:

1. **The description**, a `Scenario` object: data, with classes for kinds of thing.
2. **Content of its own**, if any: civilizations, units, buildings, advances. Ordinary plugin work.
3. **Glue for each rule set** it is played on: a few lines that register the rules, place the opening at the rule
   set's own moment, and switch off what the rule set would otherwise do.

Rules run in priority order, lowest number first (`High` is 1000, `Normal` 2000), and in registration order within a
priority. A rule with an id can be replaced (`rules.replace(id, …)`) or switched off (`rules.disableById(id)`), and
both throw on an id that isn't registered. A rule without an id can only be answered before, and it still runs. Name
every rule of your own, so that anything can switch it off.

## The map

- A map is a string, one letter a tile, with a legend of terrain classes. `fixedMap` makes the generator, and
  `scenarioRules` makes the `PickGenerator` rule that picks it. The setup's size and grid are ignored: in the test,
  the setup asked for 60×40 and the world was the map's 40×30.
- **Never register the generator in the game's `GeneratorRegistry`**: random games draw from there.
- **A generator returns terrain only.** It can't place huts, roads, cities or rivers along tile edges: roads and
  the like are the description's `tileImprovements`, below. In
  Civilization a river is a terrain, so that much is in the map.
- **Grids.** `square` at any size; `staggered-iso` and `hex-odd-r` need an even height where the map goes round north
  to south, and take any height where it has a north and a south edge.
- **Edges.** A map goes round both ways unless it says otherwise. `wrap: { x: false }` gives it a west and an east
  edge, `wrap: { y: false }` a north and a south one, and `wrap: { x: false, y: false }` all four. The setup's own
  choice is ignored, as its size and grid are. A tile at an edge has fewer neighbours and a city there has less land:
  nothing is borrowed from the far side. `placeOpening` refuses a world that goes round where the map has an edge.
- **Edges aren't safe everywhere yet.** The engine holds a world with edges, and saves and loads it, but some of the
  rule sets' code still assumes a world that goes round: computer players' units on an edge tile, and Civilization's
  barbarian uprisings, are known not to cope. civ-clone/web-renderer#2354 tracks it. Until it is done, play a map
  with edges through before relying on it.
- **Don't reuse the `earth` game option.** civ1-world throws for a value it doesn't know
  (`civ1-world/Rules/Engine/start.ts`).
- The map's `id` is what `World#generatorId()` records, and a save keeps it: don't change it once saves exist.

## The scenario's own rule set

- **A scenario declares a rule set of its own** in its `package.json`, as `civ-clone.set`
  (civ-clone/web-renderer#2352): its id, the set it extends and its plugins. Saves record that id.
- **A set loads what its plugins depend on**, through `dependencies` and `peerDependencies`, however indirectly. That
  is how `@civ-clone/core-scenario` is loaded: the scenario's plugin depends on it.
- **Listing a dependency in `civ-clone.importsOnly` stops that walk** from the package that lists it. Don't list
  core-scenario there, or it is in no set and web-renderer's build refuses it.

## Seats and start tiles

- `scenarioRules` makes a `High` `PickStartTile` rule for players whose civilization has a seat. Anyone else, such as
  a civil war's rebels or a civilization that comes back, is left to the rule set.
- The rule set's own `PickStartTile` still runs for every player, and its answer is dropped. In Civilization it
  searches for a site, which is wasted work and no more.
- **Who plays is the host's affair.** The page's setup has a `seats` option that fixes each seat's civilization,
  leader and whether a person plays it, by class name. Seats set that way skip `CivilizationAllowed` rules.
- To offer only some civilizations, either answer `false` from a `CivilizationAllowed` rule
  (core-world-generator; register it as itself, never a subclass), or take the others out of `game.civilizations`
  with `keepOnlyContent` as the plugin loads.
- **With every civilization seated, the registry is empty.** A civil war then has nobody to be the rebels and doesn't
  happen, and a defeated civilization can't come back. Leave a spare civilization registered if the scenario wants
  either. The barbarians register themselves when they first appear, so they need no spare.

## The opening position

The order a new game is made in: the world is built, then each player in turn takes a civilization, a leader, a start
tile (`PickStartTile`) and its first units (`Spawn` rules). Only then is everyone in place.

- **Civilization's hook is the `Seated` rule** (`civ1-player/Rules/Seated.ts`), processed once with the world and the
  players, before the first turn. Call `placeOpening` from a `Seated` rule's effect.
- **That hook has no catch** (`civ1-player/Rules/World/built.ts`): a throw from a `Seated` rule is not handled, and
  the game starts all the same ([civ-clone/web-renderer#2357](https://github.com/civ-clone/web-renderer/issues/2357)).
  `placeOpening` checks everything before it changes anything, so what it refuses leaves nothing half placed.
- **A refused opening must end the game.** The glue has by then switched off Civilization's first Settlers (below),
  as the plugin loaded and before anyone was seated, so nobody has a city or a unit. Left alone the game starts and
  its turns go by, year after year, with every seat holding nothing: this was seen, caught or not. So catch whatever
  is thrown in the effect, call `endRefused(game)`, and only then throw on what isn't a `ScenarioError`:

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

  - **For anything thrown, not a `ScenarioError` alone.** The hook is run in a `try`/`finally` inside a promise's
    `then`, so what is thrown on is an unhandled rejection, and `game:start` is still sent, for a game part placed.
  - **For `changed: true` as well.** A position part placed is no more a game than one not placed.
  - The game is then over for the reason `scenario-refused`, with no winner, in turn 0. What its turns do after
    that is the rule set's, and isn't covered by this package's tests.
- **What the host must add for a refused game**, none of it tried with a person playing:
  - strings for `GameOver.scenario-refused.title` and `GameOver.scenario-refused.body`, as web-renderer names an
    ending by its reason;
  - a decision about the hall of fame: a refused game has a score, as any ended game has, and may be offered a place;
  - a decision about "keep playing", which may be offered as after any ending;
  - allowance for the order of events: `game:over` is sent before `game:start`.
- **Check what can be checked sooner.** A description's own faults are found as the plugin loads, by
  `scenarioRules` or `assertScenario`, which throw there. `checkOpening` needs the world and the players, who exist
  only at the hook, so a seat nobody was given, or a world from another map, is found no sooner than that.
- **Civilization II has no such hook yet.** civ2-player does its own balancing directly.
- A loaded game, a returning civilization and a civil war's rebels don't pass through `Seated`.

Rules to switch off or replace in Civilization:

| Rule id | What it does | For a scenario |
| - | - | - |
| `civ1-player:players/seated/start-handicap` (`START_HANDICAP_RULE` in `civ1-player/RuleIds`) | Gives poorer starts a second Settlers and random advances | Disable it |
| `civ1-player:player/spawn/settlers` | Every player's first Settlers, on its start tile | Disable it if the description lists every unit, or replace it for a founder of the scenario's own. Once it is off, a refused opening leaves nobody with anything: end that game with `endRefused` |
| `civ1-science:research/cost/by-advances-known` (`COST_RULE` in `civ1-science/RuleIds`) | What an advance costs | Replace it with a rule that asks the old one and multiplies, for dearer research |
| `civ1-game-end:turn/end/date` | Civilization's own end date: the game ends once the year reaches 2100, or 20 years sooner for each level of difficulty above the first, down to 2020 | Disable or replace it for any calendar that can reach those years, whether or not it has a last year of its own |
| `civ1-game-end:turn/end/conquest` | The game ends when one civilization is left | Leave it, or replace it |
| `civ1-barbarians:turn/start/sea-landing`, `civ1-barbarians:turn/start/land-uprising` (`LAND_UPRISING_RULE` in `civ1-barbarians/RuleIds`), `civ1-barbarians:goody-hut/barbarians/horde` | Barbarians, who arrive as Civilization's own units | Disable them to keep those units out |

Civilization II's first units are `civ2-player:player/spawn/settlers`, and its calendar is `civ2-game-year:turn/year`.

What the rule set fixes at the start, which `placeOpening` changes afterwards:

- **Gold** is set when a player is added (`civ1-treasury/Rules/Player/added.ts`, no id). The glue's `setGold` sets the
  treasury afterwards.
- **Government** is Despotism (`civ1-government/Rules/Player/added.ts`, no id). A seat's `government` is set
  afterwards.
- **Treaties.** In Civilization, two who have met with no treaty are at war. A relation with no treaty is therefore
  war there in all but name.
- **Palace.** Civilization gives a player's first city a Palace, and building another moves the capital. That is why
  the capital is founded first.

`placeOpening` makes each city as a city-founding unit's action does, by constructing a `City` on the game's rules
with its name, so the rule set's `Created` rules do the rest. On Civilization's rules that gave each capital one
Palace, a listed Granary, and its size. If founding needs more in some rule set, the glue's `foundCity` does it that
way: the test scenario's performed a founder's own action, and the city was then named as described.

**Citizens work only land their player has seen.** Civilization places a city's first citizen as it is founded
(`civ1-city:city/created/work-city-tile`) and another each time it grows (`civ1-city:city/grow/assign-worker`), each
on the best tile of the city's that its player's view of the world holds
(`base-city-lifecycle/lib/assignWorkers.ts`, `getHighestValueAvailableCityTiles`). A citizen with no such tile is made
an Entertainer, who grows no food. Only a unit reveals land there (`civ1-player:unit/visibility/reveal-tile`), and an
opening's city is founded where none of its player's units has stood. So `placeOpening` shows the player the tiles
next to a city before founding it, and all the city's own before it grows. Before it did, a capital placed at size 3
worked its own tile alone and was at size 2 a turn later. The player therefore starts with that land on its map.

It is shown once, as a unit's sight shows a tile (what each tile yields to that player is worked out afresh), and it
isn't watched afterwards: what changes there is seen when a unit or a city of the player's sees it. Another seat's
city on that land is a sighting, not contact. Two seats have met only if a relation says so.

A city's `size` is at most 50 (`MAX_CITY_SIZE`): it is grown a citizen at a time.

**Roads and the like** go in the description's `tileImprovements`, each tile with the classes built there. They are
made on the game's rules, as a worker unit's order makes one: constructed on the tile, so the rule set's `Built`
rules run, and registered in the game's `tileImprovements`. They are built before any city, so the land a city's player is shown has
them on it. The glue need do nothing: the classes are the rule set's own (civ1-world's `Road`, `Irrigation`, `Mine`),
which the scenario's data imports, and `placeOpening` refuses one that isn't in the game's
`availableTileImprovements`. Nothing checks that the terrain could take it, and a city founded on a tile still gets
what the rule set gives a city's tile.

The rule set's rules can take one away again. In Civilization a mine removes irrigation on its tile and irrigation a
mine (civ1-world's `Built` rules), so of the two listed for one tile only the later is left. A city founded on a tile
removes a mine or a fortress there (`civ1-city/Rules/City/created.ts`). `placeOpening` returns the improvements
still on the map when it is done.

Not in `placeOpening`: showing a player part of the map from the start, which the glue can do with
`game.playerWorlds.getByPlayer(player).register(...tiles)`. Not possible by any means found: painting borders, which
only exist with the Culture add-on and follow its culture.

## The calendar and the end

- Civilization's calendar is five `Year` rules with no ids. The scenario's `High` rule answers first, and the year
  survives a save and a load.
- A game counts turn 0 while it is set up, and the year is asked for then. It is the calendar's first year, as it is
  on turn 1, and never a year before the calendar begins.
- `scenarioRules` ends the game with the turn that reaches the calendar's last year, with no winner, for the reason
  `scenario-ended`, or for the calendar's `lastYearReason` if it has one (lower-case words joined by hyphens).
- **Give it a reason no rule set uses.** A host words an ending from its reason, so Civilization's `date` would be
  told in Civilization's words. Nothing in civ1-game-end asks what the reason is, and no winner is worked out: it is
  `null`. The scenario's UI package should supply the strings for its reasons. A reason needs a last year, and can't
  be `scenario-refused`. Until 0.1.1 the last year ended the game for `date`.
- **Civilization's own end date still stands** (`civ1-game-end:turn/end/date`). It asks the game's year, which is now
  the scenario's, and ends the game from 2020 to 2100 by difficulty. A calendar that never reaches 2020 never meets
  it. One that does, with a later last year or none, is ended there by Civilization unless the glue disables or
  replaces that rule.
- Civilization's retirement warning (`civ1-game-end:turn/start/retirement-warning`) reads its own end year, and never
  fires on another calendar.

## Advances

- **Cutting the list.** Take advances out of `game.advances` with `keepOnlyContent`. Goody huts then only give those
  kept.
- **What is left behind.** Taking an advance out doesn't clean up the units, buildings and governments that need it.
  They can never be built or chosen, unless given another requirement.
- **When the advances run out.** With Future Technology kept, it is the only one offered and repeats. Without it,
  nothing is offered, nothing is being researched and the research piles up, with no error. A game with no advances
  at all also ran.
- **Governments.** With their advances gone, only Despotism is ever available. Keep those advances, or bring
  governments of the scenario's own.
- **Adding one** needs `game.advances.register` and its requirements
  (`game.requirements.add(deriveRequirementsRules, …)`, from `base-science-research/lib/requirements`). Not tried in
  the test.
- Civilization II's research uses a fixed table, so its picks ignore changes to the registry (read, not tried).

## Units

A new unit needs:

1. A class extending a base type, such as `Fortifiable` or `NavalTransport`, with a name no other class in the game
   has.
2. `unitYield(Unit, attack, defence, movement)` rules (`core-unit/Rules/Yield`).
3. `buildCost(Unit, cost, idPrefix)` rules (`core-city-build/Rules/BuildCost`).
4. `unitTraits(idPrefix, Unit, …traits)` rules (`core-unit/Rules/UnitTraits`), such as `Fortifies`.
5. A `Build` rule for the advance it needs. Every matching `Build` rule must pass, so a criterion on
   `city.player().civilization()` makes a unit one civilization's alone.
6. Registering in `game.availableCityBuildItems`.

A transport also needs a `Capacity` yield rule and the `Carries(Land)` trait.

Upkeep is by government and needs nothing. A unit the scenario places and no city can build is in no registry:
call `keepLoadable` for it, or a save holding one won't load.

## A city founder of the scenario's own

A founder that isn't Civilization's Settlers, nor a class of it, needs more, because Civilization names Settlers by
class in places:

1. The unit, as above, with the `FoundsCities` and `Terraforms` traits.
2. `civ1-player:player/spawn/settlers` replaced, so each player starts with it.
3. A food `Cost` rule of its own. Civilization's is `unit instanceof Settlers` (`civ1-city/Rules/City/cost.ts`), so
   without one it eats nothing.
4. **A strategy, or the computer players never build one.** They use a founder they have, but stop expanding: 9 or 10
   cities a game against 16 to 19. A `BuildPriority` rule does nothing for a unit. What works is a `Strategy` of the
   scenario's own in `game.strategies` that handles a `CityBuild` action and chooses the founder, with a core-strategy
   `Priority` rule putting it ahead of the AI's own choice of production
   ([civ-clone/web-renderer#2365](https://github.com/civ-clone/web-renderer/issues/2365)).

## Buildings

A new building needs:

1. A class extending `CityImprovement`.
2. `buildCost` rules, and a `Build` rule for the advance it needs.
3. A maintenance `Cost` rule, if it costs gold. Computer players pay no building upkeep in Civilization.
4. Rules for what it does. One that keeps people content is a `Low` `Cost` rule yielding `CityImprovementContent`
   (civ1-city-happiness). Civilization's own table of such buildings can't be added to.
5. **A `BuildPriority` rule, or no computer player wants it.**
6. Registering in `game.availableCityBuildItems`.

## Civilizations

A civilization of the scenario's own needs only:

1. A `Civilization` subclass and its `Leader` subclasses, each a named class: a save names a leader by its class.
2. Registering them in `game.civilizations` and `game.leaders`.
3. Attributes, as `new Attribute(Type, name, value)` in `game.attributes`: `people`, `nation` and
   `colors: [fill, edge]`.
4. City names, as `new CityName(name, Type, isCapital)` in `game.cityNames`.
5. Traits for each leader in `game.traits`, if any. A leader with none played.

No national theme and no attitudes were needed for the game to run. The renderer swaps a player's colours when two
fills are too alike, so choose fills well apart from each other and from the barbarians'.

**Class names must be unique** across everything a game can load, since saves, seats and translations all go by
them. `Chinese` is taken. `checkScenario` finds two classes of one name within a description, and nothing can find a
clash with a package the scenario doesn't name.

## The save trap

A save names each thing by its class. As a game starts or loads, it gathers the classes it knows from its registries
(core-save-game's `registerClasses`). A class taken out of a registry is no longer known, and it can still enter
play:

- a goody hut gives a Horseman or a Swordman (`civ1-goody-hut/Rules/GoodyHut/unit.ts`, a rule with no id);
- the barbarians land with a Sail, Swordmen and a Diplomat, rise up near cities, and build in cities they take.

A save holding one then fails to load with `Unknown entity type 'Horseman'`
([civ-clone/web-renderer#2355](https://github.com/civ-clone/web-renderer/issues/2355)). So:

- **Take content out with `removeContent` or `keepOnlyContent`**, never with a bare `unregister`.
- Call `keepLoadable` for any class that is put into play without being in a registry.
- To keep Civilization's units out altogether, disable the barbarians' rules above. The goody hut's rule has no id,
  so it can only be taken out with every other rule of its class
  ([civ-clone/web-renderer#2356](https://github.com/civ-clone/web-renderer/issues/2356)).

A save also records the plugins it was made with, and is refused where one is missing. So a scenario's save loads
only where the scenario is installed.

## Installing a scenario in web-renderer

web-renderer's build takes every installed `@civ-clone` package with a `main` for a plugin, and refuses one that no
set loads (`tools/lib/pluginSets.js`: "is installed, but no set loads it"). core-scenario has a `main`, so it can't
be installed there on its own. The scenario's plugin lists it in its `dependencies`, and the plugin is in a set's
`plugins` or is an add-on, in web-renderer's `package.json`: a set loads what its plugins depend on. A copy with no
such plugin goes in `civ-clone.excludes` there, as `core-scenario`.

## Checking a scenario

In the scenario's own tests:

```ts
import { checkScenario } from '@civ-clone/core-scenario';

expect(checkScenario(threeKingdoms)).eql([]);
```

It finds, with no game needed: a map whose rows don't fit its size or whose letters the legend hasn't; a start tile
or a city off the map or in the sea; two cities of one name or on one tile; a tile two seats claim, as a start, a
city or where a unit stands; a seat with two capitals, no leader or another civilization's leader; a unit count that
isn't from 1 to 50, or gold that isn't a whole number; a relation with a civilization that has no seat; a calendar
that doesn't move forwards; and two classes of one name. It never throws, whatever it is given: a description with a
part missing or of the wrong kind is told as a problem.

It can't find what only a game shows: whether the rule set lets a city stand on that terrain, whether a unit can
stand where it is put (a ship on land), or whether the seats' colours are far enough apart, which is the renderer's
check.
