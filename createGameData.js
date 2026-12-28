// Turns example/gameData.yaml into example/gameData.js so that the page can
// load the story with a plain script tag, including from file://
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const yamlPath = path.join(__dirname, "example", "gameData.yaml");
const scriptPath = path.join(__dirname, "example", "gameData.js");

// a YAML error throws here and fails the build
const gameData = yaml.load(fs.readFileSync(yamlPath, "utf8"));

// Room names are plain strings in the YAML, so a typo (or a room that has not
// been written yet) is easy to miss. Collect every `place` and `destination`
// found anywhere inside a room.
function findRoomReferences(node, found = new Set()) {
  if (node === null || typeof node !== "object") {
    return found;
  }
  for (const [key, value] of Object.entries(node)) {
    if ((key === "place" || key === "destination") && typeof value === "string") {
      found.add(value);
    } else {
      findRoomReferences(value, found);
    }
  }
  return found;
}

function warnAboutMissingRooms({ places, start }) {
  const exists = (roomName) => Object.hasOwn(places, roomName);
  if (!exists(start)) {
    console.warn(`Warning: start room "${start}" does not exist`);
  }
  for (const [roomName, room] of Object.entries(places)) {
    for (const target of findRoomReferences(room)) {
      if (!exists(target)) {
        console.warn(`Warning: room "${roomName}" points to missing room "${target}"`);
      }
    }
  }
}

warnAboutMissingRooms(gameData);

fs.writeFileSync(scriptPath, `var gameData = ${JSON.stringify(gameData)}`);
console.log("Created gameData.js");
