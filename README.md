# 404 Adventure

A small text adventure that doubles as a "page not found" page. The engine is
plain JavaScript with no runtime dependencies, and the story is a YAML file.

## Build

The story in `example/gameData.yaml` is turned into `example/gameData.js`, which
is committed. You only need to build after editing the YAML:

```sh
npm install
npm run build
```

The build warns about mistakes in the story: rooms, states and items that are
used but do not exist, and rooms without a name.

Run the tests (after building) with `npm test`.

## Play

Open `example/404.html` in a browser. No server is needed.

The page loads the engine from `source/`. This command also puts a copy of the
engine in `example/`, so that the folder has everything the page needs:

```sh
npm run build -- --copy
```

Use it before you put the `example/` folder on a website, or if you open the page
in Safari, which blocks local files outside the folder of the page. Git ignores
the copy. Run the command again after you edit the engine.

## Layout

| Path | Contents |
| --- | --- |
| `source/textgame.js` | the engine |
| `example/gameData.yaml` | the story |
| `example/404.html`, `404.js`, `customStyles.css` | the page, which looks like an old video terminal |
| `example/favicon.png`, `touchIcon.png` | the icons for the browser tab and for phones |
| `example/crtTerminal.js` | prints the responses letter by letter, and fades the older ones |
| `example/enchantedToolbar.js` | the toolbar at the top of the screen, while the player carries it |
| `example/helpWindow.js` | the window with the instructions |
| `example/terminalSounds.js` | the beeps and the hard drive, made with the Web Audio API |

## Using the engine

```js
const game = new Game(gameData, "theGame"); // the container ID is optional
game.focus();
game.externalInput("help", true); // only commands listed in allowedExternalInput
game.typeCommand("look"); // the same as typing it, so it counts as a move
game.isCarrying("toolbar"); // true or false, by any word of the item's name
game.getProgress(); // { score, moves, achievements }
window.addEventListener("gameEvent", (event) => console.log(event.detail));
```

### Saving

The engine saves the game in `localStorage` after every move, and continues from
there on the next visit. `save` shows the same data as a code that the player can
copy, and `load` followed by that code brings it back. A save holds the room,
score, moves, achievements, inventory, start time, move count, all states, and
what lies in every room.

`restart` and `load` replace the current game, so they ask for a YES first. These
commands and `save` do not count as moves.

Three top-level keys in the story change this:

* `autosave: false` turns it off. It is on by default.
* `saveKey` is the name in `localStorage` (default `textGameSave`). Give every
  game on the same site its own name.
* `finishedState` is the name of a global state. When it is true, the story is
  over, and the next visit starts a new game.

### Command history

The UP key brings back earlier commands, and DOWN goes forward again. The list is
not saved, so it is empty when the page opens. `commandHistory: false` at the top
level of the story turns it off. It is on by default.

### Winning

The story sends the event `win` at the end. The page in `example/` then stores
the progress in `localStorage` under `404adventure`, so that other pages on the
same site can show a badge. Only the win with the best score is kept. The story
also sends `toolbarRemoved`, which plays a sound.

### Help and BACK

`help` in the story is an entry like any other, so it can be a text. Here it sends
the event `help`, and the page opens a window. BACK in the first room and the
link in the introduction send `goBack`. The page then does the same as the BACK button of the browser, or goes
to the home page if there is no earlier page.

## Styles

The engine has no styles of its own. It gives names to the elements that it
makes, so that a page can style them. `example/customStyles.css` shows one way:

| Selector | Element |
| --- | --- |
| `#history` | everything that was printed so far |
| `#input` | the line where the player types |
| `.gameSpan` | both of the above |
| `.historytext` | every piece of printed text |
| `.historytext.longWord` | what the player typed |
| `.historytext.highlight1` | the score, and the error when a save does not load |
| `.historytext.highlight2` | achievements and points |
| `.historytext a` | a link in a text |

A story can add its own names. The `style` of a `text` action becomes one more
class next to `historytext`.

The page also has to give the element around the game a height and
`overflow-y: scroll`, because the engine scrolls it to the newest text.

## Story format

Top level keys: `start`, `autosave`, `saveKey`, `finishedState`,
`commandHistory`, `intro`, `about`, `help`, `states` (global values, true/false or numbers),
`allowedExternalInput`, `noHint`, `missingPlace`, `inventory` (what the player
starts with), `aliases`, `items`, `variables`, `globalActions`, `onTurn` and
`places`.

Each room in `places` can have `name`, `look`, `directions`, `actions`,
`states`, `objects`, `specialTake`, `specialDrop`, `hint`, `onEnter` and
`onTurn`.

* `look` maps a word to what the player sees. `default` describes the room.
* `directions` maps a direction to `place: roomName`, or to any entry below.
* `actions` maps a verb, then a target, to an entry. A `default` target handles
  the verb on its own.
* `onEnter` is an entry that runs when the player arrives. `onTurn` runs after
  every command that the player types in the room.
* The top-level `onTurn` does the same in every room.
* `anyWords` in a verb is used when words follow the verb, but none of them match.
* `variables` gives names to values that are worked out during play. Write
  `{name}` in a text to show one. Each has a `value` (`startTime`, `currentTime`,
  `score` or `moves`), and times can have `addMinutes`. `startTime` is the local
  time when the game started, and it is kept in save codes.
* `globalActions` has the same format as `actions`, and works in every room that
  does not have its own version.
* `aliases` maps other words to a verb. They are tried last.
* `items` maps a word to `look` (what the player sees when looking at the item)
  and `noDrop` (what happens instead of dropping it).
* A key can list several words with slashes, such as `computer/terminal`.

An entry is a string, a list of entries, or an action. In strings, `<br>` starts
a new line and `[text](https://...)` is a link.
`[text](event:name)` is a link that sends that event to the page, and is not a
move. Any action can chain another one with `doMore`.

| `action` | Fields | Effect |
| --- | --- | --- |
| `goTo` | `destination` | move to a room |
| `type` | `command` | run a command as if the player typed it |
| `text` | `text`, optional `breakLine`, `style`, `scroll` | print text |
| `breakLine` | none | add a line break |
| `clearLine` | none | add an empty line |
| `random` | `choices` | pick one entry at random |
| `toggle` | `state` | flip a state |
| `setTrue` | `state` | set a state to true |
| `setFalse` | `state` | set a state to false |
| `setTo` | `state`, `value` | set a state to any value, such as a number |
| `add` | `state`, `amount` | add to a state that is a number |
| `condition` | `test`, `state`, `if`, `else` | compare each item in `test` with the value at the same position in `state` |
| `moveItem` | `item`, `to` | move an item to a room, `here` (the current room), `inventory` or `nowhere` |
| `locateItem` | `item`, `text` | print text with the name of the room that has the item in place of `{place}` |
| `emitEvent` | `detail` | dispatch a `gameEvent` on `window` |
| `achievement` | `description`, `points` | record an achievement and add points, once |
| `score` | `text`, `points` | print text and add points |
| `startCount` | none | start counting moves |
| `stopCount` | none | stop counting moves |
| `checkCount` | `checks` | run the entry with the highest move count reached, else `default` |

A `test` item is one of these:

* a state name (the room's state first, then the global one)
* `{item: word}`, true when the player carries a matching object
* `{here: word}`, true when the object is carried or lies in the room
* `{score: number}`, true when the player has at least that many points

## License

* **Engine:** MIT, see `LICENSE`. This covers `source/`, `test/` and
  `createGameData.js`.
* **Game content:** copyright 2016-2026 Ivaylo Getov. This covers everything in
  `example/`: the story, the page, and the look and sounds of the terminal. The
  MIT license does not apply to it. See `example/LICENSE`.
