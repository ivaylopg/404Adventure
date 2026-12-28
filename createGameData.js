// Turns example/gameData.yaml into example/gameData.js so that the page can
// load the story with a plain script tag, including from file://
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const yamlPath = path.join(__dirname, "example", "gameData.yaml");
const scriptPath = path.join(__dirname, "example", "gameData.js");

// a YAML error throws here and fails the build
const gameData = yaml.load(fs.readFileSync(yamlPath, "utf8"));

fs.writeFileSync(scriptPath, `var gameData = ${JSON.stringify(gameData)}`);
console.log("Created gameData.js");
