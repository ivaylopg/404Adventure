// Turns example/gameData.yaml into example/gameData.js so that the page can
// load the story with a plain script tag, including from file://
// With --copy, it also copies the engine to example/, so that the page has
// everything in one folder. Safari needs this for file://
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const yamlPath = path.join(__dirname, "example", "gameData.yaml");
const scriptPath = path.join(__dirname, "example", "gameData.js");

// a YAML error throws here and fails the build
const gameData = yaml.load(fs.readFileSync(yamlPath, "utf8"));

// Calls visit(key, value, parent) for everything inside a node of the story
function walk(node, visit) {
  if (node === null || typeof node !== "object") {
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    visit(key, value, node);
    walk(value, visit);
  }
}

// Names of rooms and states are plain strings in the YAML, so a typo (or a room
// that has not been written yet) is easy to miss. Returns a list of problems.
function findProblems({ places, start, states = {}, inventory = [], globalActions = {}, items = {}, onTurn = {}, variables = {} }) {
  const problems = new Set();
  const roomExists = (roomName) => Object.hasOwn(places, roomName);
  if (!roomExists(start)) {
    problems.add(`start room "${start}" does not exist`);
  }

  // everything that can be picked up or handed to the player somewhere
  const objects = new Set([...inventory, ...Object.values(places).flatMap((room) => room.objects ?? [])]);
  walk({ places, globalActions }, (key, value, node) => {
    if (key === "item" && node.action === "moveItem") {
      objects.add(value);
    }
  });
  const objectExists = (word) => [...objects].some((object) => object.toLowerCase().split(/\W+/).includes(word));

  const checkEntries = (label, entries, roomStates) => {
    const stateExists = (name) => Object.hasOwn(states, name) || Object.hasOwn(roomStates, name);
    walk(entries, (key, value, node) => {
      if ((key === "place" || key === "destination") && typeof value === "string" && !roomExists(value)) {
        problems.add(`${label} points to missing room "${value}"`);
      } else if (node.action === "moveItem" && key === "to" && !["inventory", "nowhere", "here"].includes(value) && !roomExists(value)) {
        problems.add(`${label} moves an item to missing room "${value}"`);
      } else if (["toggle", "setTrue", "setFalse", "setTo", "add"].includes(node.action) && key === "state" && !stateExists(value)) {
        problems.add(`${label} changes unknown state "${value}"`);
      } else if (node.action === "condition" && key === "test") {
        if (value.length !== node.state.length) {
          problems.add(`${label} has a condition with a different number of tests and states`);
        }
        value.filter((test) => typeof test === "string" && !stateExists(test))
          .forEach((test) => problems.add(`${label} tests unknown state "${test}"`));
        value.map((test) => test.item ?? test.here).filter((word) => word !== undefined && !objectExists(word))
          .forEach((word) => problems.add(`${label} tests for an item that never appears: "${word}"`));
      }
    });
  };

  for (const [roomName, room] of Object.entries(places)) {
    checkEntries(`room "${roomName}"`, room, room.states ?? {});
    if (room.name === undefined) {
      problems.add(`room "${roomName}" has no name`);
    }
  }
  checkEntries("globalActions", globalActions, {});
  checkEntries("items", items, {});
  checkEntries("onTurn", onTurn, {});

  // {place} belongs to locateItem, everything else in curly brackets is a variable
  walk({ places, globalActions, items, onTurn }, (key, value) => {
    const placeholders = typeof value === "string" ? value.matchAll(/\{(\w+)\}/g) : [];
    for (const [, name] of placeholders) {
      if (name !== "place" && !Object.hasOwn(variables, name)) {
        problems.add(`a text uses unknown variable "${name}"`);
      }
    }
  });
  return [...problems];
}

findProblems(gameData).forEach((problem) => console.warn(`Warning: ${problem}`));

fs.writeFileSync(scriptPath, `var gameData = ${JSON.stringify(gameData)}`);
console.log("Created gameData.js");

if (process.argv.includes("--copy")) {
  fs.copyFileSync(path.join(__dirname, "source", "textgame.js"), path.join(__dirname, "example", "textgame.js"));
  console.log("Copied the engine to example/textgame.js");
}
