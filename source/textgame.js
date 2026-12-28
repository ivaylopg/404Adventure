/*
* TextGameJS v0.1
*
* Copyright 2016, Ivaylo Getov - http://ivaylogetov.com
*
* This program is free software: you can redistribute it and/or modify
* it under the terms of the GNU General Public License as published by
* the Free Software Foundation, either version 3 of the License, or
* (at your option) any later version.
*
* This program is distributed in the hope that it will be useful,
* but WITHOUT ANY WARRANTY; without even the implied warranty of
* MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
* GNU General Public License for more details.
*
* You should have received a copy of the GNU General Public License
* along with this program.  If not, see <http://www.gnu.org/licenses/>.
*
*/


function Game(gameData, gameContainer) {
  const directionNames = ["north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest", "up", "down"];
  // abbreviations, in the same order as directionNames
  const directionAbbreviations = ["n", "s", "e", "w", "ne", "nw", "se", "sw", "u", "d"];
  // words that can be left out of a command without changing its meaning
  const fillerArticles = ["a", "the", "some", "an"];
  const unknownCommandResponses = [
    "I don't know what that means.",
    "I don't understand that.",
    "I don't think you can do that here."
  ];
  const notSeenResponse = "You don't see that here...are you sure you're not seeing things?";

  let container, input, output;

  // Everything that changes during play lives in here, and only in here.
  // gameData is never modified.
  let state = createStartingState();

  ///////////////////////////////////////////
  // Public methods

  // lets the host page send one of the commands listed in allowedExternalInput
  this.externalInput = function(text, clearLine) {
    if (gameData.allowedExternalInput === undefined) {
      return;
    }
    const command = text.replace("&nbsp;", " ").toLowerCase().trim();
    if (gameData.allowedExternalInput.includes(command)) {
      processInput(command, clearLine);
    }
  };

  this.focus = function() {
    input.focus();
  };

  ///////////////////////////////////////////
  // State

  function createStartingState() {
    const rooms = {};
    for (const [roomName, room] of Object.entries(gameData.places)) {
      rooms[roomName] = structuredClone({
        states: room.states ?? {},
        objects: room.objects ?? [],
        specialTake: room.specialTake ?? [],
        specialDrop: room.specialDrop ?? []
      });
    }
    return {
      position: gameData.start,
      score: 0,
      moves: 0,
      countStart: null,
      inventory: [],
      achievements: [],
      states: structuredClone(gameData.states ?? {}),
      rooms
    };
  }

  // the unchanging description of the room the player is in
  function currentPlace() {
    return gameData.places[state.position];
  }

  // the changeable contents of the room the player is in
  function currentRoom() {
    return state.rooms[state.position];
  }

  ///////////////////////////////////////////
  // Setup

  // Creates the history and input elements inside the element with the ID given
  // by the user, falling back to "#theGame"
  function setup() {
    container = document.getElementById(gameContainer) || document.getElementById("theGame");
    if (!container) {
      console.error("Error creating game DOM");
      return;
    }
    container.innerHTML = '<span id="history" class="gameSpan"></span><br><span id="input" contenteditable="true" class="gameSpan"></span>';

    // search inside the game only, the host page may reuse these IDs
    input = container.querySelector("#input");
    output = container.querySelector("#history");
    if (!input || !output) {
      console.error("Error creating game DOM");
      container.innerHTML = "";
      return;
    }

    addListeners();
    startGame();
  }

  function addListeners() {
    // listen on the input only, so the game leaves the host page's keys alone
    input.addEventListener("keydown", function(e) {
      // ENTER and RETURN submit the command, unless an IME is still composing
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        processInput();
      }
      // the arrow keys would move the caret away from the drawn cursor
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
      }
    });
    // clicking anywhere on the game should focus the text input
    container.addEventListener("click", function() {
      input.focus();
    });
  }

  function startGame() {
    input.focus();
    showText(gameData.intro, false);
    arrive(gameData.start, false);
  }

  // puts the whole world back the way it was
  function restartGame() {
    state = createStartingState();
    clearHistory();
    startGame();
  }

  /////////////////////////
  // Input

  // internalInput is a command issued by the game itself. Without it, the text
  // is read from the input field and counts as a move.
  function processInput(internalInput, clearLine) {
    const newText = internalInput || input.textContent;
    if (newText === "") {
      return;
    }
    const parts = splitIntoWords(newText);
    // a line of nothing but spaces is not a move
    if (parts.length === 0) {
      clearInput();
      return;
    }

    if (internalInput === undefined && parts[0] !== "score") {
      state.moves += 1;
    }
    if (internalInput === undefined || clearLine === true) {
      clearInput();
      echoCommand(parts.join(" "));
    }
    interpretInput(removeFillerWords(parts));
  }

  // "go to the north" becomes "go north"
  function removeFillerWords(parts) {
    const [command, ...rest] = parts;
    // save codes must arrive exactly as they were typed
    if (command === "load" || command === "restore") {
      return parts;
    }
    const meaningful = rest.filter((word) => !fillerArticles.includes(word));
    if (command === "go" && meaningful[0] === "to") {
      meaningful.shift();
    }
    return [command, ...meaningful];
  }

  function splitIntoWords(text) {
    // \s also matches the non-breaking spaces that editable elements insert
    return text.toLowerCase().split(/\s+/).filter((word) => word !== "");
  }

  function isDirection(word) {
    return directionNames.includes(word) || directionAbbreviations.includes(word);
  }

  function interpretInput(parts) {
    const command = parts[0];

    // commands that work everywhere
    if (command === "about" || command === "info") {
      showText(gameData.about);
    } else if (command === "help") {
      interpretAction(gameData.help);
    } else if (command === "score") {
      showScore();
    } else if (command === "inventory" || command === "i") {
      listInventory();
    } else if (command === "restart") {
      restartGame();
    } else if (command === "save") {
      saveGame();
    } else if (command === "load" || command === "restore") {
      loadGame(parts);
    } else if (command === "drop") {
      dropObject(parts);
    }
    // commands that depend on the current room
    else if (command === "go" || isDirection(command)) {
      goSomewhere(parts);
    } else if (command === "look") {
      lookAt(parts);
    } else if (command === "hint") {
      showText(currentPlace().hint ?? gameData.noHint);
    } else if (command === "take") {
      takeObject(parts);
    } else if (!runRoomAction(parts)) {
      showText(chooseRandomFromArray(unknownCommandResponses));
    }
  }

  // Runs one of this room's custom 'actions'. Returns false if the room has no
  // action for the verb.
  function runRoomAction(parts) {
    const actions = currentPlace().actions;
    if (actions === undefined) {
      return false;
    }
    const verbKey = matchKey(parts[0], actions);
    if (!verbKey) {
      return false;
    }
    const verbActions = actions[verbKey];

    if (parts.length === 1) {
      // one-word commands use the 'default' key, if it exists
      if (verbActions.default === undefined) {
        showText(`What are you trying to ${parts[0]}?`);
      } else {
        interpretAction(verbActions.default);
      }
      return true;
    }

    const targetKey = matchKey(parts[1], verbActions);
    if (!targetKey || verbActions[targetKey] === undefined) {
      showText("I don't think you can do that here...");
    } else {
      interpretAction(verbActions[targetKey]);
    }
    return true;
  }

  /////////////////////////
  // Actions

  // one handler for each action type that can appear in the game data
  const actionHandlers = {
    goTo: (action) => arrive(action.destination),
    type: (action) => processInput(action.command),
    text: (action, breakLines) => showText(action.text, action.breakLine || breakLines, action.style || undefined, action.scroll || undefined),
    breakLine: () => showText("", true),
    clearLine: () => showText("<br>", true),
    random: (action) => interpretAction(chooseRandomFromArray(action.choices)),
    toggle: (action) => updateState(action.state, "toggle"),
    setFalse: (action) => updateState(action.state, false),
    setTrue: (action) => updateState(action.state, true),
    condition: (action, breakLines) => interpretAction(evaluateCondition(action) ? action.if : action.else, breakLines),
    emitEvent: (action) => emitEvent(action.detail),
    achievement: awardAchievement,
    score: awardScore,
    startCount: startCount,
    stopCount: stopCount,
    checkCount: (action) => interpretAction(getCountAction(action.checks))
  };

  // an entry in the game data can be a list, an action, or plain text
  function interpretAction(entry, breakLines) {
    if (entry === undefined) {
      return;
    }
    const br = breakLines === true;

    if (Array.isArray(entry)) {
      entry.forEach((item) => interpretAction(item, false));
    } else if (entry.action !== undefined) {
      doAction(entry, br);
    } else if (typeof entry === "string") {
      showText(entry, br);
    }
  }

  function doAction(action, breakLines) {
    if (Object.hasOwn(actionHandlers, action.action)) {
      actionHandlers[action.action](action, breakLines);
    }
    // chain actions together
    if (action.doMore !== undefined) {
      interpretAction(action.doMore, breakLines);
    }
  }

  function awardAchievement(action) {
    if (action.description !== undefined) {
      showText(`Achievement unlocked: ${action.description}<br>`, true, "highlight2");
      state.achievements.push(action.description);
    }
    addPoints(action.points);
  }

  function awardScore(action) {
    if (action.text !== undefined) {
      showText(action.text, true, "highlight2");
    }
    addPoints(action.points);
  }

  function addPoints(points) {
    if (points !== undefined) {
      state.score += points;
      showScore();
    }
  }

  /////////////////////////
  // Save and load

  function saveGame() {
    showText("Copy text...");
    // only rooms that differ from the start are saved, to keep the code short
    const startingRooms = createStartingState().rooms;
    const changedRooms = Object.entries(state.rooms)
      .filter(([roomName, room]) => JSON.stringify(room) !== JSON.stringify(startingRooms[roomName]));
    const saveData = { ...state, rooms: Object.fromEntries(changedRooms) };
    window.prompt("Copy to clipboard: Ctrl+C, Enter", window.base32.encode(JSON.stringify(saveData)));
  }

  // Rebuilds a full state from a save code. Throws if the code is not a valid
  // save, so that the current game is never left half loaded.
  function readSaveCode(code) {
    const saved = JSON.parse(window.base32.decode(code));
    const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    const isValid = isObject(saved) &&
      Object.hasOwn(gameData.places, saved.position) &&
      Number.isFinite(saved.score) &&
      Number.isFinite(saved.moves) &&
      (saved.countStart === null || Number.isFinite(saved.countStart)) &&
      Array.isArray(saved.inventory) && saved.inventory.every((item) => typeof item === "string") &&
      Array.isArray(saved.achievements) &&
      isObject(saved.states) &&
      isObject(saved.rooms) && Object.values(saved.rooms).every((room) =>
        isObject(room) && isObject(room.states) && Array.isArray(room.objects) &&
        Array.isArray(room.specialTake) && Array.isArray(room.specialDrop));
    if (!isValid) {
      throw new Error("Not a save code");
    }

    // start from a fresh state so rooms and states that were added to the
    // story after this save was made still exist
    const loaded = createStartingState();
    const { rooms, states, ...progress } = saved;
    Object.assign(loaded, progress);
    Object.assign(loaded.states, states);
    for (const [roomName, room] of Object.entries(rooms)) {
      const startingRoom = loaded.rooms[roomName];
      loaded.rooms[roomName] = { ...room, states: { ...startingRoom?.states, ...room.states } };
    }
    return loaded;
  }

  function loadGame(parts) {
    if (parts.length <= 1) {
      showText("Please paste-in the data code");
      return;
    }
    let loadedState;
    try {
      // a pasted code can pick up spaces or line breaks
      loadedState = readSaveCode(parts.slice(1).join(""));
    } catch (e) {
      showText("Error loading data.", false, "highlight1");
      return;
    }
    state = loadedState;
    clearHistory();
    processInput("look");
  }

  /////////////////////////
  // Move counting

  function startCount() {
    state.countStart = state.moves;
  }

  function stopCount() {
    state.countStart = null;
  }

  // moves since startCount, or null if nothing is being counted
  function getCount() {
    return state.countStart === null ? null : state.moves - state.countStart;
  }

  // picks the entry with the highest threshold that the count has reached
  function getCountAction(checks) {
    const count = getCount();
    if (count === null) {
      return checks.default;
    }
    const reached = Object.keys(checks)
      .map((key) => parseInt(key, 10))
      .filter((threshold) => !Number.isNaN(threshold) && count >= threshold);
    return reached.length === 0 ? checks.default : checks[Math.max(...reached)];
  }

  /////////////////////////
  // Verbs

  function goSomewhere(parts) {
    let direction = "";
    if (parts[0] === "go" && parts.length <= 1) {
      showText("Which way would you like to go?");
      return;
    } else if (parts[0] === "go") {
      direction = parts[1];
    } else if (parts.length === 1) {
      direction = parts[0];
    }

    // convert known abbreviations to full words
    if (directionAbbreviations.includes(direction)) {
      direction = directionNames[directionAbbreviations.indexOf(direction)];
    }

    const exits = currentPlace().directions ?? {};
    const exit = Object.hasOwn(exits, direction) ? exits[direction] : undefined;
    if (exit === undefined) {
      showText("You can't go that way");
    } else if (exit.place === undefined) {
      interpretAction(exit);
    } else {
      arrive(exit.place);
    }
  }

  function arrive(destination, willShowText = true) {
    if (!Object.hasOwn(gameData.places, destination)) {
      console.error(`Destination does not exist: ${destination}`);
      showText(gameData.missingPlace);
      return;
    }
    state.position = destination;

    if (willShowText) {
      processInput("look");
    }
  }

  function lookAt(parts) {
    // "look" and "look around" describe the room
    const isWholeRoom = parts.length === 1 || (parts.length === 2 && parts[1] === "around");
    if (parts.length === 2 && parts[1] === "at") {
      showText("Look at WHAT?");
      return;
    }

    // otherwise "look XXXX" or "look at XXXX"
    const target = parts[1] === "at" ? parts[2] : parts[1];
    const descriptions = currentPlace().look ?? {};
    const key = isWholeRoom ? "default" : matchKey(target, descriptions);

    if (!key || descriptions[key] === undefined) {
      showText(notSeenResponse);
      return;
    }
    interpretAction(descriptions[key]);
    if (key === "default") {
      currentRoom().objects.forEach((object) => showText(`There is ${object.toUpperCase()} here.`, false));
    }
  }

  function takeObject(parts) {
    if (parts.length === 1) {
      showText("What do you want to take?");
      return;
    }
    const result = matchWholeWord(parts, currentRoom().objects);
    if (result !== undefined) {
      state.inventory.push(result.object);
      currentRoom().objects.splice(result.index, 1);
      if (!runSpecial("specialTake", result.object)) {
        showText(`You picked up ${result.object}.`);
      }
      return;
    }

    // the room may have something to say about things that cannot be picked up
    const takeActions = currentPlace().actions?.take;
    const key = takeActions && matchKey(parts[1], takeActions);
    if (key && takeActions[key] !== undefined) {
      interpretAction(takeActions[key]);
    } else {
      showText(notSeenResponse);
    }
  }

  function dropObject(parts) {
    if (parts.length === 1) {
      showText("What do you want to drop?");
      return;
    }
    const result = matchWholeWord(parts, state.inventory);
    if (result === undefined) {
      showText("You're not carrying that.");
      return;
    }
    currentRoom().objects.push(result.object);
    state.inventory.splice(result.index, 1);
    if (!runSpecial("specialDrop", result.object)) {
      showText(`You dropped ${result.object}.`);
    }
  }

  // Rooms can attach a one-off action to taking or dropping a particular object.
  // Returns true if one ran.
  function runSpecial(listName, object) {
    const specials = currentRoom()[listName];
    const matches = specials.filter((special) => object.includes(special.object));
    // remove them first, in case the action moves the player or saves
    currentRoom()[listName] = specials.filter((special) => !matches.includes(special));
    matches.forEach((special) => interpretAction(special));
    return matches.length > 0;
  }

  /////////////////////////
  // General utilities

  // changes a state of the current room, or a global state of that name
  function updateState(stateName, newValue) {
    if (stateName === undefined) {
      return;
    }
    const roomStates = currentRoom().states;
    const states = roomStates[stateName] !== undefined ? roomStates : state.states;
    if (states[stateName] === undefined) {
      console.error(`Could not modify state - '${stateName}' is undefined`);
      return;
    }
    states[stateName] = newValue === "toggle" ? !states[stateName] : newValue;
  }

  // Finds the key of an object that matches a word. Keys can offer several
  // words separated by slashes. The 'default' key is never matched.
  function matchKey(word, inObject) {
    if (word === undefined) {
      return undefined;
    }
    return Object.keys(inObject).find((key) => key !== "default" && key.split("/").includes(word));
  }

  function evaluateCondition(condition) {
    const results = condition.test.map((thingToTest) => {
      if (thingToTest.item !== undefined) {
        return matchWholeWord(thingToTest.item.split(" "), state.inventory) !== undefined;
      }
      return currentRoom().states[thingToTest] ?? state.states[thingToTest] ?? false;
    });
    // each test must match the wanted value in the same position
    return results.length === condition.state.length &&
      results.every((result, index) => result === condition.state[index]);
  }

  // Returns the first entry of the haystack that contains one of the needles as
  // a whole word
  function matchWholeWord(needles, haystack) {
    for (const needle of needles) {
      // story text such as {item: "an apple"} can contain articles too
      if (fillerArticles.includes(needle)) {
        continue;
      }
      // escape the needle so punctuation in the input cannot break the pattern.
      // Word edges are spelled out because \\b fails next to punctuation.
      const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const wholeWord = new RegExp(`(^|\\W)${escaped}(?=\\W|$)`, "i");
      const index = haystack.findIndex((entry) => wholeWord.test(entry));
      if (index !== -1) {
        return { object: haystack[index], index };
      }
    }
    return undefined;
  }

  function chooseRandomFromArray(choices) {
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function emitEvent(detail) {
    window.dispatchEvent(new CustomEvent("gameEvent", { detail }));
  }

  /////////////////////////
  // Output

  function showText(text, lineBreak, style, scroll = "bottom") {
    if (text === undefined) {
      return;
    }
    if (lineBreak === true) {
      output.appendChild(document.createElement("br"));
    }

    const span = document.createElement("span");
    span.className = style === undefined ? "historytext" : `historytext ${style}`;

    // only "<br>" is treated as markup, everything else is plain text
    text.split("<br>").forEach((line, index) => {
      if (index > 0) {
        span.appendChild(document.createElement("br"));
      }
      if (line !== "") {
        span.appendChild(document.createTextNode(line));
      }
    });

    // keeps sentences apart when the next text continues the same paragraph.
    // The browser hides the space when a new line follows.
    span.appendChild(document.createTextNode(" "));

    // where the new text starts, for entries that should be read from the top
    const textTop = output.offsetHeight + input.offsetHeight;
    output.appendChild(span);
    container.scrollTop = scroll === "top" ? textTop : container.scrollHeight;
  }

  // shows what was typed, exactly as typed, even if it looks like markup
  function echoCommand(command) {
    output.appendChild(document.createElement("br"));
    const span = document.createElement("span");
    span.className = "historytext longWord";
    span.appendChild(document.createTextNode(`> ${command}`));
    span.appendChild(document.createElement("br"));
    output.appendChild(span);
    container.scrollTop = container.scrollHeight;
  }

  function clearInput() {
    input.textContent = "";
  }

  function clearHistory() {
    output.innerHTML = "";
  }

  function showScore() {
    showText(`Score: ${state.score} points after ${state.moves} moves.`, false, "highlight1");
  }

  function listInventory() {
    const items = state.inventory;
    if (items.length === 0) {
      showText("You aren't carrying anything.");
      return;
    }
    let list = items.join(", ");
    if (items.length === 2) {
      list = items.join(" and ");
    } else if (items.length > 2) {
      list = `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
    }
    showText(`You are carrying ${list}.`);
  }

  // make it happen
  setup();
}

// Crockford base32, used for save codes. It has no case distinction, which
// matters because everything the player types is lowercased.
(function() {
  const alphabet = "0123456789abcdefghjkmnpqrstvwxyz";
  // letters that are easy to mistype for a digit
  const lookAlikes = { o: "0", i: "1", l: "1" };

  function encode(text) {
    let output = "";
    let buffer = 0;
    let bitCount = 0;
    for (const byte of new TextEncoder().encode(text)) {
      buffer = ((buffer << 8) | byte) & 0xfff;
      bitCount += 8;
      while (bitCount >= 5) {
        bitCount -= 5;
        output += alphabet[(buffer >> bitCount) & 31];
      }
    }
    if (bitCount > 0) {
      output += alphabet[(buffer << (5 - bitCount)) & 31];
    }
    return output;
  }

  // throws on any character that cannot be part of a save code
  function decode(code) {
    const bytes = [];
    let buffer = 0;
    let bitCount = 0;
    for (const character of code.toLowerCase().replace(/[\s-]/g, "")) {
      const value = alphabet.indexOf(lookAlikes[character] ?? character);
      if (value === -1) {
        throw new Error(`Invalid base32 character: ${character}`);
      }
      buffer = ((buffer << 5) | value) & 0xfff;
      bitCount += 5;
      if (bitCount >= 8) {
        bitCount -= 8;
        bytes.push((buffer >> bitCount) & 255);
      }
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  }

  window.base32 = { encode, decode };
})();
