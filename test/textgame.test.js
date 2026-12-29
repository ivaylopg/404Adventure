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

// `prepare` can edit the story data before the game is created
function startGame(prepare = () => {}) {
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
    console: { log() {}, warn() {}, error() {} },
    CustomEvent: class { constructor(type, { detail }) { this.detail = detail; } },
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
  prepare(window.gameData);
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

  return {
    externalInput: (command) => window.game.externalInput(command, false),
    say,
    sayAll: (...commands) => commands.map(say).join("\n"),
    save: () => { say("save"); return saveCode; },
    gameData: window.gameData,
    getProgress: () => window.game.getProgress(),
    events,
    container,
    input
  };
}

const toCertificate = ["use switch", "s", "e", "d", "e", "sw", "s", "take certificate"];
const certificate = "an SSL certificate with a shiny foil stamp";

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

  game.say(`load ${beforeTaking}`);
  assert.match(game.say("look"), /SSL CERTIFICATE/);
  game.say(`load ${afterTaking}`);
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
  assert.match(game.say("restart"), /blinking cursor/);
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
  game.say("restart");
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
  "s", "s", "s", "clear cookies", "s", "s"
];
const wizard = ["next", "next", "no", "next", "ride cart"];
const coldStorage = [
  "s", "s", "talk to receptionists", "s",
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
  game.sayAll("wait", "wait", "feed the troll");
  assert.match(game.sayAll("wait", "wait"), /IGNORE me/);
  assert.match(game.say("s"), /The bridge is free/);
  assert.match(game.say("s"), /south side of the bridge/);
});

test("without a cookie there is no redirect loop", () => {
  const game = startGame((gameData) => { gameData.start = "signpost302"; });
  assert.match(game.say("s"), /deep in the woods/);
});

test("cookies cannot be dropped, and hints lead out of the loop", () => {
  const game = startGame((gameData) => { gameData.start = "crumbTrail"; });
  assert.match(game.sayAll("take cookie", "drop cookie"), /only CLEAR them/);
  game.sayAll("s", "wait", "wait", "wait", "s", "s");
  assert.match(game.sayAll("s", "s"), /other SIGNPOST/);
  assert.match(game.sayAll("s", "s"), /Is that a COOKIE/);
  assert.match(game.say("s"), /TOO MANY REDIRECTS/);
  assert.match(game.sayAll("s", "hint"), /Type CLEAR COOKIES/);
  game.say("eat cookie");
  assert.match(game.say("s"), /deep in the woods/);
});

test("a lost key card can be found again", () => {
  const game = startGame();
  game.say("drop card");
  game.gameData.places.serverRoom.directions.up = { place: "offsiteDoor" };
  assert.match(game.sayAll("up", "s"), /You left it in the server room\./);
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

test("links become link elements and brackets stay plain text", () => {
  const game = startGame();
  const printed = game.sayAll("use switch", "s", "look window");
  assert.match(printed, /a 'Series of Tubes' after all/);
  assert.match(printed, /Been \[ \] Days/);
  assert.doesNotMatch(printed, /https/);
});
