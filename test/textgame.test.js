// Runs the engine and the built story data against a tiny fake DOM.
// Run `npm run build` first if the YAML has changed.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const readRepoFile = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const scripts = `${readRepoFile("source/textgame.js")}
${readRepoFile("example/gameData.js")}`;

function createElement() {
  return {
    children: [],
    textContent: "",
    listeners: {},
    offsetHeight: 0,
    scrollTop: 0,
    scrollHeight: 0,
    focusCount: 0,
    appendChild(child) { this.children.push(child); },
    addEventListener(type, listener) { this.listeners[type] = listener; },
    focus() { this.focusCount += 1; },
    set innerHTML(html) { this.children = []; },
    querySelector(selector) { return this.elements[selector]; }
  };
}

function textOf(node) {
  if (node.text !== undefined) { return node.text; }
  if (node.isBreak) { return "\n"; }
  return node.children.map(textOf).join("");
}

// a localStorage that can be handed to a second game, like a page that reloads
function createStorage() {
  const entries = new Map();
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => { entries.set(key, String(value)); },
    removeItem: (key) => { entries.delete(key); }
  };
}

// `prepare` can edit the story data before the game is created
function startGame(prepare = () => {}, localStorage = createStorage()) {
  const container = createElement();
  const input = createElement();
  const history = createElement();
  container.elements = { "#input": input, "#history": history };
  const events = [];
  let saveCode = "";

  const window = {
    TextEncoder,
    TextDecoder,
    structuredClone,
    localStorage,
    console: { log() {}, warn() {}, error() {} },
    CustomEvent: class { constructor(type, { detail }) { this.detail = detail; } },
    getSelection: () => ({ selectAllChildren() {}, collapseToEnd() {} }),
    dispatchEvent(event) { events.push(event.detail); },
    prompt: (message, code) => { saveCode = code; },
    document: {
      getElementById: (id) => (id === "theGame" ? container : null),
      createElement: (tag) => (tag === "br" ? { isBreak: true } : createElement()),
      createTextNode: (text) => ({ text })
    }
  };
  window.window = window;
  vm.createContext(window);
  vm.runInContext(scripts, window);
  // the clock of the game, which is separate from the clock of the tests
  const setClock = (hours, minutes) => vm.runInContext(
    `Date.prototype.getHours = () => ${hours}; Date.prototype.getMinutes = () => ${minutes};`, window);
  prepare(window.gameData, setClock);
  vm.runInContext("var game = new Game(gameData);", window);

  // types a command, presses ENTER and returns what was printed
  function say(command) {
    const childrenBefore = history.children;
    const before = childrenBefore.length;
    input.textContent = command;
    input.listeners.keydown({ key: "Enter", preventDefault() {} });
    // restart and load empty the history, which replaces the list
    const printed = history.children === childrenBefore ? history.children.slice(before) : history.children;
    return printed.map(textOf).join("\n");
  }

  // presses a key that is not a letter, and returns what is in the input then
  function press(key) {
    input.listeners.keydown({ key, preventDefault() {} });
    return input.textContent;
  }

  return {
    press,
    externalInput: (command) => window.game.externalInput(command, false),
    say,
    sayAll: (...commands) => commands.map(say).join("\n"),
    save: () => { say("save"); return saveCode; },
    gameData: window.gameData,
    typeCommand: (command) => window.game.typeCommand(command),
    isCarrying: (item) => window.game.isCarrying(item),
    getProgress: () => window.game.getProgress(),
    // everything that is on the page now
    screen: () => textOf(history),
    // the addresses of all links that are on the page now
    linkAddresses: () => {
      const collect = (node) => [node.href, ...(node.children ?? []).flatMap(collect)];
      return collect(history).filter((address) => address !== undefined);
    },
    findLink: (text) => {
      const search = (node) => (node.href !== undefined && textOf(node) === text ? node
        : (node.children ?? []).map(search).find((found) => found !== undefined));
      return search(history);
    },
    events,
    container,
    input
  };
}

const toCertificate = ["use switch", "s", "e", "d", "e", "sw", "s", "take certificate"];
const certificate = "an SSL certificate with a shiny foil stamp";
const map = "a map on a piece of paper";

test("a save keeps doors, items and global states", () => {
  const first = startGame();
  first.sayAll(...toCertificate, "e", "sw", "n", "s");
  const code = first.save();

  const second = startGame();
  second.say(`load ${code.toUpperCase()}`);
  assert.match(second.say("i"), /SSL certificate/);
  // the certificate door was left open, and it opens without the certificate
  second.sayAll("drop certificate", "n");
  assert.match(second.say("look door"), /sunlight|swings easily/);
  // walk back through the maze to the server room
  second.sayAll("s", "take certificate", "n", "n", "e", "n", "ne", "u", "w", "n");
  assert.match(second.say("look switch"), /OFF position/);
  assert.doesNotMatch(second.say("s"), /Definitely Locked/);
});

test("a taken item is not duplicated or lost by loading", () => {
  const game = startGame();
  game.sayAll("use switch", "s", "e", "d", "e", "sw", "s");
  const beforeTaking = game.save();
  game.say("take certificate");
  const afterTaking = game.save();

  game.sayAll(`load ${beforeTaking}`, "yes");
  assert.match(game.say("look"), /SSL CERTIFICATE/);
  game.sayAll(`load ${afterTaking}`, "yes");
  assert.doesNotMatch(game.say("look"), /SSL CERTIFICATE/);
  assert.strictEqual(game.say("i").split(certificate).length - 1, 1);
  assert.deepStrictEqual([...game.gameData.places.data6.objects], [certificate]);
});

test("a bad save code changes nothing", () => {
  const game = startGame();
  game.sayAll("use switch", "s");
  for (const badCode of ["zzzz!", "abcd", "70"]) {
    assert.match(game.say(`load ${badCode}`), /Error loading data\./);
  }
  assert.match(game.say("look"), /short east\/west hallway/);
});

test("conditions are compared position by position", () => {
  const game = startGame((gameData) => {
    gameData.places.serverRoom.actions.zap = {
      default: { action: "condition", test: ["doorLocked", "switchBroken"], state: [false, true], if: "MATCHED", else: "NO MATCH" }
    };
  });
  assert.match(game.say("zap"), /NO MATCH/);
  assert.deepStrictEqual([...game.gameData.places.serverRoom.actions.zap.default.state], [false, true]);
});

test("punctuation in take and drop does not throw", () => {
  const game = startGame();
  game.sayAll(...toCertificate.slice(0, -1));
  for (const command of ["take (", "take c++", "take [", "drop (", "drop c++"]) {
    assert.doesNotThrow(() => game.say(command));
  }
  assert.match(game.say("take ssl"), /You picked up/);
  assert.doesNotThrow(() => game.say("drop *"));
});

test("articles and fillers are ignored", () => {
  const game = startGame();
  assert.match(game.say("look at the door"), /steel security door/);
  assert.match(game.say("use the switch"), /door releases/);
  assert.doesNotMatch(game.say("open the door"), /don't/);
  assert.match(game.say("look"), /short east\/west hallway/);
  assert.match(game.say("go to the north"), /COMPUTER TERMINAL/);
});

test("restart resets the whole world", () => {
  const game = startGame();
  game.sayAll(...toCertificate);
  assert.match(game.say("restart"), /Type YES to restart/);
  assert.match(game.say("yes"), /blinking cursor/);
  assert.doesNotMatch(game.say("i"), /certificate/);
  assert.match(game.say("score"), /0 points after 1 moves/);
  assert.match(game.say("look switch"), /ON position/);
  assert.match(game.say("s"), /Definitely Locked/);
});

test("counts of zero and counts started on move zero are counted", () => {
  const checks = { default: "NOT COUNTING", 0: "ZERO", 2: "TWO" };
  const game = startGame((gameData) => {
    gameData.places.serverRoom.actions.tick = { default: { action: "startCount" } };
    gameData.places.serverRoom.actions.tock = { default: { action: "checkCount", checks } };
    gameData.places.serverRoom.actions.both = {
      default: { action: "startCount", doMore: { action: "checkCount", checks } }
    };
    gameData.allowedExternalInput = ["tick"];
  });
  assert.match(game.say("tock"), /NOT COUNTING/);
  // started and checked within the same move
  assert.match(game.say("both"), /ZERO/);

  // input sent by the page is not a move, so this count starts on move zero
  game.sayAll("restart", "yes");
  game.externalInput("tick");
  assert.match(game.say("tock"), /ZERO/);
  assert.match(game.say("tock"), /TWO/);
});

test("clicking the game focuses the input", () => {
  const game = startGame();
  const before = game.input.focusCount;
  game.container.listeners.click();
  assert.strictEqual(game.input.focusCount, before + 1);
});

test("consecutive pieces of text are separated by a space", () => {
  const game = startGame();
  // say() puts a line break between pieces, which the browser would not show
  const paragraph = game.say("look").replaceAll("\n", "");
  assert.match(paragraph, /to the south\. A metal PIPE/);
});

test("missing rooms and missing hints still print something", () => {
  const removeRoomAndHint = (gameData) => {
    delete gameData.places.computerPrompt;
    delete gameData.places.serverRoom.hint;
  };
  const incomplete = startGame(removeRoomAndHint);
  assert.match(incomplete.say("use computer"), /nothing there yet/);
  assert.match(incomplete.say("hint"), /Try LOOKING around/);
});

/////////////////////////
// Whole story

const terminal = ["use terminal", "read mail", "read logs", "status", "exit"];
const power = ["use switch", "use switch"];
const takeDrive = ["s", "e", "n", "take usb", "s"];
const mazeToCertificate = ["d", "e", "sw", "s", "take certificate"];
const outOfDoor443 = ["e", "sw", "n", "s", "close door"];
const woods = [
  "s", "s", "take cookie", "w", "e",
  "s", "wait", "wait", "wait", "s",
  "e", "w",
  "s", "s", "s", "clear cookies", "s", "s", "s"
];
const wizard = ["next", "next", "no", "next", "ride cart"];
const coldStorage = [
  "s", "open door 22", "talk to receptionists", "e", "talk to jim", "trust fall", "w", "s",
  "w", "w", "move teapot", "take ice",
  "e", "e", "e", "wait", "wait", "wait",
  "e", "copy", "w", "w", "n", "n", "n", "n"
];
const homeByDoor443 = ["n", "n", "e", "e", "n"];
const plugIn = ["insert usb", "flip usb", "flip usb"];

const upToDriver = [...terminal, ...power, ...takeDrive, ...mazeToCertificate, ...outOfDoor443, ...woods, ...wizard];
const upToField = [...upToDriver, ...coldStorage];

test("a perfect game scores 404 points and reports the win", () => {
  const game = startGame();
  game.sayAll(...upToField);
  assert.match(game.say("look"), /middle of a grass field/);
  game.sayAll(...homeByDoor443, ...plugIn);
  assert.match(game.say("press button"), /200 OK[^]*PERFECT SCORE FOUND/);
  assert.strictEqual(game.getProgress().score, 404);
  assert.deepStrictEqual(game.events, ["win"]);
});

test("the man in the middle can be fixed in time", () => {
  const game = startGame();
  game.sayAll(...upToField);
  assert.match(game.sayAll("ne", "n"), /Let me hold that/);
  game.sayAll("e", "e", "n");
  assert.match(game.sayAll(...plugIn), /PUBLISHING IN 5/);
  assert.match(game.say("press button"), /DELETE them first/);
  assert.match(game.say("delete adverts"), /delete the adverts/);
  assert.match(game.say("press button"), /PERFECT SCORE FOUND/);
});

test("running out of time costs the bonus, not the game", () => {
  const game = startGame();
  game.sayAll(...upToField, "ne", "n", "e", "e", "n", ...plugIn);
  assert.match(game.sayAll("wait", "wait", "wait", "wait", "wait"), /Engagement is up/);
  game.say("delete adverts");
  assert.match(game.say("press button"), /could not be found/);
  assert.strictEqual(game.getProgress().score, 374);
});

test("trolls get bigger when somebody talks to them", () => {
  const game = startGame((gameData) => { gameData.start = "trollBridge"; });
  assert.match(game.sayAll("ignore them", "ignore them"), /IGNORE me/);
  assert.match(game.say("feed the troll"), /trolls|bigger|more of each/);
  assert.match(game.sayAll("ignore", "ignore"), /IGNORE me/);
  assert.match(game.say("ignore"), /The bridge is free/);
  assert.match(game.say("say hello"), /nobody left/);
  assert.match(game.say("s"), /south side of the bridge/);
});

test("looking does not count as ignoring, and leaving starts the count again", () => {
  const game = startGame((gameData) => { gameData.start = "trollBridge"; });
  assert.doesNotMatch(game.sayAll("look", "look trolls", "i", "hint", "look sign"), /bridge is free/);
  game.sayAll("ignore", "ignore", "n", "s");
  assert.doesNotMatch(game.sayAll("ignore", "ignore"), /bridge is free/);
  assert.match(game.say("ignore"), /bridge is free/);
});

test("trolls have an answer to everything", () => {
  const game = startGame((gameData) => { gameData.start = "trollBridge"; });
  assert.match(game.say("argue about tabs"), /same line/);
  assert.match(game.say("say sorry"), /ADMIT it/);
  for (const command of ["talk", "say you are all wrong about cheese", "reply", "argue", "hello", "hit the troll"]) {
    assert.doesNotMatch(game.say(command), /I don't|What are you trying/, command);
  }
});

test("the time in the logs is the time when the game started, also after loading", () => {
  const first = startGame((gameData, setClock) => setClock(23, 59));
  assert.match(first.sayAll("use terminal", "logs"), /DAY 9, 23:59 One visitor[^]*DAY 9, 00:00/);
  const later = startGame((gameData, setClock) => setClock(8, 5));
  assert.match(later.sayAll("use terminal", "logs"), /DAY 9, 08:05 One visitor/);
  later.sayAll(`load ${first.save()}`, "yes");
  assert.match(later.say("logs"), /DAY 9, 23:59 One visitor/);
});

test("the prince opens a casino, and revoking the certificate closes it", () => {
  const game = startGame((gameData) => {
    gameData.start = "phishingHole";
    gameData.inventory.push(certificate, "a USB drive that says QUANTUM READY");
    gameData.states.driveLoaded = true;
    gameData.places.phishingHole.directions.up = { place: "smallOffice" };
  });
  game.sayAll("give certificate", "fish");
  assert.match(game.say("up"), /online CASINO/);
  assert.match(game.say("insert usb"), /slot is busy/);
  assert.match(game.say("press button"), /REVOKE/);
  assert.match(game.say("hint"), /REVOKE/);
  assert.match(game.say("revoke certificate"), /You choose PRINCE/);
  assert.doesNotMatch(game.say("look"), /ONLINE/);
  assert.match(game.sayAll(...plugIn, "press button"), /200 OK/);
});

test("touching a pop-up flower blocks the way until three are closed", () => {
  const game = startGame((gameData) => { gameData.start = "popupThicket"; });
  assert.match(game.say("pick a flower"), /counts as a click/);
  assert.match(game.sayAll("s", "w"), /CLOSE the flowers first[^]*CLOSE the flowers first/);
  game.sayAll("close flower", "close flower");
  assert.match(game.say("close it"), /see the paths again/);
  assert.match(game.say("s"), /paths from the woods combine/);
});

test("the spiders in the woods can be looked at, but they do not talk", () => {
  const game = startGame((gameData) => { gameData.start = "deepWoods"; });
  assert.match(game.say("look"), /SPIDERS the size of dogs/);
  assert.match(game.say("look spiders"), /AI crawlers/);
  assert.match(game.say("talk to the spiders"), /Nobody answers|I don't think you can do that/);
});

test("every path through the woods leads to the railroad", () => {
  for (const start of ["deepWoods", "ghostTown", "popupThicket"]) {
    const game = startGame((gameData) => { gameData.start = start; });
    assert.match(game.say("s"), /paths from the woods combine/);
    for (const direction of ["e", "west", "up"]) {
      assert.match(game.say(direction), /man behind the screen|dragon/, direction);
    }
    for (const command of ["talk", "talk man", "talk to the dm"]) {
      assert.match(game.say(command), /not being railroaded/, command);
    }
    assert.match(game.say("s"), /crooked tower/);
  }
});

test("the toolbar stays for the ride, and three tries remove it", () => {
  const game = startGame((gameData) => { gameData.start = "wizardTower"; });
  assert.match(game.sayAll("next", "next"), /mutters something very quietly/);
  assert.match(game.say("ask the wizard what he said"), /allowed to say NO/);
  game.sayAll("next", "next", "s");
  assert.match(game.say("i"), /Enchanted Toolbar/);
  assert.match(Array.from({ length: 300 }, () => game.say("wait")).join(""), /toolbar/i);
  game.sayAll("remove toolbar", "remove toolbar");
  assert.match(game.say("i"), /Enchanted Toolbar/);
  assert.strictEqual(game.isCarrying("toolbar"), true);
  assert.deepStrictEqual(game.events, []);
  assert.match(game.say("remove toolbar"), /see the sky again/);
  assert.deepStrictEqual(game.events, ["toolbarRemoved"]);
  assert.strictEqual(game.isCarrying("toolbar"), false);
  assert.doesNotMatch(game.say("i"), /Toolbar/);
});

test("BACK leaves the page, but only from the first room", () => {
  for (const command of ["back", "go back", "Back.", "go to the back"]) {
    const game = startGame();
    assert.match(game.screen(), /You can go back to wherever you came from/);
    game.say(command);
    assert.deepStrictEqual(game.events, ["goBack"], command);
  }
  const game = startGame();
  game.sayAll("use switch", "s", "back", "go back");
  assert.deepStrictEqual(game.events, []);
});

test("the link in the introduction leaves the page, and is not a move", () => {
  const game = startGame();
  game.sayAll("use switch", "s");
  let wasPrevented = false;
  game.findLink("back").listeners.click({ preventDefault() { wasPrevented = true; } });
  assert.deepStrictEqual(game.events, ["goBack"]);
  assert.ok(wasPrevented);
  assert.strictEqual(game.getProgress().moves, 2);
});

test("HELP opens the window of the page, typed or from the button", () => {
  const game = startGame();
  game.say("help");
  const before = game.screen();
  game.externalInput("help");
  assert.deepStrictEqual(game.events, ["help", "help"]);
  // the button prints nothing
  assert.strictEqual(game.screen(), before);
});

test("UP and DOWN go through the earlier commands", () => {
  const game = startGame();
  assert.strictEqual(game.press("ArrowUp"), "");
  game.sayAll("look", "look", "Look Door", "i");
  // commands that the page sends were not typed
  game.externalInput("help");
  game.input.textContent = "use sw";
  // the repeated command is there once, and the list stops at the oldest one
  assert.deepStrictEqual(["ArrowUp", "ArrowUp", "ArrowUp", "ArrowUp"].map(game.press), ["i", "Look Door", "look", "look"]);
  // and the unfinished one is still there at the end
  assert.deepStrictEqual(["ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown"].map(game.press), ["Look Door", "i", "use sw", "use sw"]);
  // a recalled command can be sent, and is the newest one after that
  game.press("ArrowUp");
  game.press("ArrowUp");
  game.press("Enter");
  assert.strictEqual(game.press("ArrowUp"), "Look Door");
  assert.strictEqual(game.press("ArrowUp"), "i");
});

test("the command history can be turned off", () => {
  const game = startGame((gameData) => { gameData.commandHistory = false; });
  game.say("look");
  assert.strictEqual(game.press("ArrowUp"), "");
  const byDefault = startGame((gameData) => { delete gameData.commandHistory; });
  byDefault.say("look");
  assert.strictEqual(byDefault.press("ArrowUp"), "look");
});

test("the buttons on the toolbar give hints, look around and read the stars", () => {
  const game = startGame((gameData) => { gameData.start = "wizardTower"; });
  assert.match(game.say("horoscope"), /no toolbar to ask/);
  game.sayAll("next", "next", "next");
  const { moves } = game.getProgress();
  game.externalInput("horoscope");
  assert.match(game.screen(), /(ARIES|TAURUS|GEMINI|CANCER|LEO|VIRGO|LIBRA|SCORPIO|SAGITTARIUS|CAPRICORN|AQUARIUS|PISCES): /);
  assert.strictEqual(game.getProgress().moves, moves);
  // the same as typing the word, down to the move
  game.typeCommand("look");
  assert.match(game.screen(), /> look\n/);
  assert.strictEqual(game.getProgress().moves, moves + 1);
});

test("only door 22 leads into cold storage", () => {
  const game = startGame((gameData) => { gameData.start = "offsiteDoor"; });
  assert.match(game.say("look card"), /DOOR 22/);
  assert.match(game.sayAll("s", "open door", "use card"), /pick one/);
  for (const number of [21, 23, 25, 53, 80, 443, 3389, 8080]) {
    assert.doesNotMatch(game.say(`open door ${number}`), /freezing lobby|don't think/, `door ${number}`);
  }
  assert.match(game.say("use card on door 22"), /freezing lobby/);
  assert.match(game.sayAll("n", "s"), /freezing lobby/);
});

test("every door at cold storage has a link", () => {
  for (const number of [21, 22, 23, 25, 53, 80, 443, 3389, 8080]) {
    const game = startGame((gameData) => { gameData.start = "offsiteDoor"; });
    // without the key card, door 22 stays closed, and the links of the next room do not count
    game.say("drop card");
    const linksBefore = game.linkAddresses().length;
    game.say(`open door ${number}`);
    assert.ok(game.linkAddresses().length > linksBefore, `door ${number}`);
  }
});

test("the trust fall gives points once", () => {
  const game = startGame((gameData) => { gameData.start = "meetingRoom"; });
  assert.match(game.sayAll("talk to jim", "yes"), /Caught Exception/);
  assert.match(game.say("trust fall"), /AGAIN/);
  assert.strictEqual(game.getProgress().score, 10);
});

test("the teapot makes tea and refuses coffee", () => {
  const game = startGame((gameData) => { gameData.start = "coldAisleFour"; });
  assert.match(game.say("brew coffee"), /I'm a TEAPOT/);
  assert.match(game.say("brew some tea"), /cup of tea/);
  assert.match(game.sayAll("e", "e"), /faintly British/);
});

test("without a cookie there is no redirect loop", () => {
  const game = startGame((gameData) => { gameData.start = "signpost302"; });
  assert.match(game.say("s"), /deep in the woods/);
});

test("cookies cannot be dropped, and hints lead out of the loop", () => {
  const game = startGame((gameData) => { gameData.start = "crumbTrail"; });
  assert.match(game.sayAll("take cookie", "drop cookie"), /only CLEAR them/);
  game.sayAll("s", "wait", "wait", "wait", "s", "s");
  for (const loop of [1, 2]) {
    assert.match(game.say("s"), /at a crossing[^]*right where you were last time/, `loop ${loop}`);
  }
  assert.match(game.say("s"), /at a crossing[^]*TOO MANY REDIRECTS/);
  assert.match(game.sayAll("s", "hint"), /TOO MANY REDIRECTS[^]*Type CLEAR COOKIES/);
  game.say("eat cookie");
  assert.match(game.say("s"), /deep in the woods/);
});

test("a lost key card can be found again", () => {
  const game = startGame();
  game.say("drop card");
  game.gameData.places.serverRoom.directions.up = { place: "offsiteDoor" };
  assert.match(game.sayAll("up", "open door 22"), /You left it in the server room\./);
  assert.match(game.say("hint"), /You left it in the server room\./);
});

test("the certificate can be fished back out of the pond", () => {
  const game = startGame((gameData) => {
    gameData.start = "phishingHole";
    gameData.inventory.push("an SSL certificate with a shiny foil stamp");
  });
  assert.match(game.say("give certificate to prince"), /into the pond/);
  assert.doesNotMatch(game.say("i"), /certificate/);
  assert.match(game.say("use the rod"), /still shiny/);
  assert.match(game.say("i"), /certificate/);
  assert.doesNotMatch(game.say("e"), /Achievement/);
});

test("a forgotten USB drive is replaced, and there is only ever one", () => {
  const game = startGame((gameData) => {
    gameData.start = "copyRoom";
    gameData.inventory.push("a slightly damp backup tape");
  });
  assert.match(game.say("insert tape"), /needs a USB drive/);
  assert.match(game.say("take spare"), /stops existing/);
  assert.match(game.say("copy"), /COPY COMPLETE/);
  assert.match(game.say("take spare"), /already have one/);
});

test("the dashboard needs power", () => {
  const game = startGame();
  game.sayAll("use switch", ...takeDrive, "n");
  assert.match(game.say("press button"), /There is no power/);
  assert.match(game.say("insert usb"), /needs power first/);
});

test("a save in the middle of the story can be finished", () => {
  const game = startGame();
  game.sayAll(...upToField);
  const later = startGame();
  const saveCode = game.save();
  // browsers may cut off long texts in a prompt
  assert.ok(saveCode.length < 1900, `save code has ${saveCode.length} characters`);
  later.say(`load ${saveCode}`);
  later.sayAll(...homeByDoor443, ...plugIn, "press button");
  assert.strictEqual(later.getProgress().score, 404);
});

const saveKey = "404adventureSave";
const reload = (storage, prepare) => startGame(prepare, storage);

test("a perfect game survives a reload after every move", () => {
  const storage = createStorage();
  let game = reload(storage);
  for (const command of [...upToField, ...homeByDoor443, ...plugIn]) {
    game.say(command);
    const saved = storage.getItem(saveKey);
    game = reload(storage);
    assert.match(game.screen(), /Welcome back!/, command);
    // continuing changes nothing: the next save would be the same
    game.externalInput("help");
    assert.strictEqual(storage.getItem(saveKey), saved, command);
  }
  game.say("press button");
  const { score, moves, achievements } = game.getProgress();
  assert.deepStrictEqual([score, moves, achievements.length], [404, 81, 16]);
});

test("the next visit after a win starts a new game", () => {
  const storage = createStorage();
  const game = reload(storage);
  game.sayAll(...upToField, ...homeByDoor443, ...plugIn, "press button");
  // the player can still walk around on this visit
  game.say("look");
  const code = game.save();

  const next = reload(storage);
  assert.doesNotMatch(next.screen(), /Welcome back/);
  assert.match(next.screen(), /blinking cursor/);
  const { score, moves } = next.getProgress();
  assert.deepStrictEqual([score, moves], [0, 0]);
  // the new game is saved like any other
  next.say("use switch");
  assert.match(reload(storage).screen(), /Welcome back/);

  // a code from a finished game still loads, and a story can leave the key out
  assert.match(startGame().say(`load ${code}`), /You won!|Jim/);
  const other = createStorage();
  other.setItem(saveKey, code);
  assert.match(reload(other, (gameData) => { delete gameData.finishedState; }).screen(), /Welcome back/);
});

test("the autosave and the save command hold the same data", () => {
  const storage = createStorage();
  const game = reload(storage);
  game.sayAll(...toCertificate);
  const code = game.save();
  assert.strictEqual(storage.getItem(saveKey), code);
  // and a loaded code becomes the new autosave
  const otherStorage = createStorage();
  reload(otherStorage).say(`load ${code}`);
  assert.match(reload(otherStorage).say("i"), /SSL certificate/);
});

test("restart asks first, and only YES erases the autosave", () => {
  const storage = createStorage();
  const game = reload(storage);
  game.sayAll("use switch", "s");
  const saved = storage.getItem(saveKey);

  // the question and the answer are not moves. N is an answer here, not north.
  for (const answer of ["no", "n"]) {
    assert.match(game.say("restart"), /0 points after 2 moves[^]*Type YES/);
    assert.match(game.say(answer), /Nothing was erased/);
    assert.strictEqual(storage.getItem(saveKey), saved);
  }
  // any other command keeps the game too, and is carried out
  game.say("restart");
  assert.match(game.say("look"), /short east\/west hallway/);
  // the question is forgotten by then
  assert.doesNotMatch(game.say("yes"), /blinking cursor/);
  assert.strictEqual(game.getProgress().moves, 4);

  game.say("restart");
  assert.match(game.say("yes"), /blinking cursor/);
  assert.strictEqual(storage.getItem(saveKey), null);
  assert.doesNotMatch(reload(storage).screen(), /Welcome back/);
});

test("load asks before it replaces a game, and only YES does it", () => {
  const other = startGame();
  other.sayAll(...toCertificate);
  const code = other.save();

  const storage = createStorage();
  const game = reload(storage);
  game.sayAll("use switch", "s");
  const saved = storage.getItem(saveKey);
  const question = game.say(`load ${code}`);
  assert.match(question, /load a game with 0 points after 8 moves\?[^]*0 points after 2 moves\.\nType YES to load/);
  // the long code itself is not repeated on the screen
  assert.ok(!question.includes(code));
  assert.match(game.say("no"), /Nothing was erased/);
  assert.strictEqual(storage.getItem(saveKey), saved);
  assert.match(game.say("look"), /short east\/west hallway/);

  game.say(`load ${code}`);
  game.say("yes");
  assert.strictEqual(storage.getItem(saveKey), code);
  assert.match(game.say("i"), /SSL certificate/);

  // a bad code is refused without a question
  assert.doesNotMatch(game.say("load zzzz!"), /YES/);
});

test("a new game loads without a question", () => {
  const other = startGame();
  other.sayAll("use switch", "s");
  assert.match(startGame().say(`load ${other.save()}`), /short east\/west hallway/);
});

test("saving, loading and restarting take no time in the story", () => {
  const game = startGame((gameData) => { gameData.onTurn = "TICK"; });
  assert.match(game.say("look"), /TICK/);
  const code = game.save();
  assert.doesNotMatch(game.sayAll("save", "restart", "no", `load ${code}`, "no", `load ${code}`, "yes"), /TICK/);
  assert.strictEqual(game.getProgress().moves, 1);
});

test("autosave can be turned off, and has its own default name", () => {
  const storage = createStorage();
  const game = reload(storage, (gameData) => { gameData.autosave = false; });
  game.say("use switch");
  assert.notStrictEqual(game.save(), "");
  assert.strictEqual(storage.entries.size, 0);

  reload(storage, (gameData) => { delete gameData.autosave; delete gameData.saveKey; }).say("use switch");
  assert.deepStrictEqual([...storage.entries.keys()], ["textGameSave"]);
});

test("a broken autosave or a blocked localStorage starts a new game", () => {
  const broken = createStorage();
  broken.setItem(saveKey, "zzzz!");
  const fail = () => { throw new Error("blocked"); };
  for (const storage of [broken, { getItem: fail, setItem: fail, removeItem: fail }]) {
    const game = reload(storage);
    assert.match(game.screen(), /blinking cursor/);
    assert.match(game.say("use switch"), /door releases/);
  }
});

test("links become link elements and brackets stay plain text", () => {
  const game = startGame();
  const printed = game.sayAll("use switch", "s", "look window");
  assert.match(printed, /a 'Series of Tubes' after all/);
  assert.match(printed, /Been \[ \] Days/);
  assert.doesNotMatch(printed, /https/);
  assert.ok(game.linkAddresses().includes("https://en.wikipedia.org/wiki/Series_of_tubes"));
});

test("the page loads the engine from source, or else the copy next to the page", () => {
  const page = readRepoFile("example/404.html");
  const engine = page.indexOf('src="../source/textgame.js"');
  const copy = page.indexOf('src="textgame.js"');
  assert.ok(engine > 0 && copy > engine && page.indexOf('src="404.js"') > copy);
  assert.equal(page.match(/(src|href)="(\.\.|\/)/g).length, 1, "the engine is the only file from another folder");
});

const toMaze = ["use switch", "s", "e", "d"];
const mapPicture = /A map of the maze of server racks/;

test("the map is in the drawer, and then nowhere else", () => {
  const game = startGame();
  assert.match(game.say("look"), /DRAWER/);
  assert.doesNotMatch(game.sayAll("map", "show map", "look map", "look drawer"), mapPicture);
  assert.match(game.say("open drawer"), /You take it[^]*in three places/);
  assert.strictEqual(game.isCarrying("map"), true);
  assert.match(game.say("open drawer"), /still empty/);
  assert.match(game.say("look drawer"), /nothing in it/);
  assert.doesNotMatch(game.sayAll(...toMaze, "e", "sw", "s"), /MAP/);
  assert.strictEqual(game.say("i").split(map).length - 1, 1);
});

test("the map lies in the kind of room, and then the drawer is empty", () => {
  const game = startGame();
  assert.match(game.sayAll(...toMaze, "e", "w"), /kind of like a maze[^]*There is A MAP ON A PIECE OF PAPER here/);
  assert.match(game.say("hint"), /that piece of paper on the ground/);
  assert.match(game.say("look paper"), /map of the server maze/);
  assert.match(game.say("take the paper"), /in three places/);
  assert.match(game.say("look paper"), mapPicture);
  assert.doesNotMatch(game.say("hint"), /paper/);
  assert.match(game.sayAll("ne", "u", "w", "n", "open drawer"), /still empty/);
});

test("the map comes to players who are lost: on step 15, and then every 5 steps", () => {
  const game = startGame();
  game.sayAll(...toMaze);
  // the first step was down the stairs. West and east go to other rooms and back.
  const walk = ["w", "w", "w", "w", "w", "w", "w", "w", "w", "w", "w", "w", "w"];
  assert.doesNotMatch(game.sayAll(...walk, "look", "wait", "n"), /MAP|paper/);
  assert.match(game.say("w"), /a piece of paper falls out/);
  assert.match(game.say("look"), /MAP ON A PIECE/);
  assert.doesNotMatch(game.sayAll("w", "look", "w", "w", "w"), /lands at your feet/);
  assert.match(game.say("w"), /lands at your feet again/);
  assert.match(game.say("look"), /MAP ON A PIECE/);
  assert.match(game.say("take map"), /in three places/);
  assert.doesNotMatch(game.sayAll(...walk, ...walk), /MAP/);
});

test("the hint points at the paper in every room of the maze", () => {
  for (let number = 1; number <= 10; number += 1) {
    const game = startGame((gameData) => {
      gameData.start = `data${number}`;
      gameData.places.data7.objects = [];
      gameData.places[`data${number}`].objects = [map];
    });
    assert.match(game.say("hint"), /that piece of paper on the ground/);
    game.say("take paper");
    assert.doesNotMatch(game.say("hint"), /paper/);
  }
});

test("the count of steps in the maze is saved", () => {
  const storage = createStorage();
  const walk = Array(13).fill("w");
  startGame(undefined, storage).sayAll(...toMaze, ...walk);
  assert.match(startGame(undefined, storage).say("w"), /a piece of paper falls out/);
});

test("the map can be read in every room, but not left behind", () => {
  const rooms = Object.keys(startGame().gameData.places);
  for (const room of rooms) {
    const game = startGame((gameData) => { gameData.start = room; gameData.inventory.push(map); });
    for (const command of ["map", "show map", "look map", "look at the map", "read map"]) {
      assert.match(game.say(command), mapPicture, `${command} in ${room}`);
    }
    game.say("drop map");
    assert.strictEqual(game.isCarrying("map"), true, room);
  }
});

test("the description of every room in the maze names all of its paths", () => {
  const { places } = startGame().gameData;
  const mazeRooms = Object.keys(places).filter((room) => /^data\d+$/.test(room));
  assert.strictEqual(mazeRooms.length, 10);
  for (const room of [...mazeRooms, "woodsEdgeHttps"]) {
    const game = startGame((gameData) => { gameData.start = room; });
    const description = game.say("look");
    for (const [direction, exit] of Object.entries(places[room].directions)) {
      // the other exits are doors that appear later, or only a joke
      if (exit.place !== undefined) {
        assert.match(description, new RegExp(`\\b${direction}\\b`), `${direction} in ${room}`);
      }
    }
  }
  const game = startGame((gameData) => { gameData.start = "woodsEdgeHttps"; });
  assert.match(game.say("look"), /To the north, there is a heavy steel door/);
});
