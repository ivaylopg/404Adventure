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


// TO Do:
// Generic Hints
// Fix spacing in arrays
// Create gameOver/death methods
// store command history in array?
// grey-out history to make easeier to read?
// More randomized errors (i.e. for look at and go commands)
// separate intro for first time arrival

/////////////////////////
// Setup

function Game(gameData, gameContainer) {
  // Class Globals
  var container, input, output;
  //var self = this;
  //var gameData = gameData;

  var possibleDirections = ["north","south","east","west","northeast","northwest","southeast","southwest","up","down"]

  // abbreviations of corresponding index in directions array
  var abbrPossDirections = ["n","s","e","w","ne","nw","se","sw","u","d"]

  // object to store player state
  var player = {
    score: 0,
    moves: 0,
    inventory: [],
    achievements: [],
    position: "",
    objectStates: {},
    roomStates: {}
  }

  // make it happen
  setup();


  ///////////////////////////////////////////
  // Thank you Douglas Crockford for this simple explanation of how to do
  // public/private members in JS: http://javascript.crockford.com/private.html


  ///////////////////////////////////////////
  // Public methods

  this.externalInput = function(externalInput,clearLine) {
    var extInput;
    if (gameData.allowedExternalInput !== undefined) {
      extInput = externalInput.replace("&nbsp;"," ").toLowerCase().trim();
      if (gameData.allowedExternalInput.indexOf(extInput) !== -1) {
        processInput(extInput,clearLine);
      }
    }
  }

  this.focus = function() {
    input.focus();
  }

  ///////////////////////////////////////////
  // Private methods

  function setup() {
    // Create the input box and game history inside the element with the ID specified by the user.
    // Defaults to "#theGame" if no element is provided or if it the ID cannot be found in the DOM.
    //container = $(container).length > 0 && $(container) || $("#theGame");
    container = document.getElementById(gameContainer) || document.getElementById("theGame");
    // Double-check that the container could be found. If not, throw error
    if (container === null || container === undefined) {
      console.error("Error creating game DOM");
      return;
    }
    container.innerHTML = '<span id="history" class="gameSpan"></span><br><span id="input" contenteditable="true" class="gameSpan"></span>';

    input = document.getElementById("input");
    output = document.getElementById("history");

    try {
     // add a keypress listener to the page to register ENTER and RETURN
      document.addEventListener('keypress', function(e) {
        if (e.charCode === 13) {
          e.preventDefault();
          processInput();
        }
      });
      document.addEventListener('keydown', function(e) {
        if (e.which >= 37 && e.which <= 40) {
          e.preventDefault();
        }
      });

      // add a click listener to the game DIV to focus text input
      //container[0].addEventListener('click', function() {
      container.addEventListener('click', function() {
        focus();
      });

      //if (input.length && output.length) {
      if (input !== null && output !== null) {
        startGame();
        return;
      }
    } catch (e) {
      console.error(e)
    }

    // If you got here, something has gone wrong...
    console.error("Error creating game DOM");

    // ...so destroy any leftover game setup:
    // container.first().html('');
    container.innerHTML = null;
  }

  function startGame() {
    // focus text input:
    input.focus();
    // Take player to first location
    showText(gameData.intro,false);
    arrive(gameData.start,false);
  }

  /////////////////////////
  // Game Logic

  function processInput(internalInput,clearLine) {
    //var newText = $("<div>").text($(".input").text()).html();

    // the program could pass 'input' here internally
    //var newText = internalInput || input.text();
    var newText = internalInput || input.innerHTML;
    if (newText !== "") {
      // split at (including auto-created '&nbsp;' strings);
      var parts = newText.toLowerCase().trim().split(/&nbsp;|\s/);
      // trim any leftover space from individual elements:
      for (var i = 0, l = parts.length; i < l; i++) {
        parts[i] = parts[i].trim();
      }
      // clear empty or undefined elements:
      //parts = $.grep(parts,function(n){ return (n != "" && n != undefined) || n });
      //parts = parts.filter(function(n) { return (n != "" && n != undefined) || n });
      parts = parts.filter(function(n) { return n !== "" && n !== undefined });

      // if the input came directly from the user, clear
      // the field and count it as a 'move';
      if (internalInput === undefined) {
        // Except DON'T count it as a move if the move
        // was to show the score...
        if (parts[0] !== 'score') {
          player.moves += 1;
        }
      }
      if (internalInput === undefined || clearLine === true) {
        //input.text('');
        clear();
        var cleanText = parts.join(" ");
        showText("> " + cleanText + "<br>",true,"longWord");
      }
      interpretInput(parts);
    }
  }

  function interpretInput(parts) {
    if (parts.length < 1) {
      return
    }

    var command = parts[0];

    // Global Commands /////////////////////////

    // ABOUT
    if (command === "about" || command === "info") {
      showText(gameData.about);
    }

    // HELP
    else if (command === "help") {
      interpretAction(gameData.help);
    }

    // SHOW SCORE
    else if (command === "score") {
      showScore();
    }

    // SHOW INVENTORY
    else if (["inventory","i"].indexOf(command) !== -1) {
      listInventory();
    }

    // SAVE
    else if (command === "save") {
      saveGame()
    }

    // LOAD
    else if (command === "load" || command === "restore") {
      loadGame(parts);
    }

    // DROP
    else if (command === "drop") {
      dropObject(parts)
    }

    // Place-Specific Commands //////////////////

    // GO
    else if (command === "go" || possibleDirections.indexOf(command) !== -1 || abbrPossDirections.indexOf(command) !== -1) {
      goSomewhere(parts);
    }

    // LOOK
    else if (command === "look") {
      lookAt(parts);
    }

    // HINT
    else if (command === "hint") {
      showText(player.position.hint);
    }

    // TAKE
    else if (command === "take") {
      takeObject(parts)
    }

    // Custom Place Commands

    // look for match inside this room's 'actions' object and assign result to command var
    else if (player.position.actions !== undefined && (command = matchKey(command,player.position.actions)) && command !== "" && command !== undefined) {
      parts[0] = command;
      //showText(parts)
      parseCustomAction(parts)
    }

    // Default
    else {
      var cannedResponses = [
        "I don't know what that means.",
        "I don't understand that.",
        "I don't think you can do that here."
      ]
      var aCannedResponse = chooseRandomFromArray(cannedResponses)
      showText(aCannedResponse);
    }
  }

  function parseCustomAction(parts) {
    if (player.position.actions[parts[0]] === undefined) {
      // There is no matching action
      return;
    }
    var customAction = player.position.actions[parts[0]]

    var key = parts[1] ? matchKey(parts[1], customAction) : ""
    var result;

    if (parts.length === 1) {
      // one-word actions should look for 'default' key, if it exists
      if (customAction.default === undefined) {
        showText("What are you trying to " + parts[0] + "?");
      } else {
        result = customAction.default
      }
    } else if (key === "" || customAction[key] === undefined) {
      showText("I don't think you can do that here...")
    } else {
      result = customAction[key]
    }

    if (result === undefined) { return }
    //doAction(result);
    interpretAction(result);
  }

  function interpretAction(object,breakLines) {
    if (object === undefined) { return }
    var br = false;
    if (breakLines === true) {
      br = true;
    }

    // The value of the action/key can be an Array, 'Action', or String
    if (object instanceof Array) {
      var outputText = processArray(object);
      if (outputText !== "") { showText(outputText,br) }
    } else if (object.action !== undefined) {
      doAction(object,br);
    } else if (typeof object === 'string') {
      showText(object,br);
    }
  }

  function doAction(object,breakLines) {
    if (object === undefined) { return }
    var br = false;
    if (breakLines === true) {
      br = true;
    }

    // Go To - instantly take player to 'destination'
    if (object.action === "goTo") {
      arrive(object.destination);
    }

    // Type - act as if player has typed a command into the game
    else if (object.action === "type") {
      processInput(object.command);
    }

    // Text - display text
    else if (object.action === "text") {
      var breakLine,style,scroll;
      if (object.breakLine) {
        breakLine = object.breakLine;
      } else {
        breakLine = br;
      }
      if (object.style) {
        style = object.style;
      }
      if (object.scroll) {
        scroll = object.scroll;
      }
      showText(object.text,breakLine,style,scroll);
    }

    // Add a line break
    else if (object.action === "breakLine") {
      showText("",true);
    }

    // Add a clear line
    else if (object.action === "clearLine") {
      showText("<br>",true);
    }

    // Choose Random
    else if (object.action === "random") {
      interpretAction(chooseRandomFromArray(object.choices));
    }

    // Toggle - toggle value of 'state'
    else if (object.action === "toggle") {
      updateState(object.state,"toggle");
    }

    // Set state to 'false'
    else if (object.action === "setFalse") {
      updateState(object.state,false)
    }

    // Set state to 'true'
    else if (object.action === "setTrue") {
      updateState(object.state,true)
    }

    // Check the status of a state
    else if (object.action === "condition") {
      var state = evaluateCondition(object);
      if (state !== undefined) {
        if (state) {
          interpretAction(object.if,br);
        } else {
          interpretAction(object.else,br);
        }
      }
    }

    // Emit event
    else if (object.action === "emitEvent") {
      emitEvent(object.detail);
    }

    // Update Achievement
    else if (object.action === "achievement") {
      if (object.description !== undefined) {
        showText('Achievement unlocked: ' + object.description + "<br>",true,"highlight2");
        player.achievements.push(object.description);
      }

      if (object.points !== undefined) {
        player.score += object.points;
        showScore();
      }

    }

    // Modify Score
    else if (object.action === "score") {
      if (object.text !== undefined) {
        showText(object.text,true,"highlight2");
      }

      if (object.points !== undefined) {
        player.score += object.points;
        showScore();
      }
    }

    // Start counting
    else if (object.action === "startCount") {
      startCount();
    }

    // Stop counting
    else if (object.action === "stopCount") {
      stopCount();
    }

    // Check count
    else if (object.action === "checkCount") {
      interpretAction(getCountAction(object.checks))
    }

    //////////

    // chain actions together
    if (object.doMore !== undefined) {
      interpretAction(object.doMore,br);
    }
  }

  function processArray(array) {
    if (array instanceof Array === false) { return }
    for (var i = 0, l = array.length; i < l; i++) {
      interpretAction(array[i],false);
    }
  }

  function saveGame() {
    showText("Copy text...")
    //Slow + Expensive way to copy by value instead of by reference:
    var saveData = JSON.parse(JSON.stringify(player));
    saveData.position = null;
    var saveOutput = window.base32.encode(JSON.stringify(saveData));
    //console.log(saveOutput);
    //showText(saveOutput,true,'longWord');
    window.prompt("Copy to clipboard: Ctrl+C, Enter", saveOutput);
  }

  function loadGame(parts) {
    //showText("Will Load Game")
    if (parts.length <= 1) {
      showText("Please paste-in the data code");
    } else {
      try {
        var data = window.base32.decode(parts[1])
        data = JSON.parse(data)

        if (data.positionString !== undefined && data.score !== undefined) {
          player = data;
          clearHistory();
          arrive(player.positionString,true);
        } else {
          showText("Error loading data.",false,'highlight1');
        }
      } catch (e) {
        showText("Error loading data.",false,'highlight1');
      }
    }
  }

  function startCount() {
    player.countStart = player.moves;
  }

  function stopCount() {
    player.countStart = undefined;
  }

  function getCount() {
    // if player.countStart != undefined, return moves since countStart, else return undefined
    return player.countStart ? player.moves - player.countStart : undefined;
  }

  function getCountAction(object) {
    var count = getCount();
    if (!count) { return object.default }
    var keys = Object.keys(object);
    var max = -1;
    for (var i = keys.length - 1; i >= 0; i--) {
      var condition = parseInt(keys[i]);
      if (Number.isNaN(condition)) {
        continue;
      } else if (count >= condition && condition > max) {
        max = condition;
      }
    }
    if (max === -1) {
      return object.default
    }
    //else:
    return object[max.toString()]
  }

  /////////////////////////
  // Verbs

  function goSomewhere(parts) {
    var direction = "";
    if (parts[0] === "go" && parts.length <= 1) {
      showText('Which way would you like to go?')
      return;
    } else if (parts[0] === "go") {
      direction = parts[1]
    } else if (parts.length === 1) {
      direction = parts[0]
    }

    // convert known abbreviations to full words
    if (abbrPossDirections.indexOf(direction) !== -1) {
      direction = possibleDirections[abbrPossDirections.indexOf(direction)]
    }

    if (player.position === undefined) {
      console.error("'player.position' is undefined");
    } else if (player.position.directions[direction] === undefined) {
      showText("You can't go that way");
    } else if (player.position.directions[direction].place === undefined) {
      interpretAction(player.position.directions[direction]);
    } else {
      arrive(player.position.directions[direction].place);
    }
  }

  function arrive(destination, willShowText) {
    if (gameData.places[destination] === undefined || gameData.places[destination] === null) {
      console.error("Destination does not exist!")
    } else {
      // store player position:
      player.position = gameData.places[destination];
      player.positionString = destination;

      // create persistent copies of important data:
      player.objectStates[destination] = {
        objects: player.position.objects,
        specialTake: player.position.specialTake,
        specialDrop: player.position.specialDrop
      }

      player.roomStates[destination] = player.position.states;

      // console.log(player)

      if (willShowText === true || willShowText === undefined) {
        processInput("look");
        //interpretAction(player.position.look.default,true);
      }
    }
  }

  function lookAt(parts) {
    var object = ""
    var key = ""

    // "look" by itself prints the default
    if (parts.length === 1) {
      key = "default";
    }

    // treat "look around" same as "look"
    else if (parts.length === 2 && parts[1] === "around") {
      key = "default";
    }

    // "look at" needs an object
    else if (parts.length === 2 && parts[1] === "at") {
      showText("Look at WHAT?");
      return;
    }

    // "look XXXX" sets 'object' to XXXX
    else if (parts.length >= 2 && parts[1] !== "at") {
      object = parts[1]
    }

    // "look at XXXX" sets 'object' to XXXX
    else if (parts.length > 2 && parts[1] === "at") {
      object = parts[2]
    }

    else {
      object = "default";
    }

    if (key === undefined || key === "") {
      key = matchKey(object, player.position.look);
    }

    if (key === "" || player.position.look[key] === undefined || key === undefined) {
      showText("You don't see that here...are you sure you're not seeing things?")
    } else {
      var value = player.position.look[key];
      interpretAction(value);
      if (key === "default") {
        for (var i = 0, l = player.objectStates[player.positionString].objects.length; i < l; i++) {
          showText("There is " + player.objectStates[player.positionString].objects[i].toUpperCase() + " here.",false);
        }
      }
    }
  }

  function takeObject(parts) {
    if (parts.length === 1) {
      showText("What do you want to take?")
    } else {
      var result = matchWholeWord(parts,player.objectStates[player.positionString].objects);

      if (result !== undefined && result.object !== undefined && result.index !== undefined) {
        player.inventory.push(result.object);
        player.objectStates[player.positionString].objects.splice(result.index, 1);

        if (!specialTake(result.object)) {
          showText("You picked up " + result.object + ".");
        }
      } else if (player.position.actions !== undefined && player.position.actions.take !== undefined) {
        var key = matchKey(parts[1], player.position.actions.take);
        if (player.position.actions.take[key] === undefined) {
          showText("You don't see that here...are you sure you're not seeing things?");
        } else {
          interpretAction(player.position.actions.take[key])
        }
      } else {
        showText("You don't see that here...are you sure you're not seeing things?");
      }
    }
  }

  function dropObject(parts) {
    if (parts.length === 1) {
      showText("What do you want to drop?")
    } else {
      var result = matchWholeWord(parts,player.inventory);

      if (result !== undefined && result.object !== undefined && result.index !== undefined) {
        player.objectStates[player.positionString].objects.push(result.object);
        player.inventory.splice(result.index, 1);
        if (!specialDrop(result.object)) {
          showText("You dropped " + result.object + ".");
        }
      } else {
        showText("You're not carrying that.");
      }
    }
  }

  // Repeated functions... To Do: combine these while maintaining direct access to player data
  function specialTake(object) {
    var isSpecial = false;
    if (player.objectStates[player.positionString].specialTake === undefined) { return false }
    for (var i = 0, l = player.objectStates[player.positionString].specialTake.length; i < l; i++) {
      if (object.indexOf(player.objectStates[player.positionString].specialTake[i].object) !== -1) {
        interpretAction(player.objectStates[player.positionString].specialTake[i]);
        isSpecial = true;
        player.objectStates[player.positionString].specialTake[i].object = 0;
      }
    }
    return isSpecial;
  }

  function specialDrop(object) {
    var isSpecial = false;
    if (player.objectStates[player.positionString].specialDrop === undefined) { return false }
    for (var i = 0, l = player.objectStates[player.positionString].specialDrop.length; i < l; i++) {
      if (object.indexOf(player.objectStates[player.positionString].specialDrop[i].object) !== -1) {
        interpretAction(player.objectStates[player.positionString].specialDrop[i]);
        isSpecial = true;
        player.objectStates[player.positionString].specialDrop[i].object = 0;
      }
    }
    return isSpecial;
  }
  /////////////////////////////////////////////////////////////////////////////////////////



  /////////////////////////
  // More General Utils:

  /*
  function findObject(object) {
    for (var i=0, l=player.objectStates[player.positionString].objects.length; i<l; i++) {
      if (player.objectStates[player.positionString].objects[i].indexOf(object) !== -1) {
        return true;
      }
    }
    return false;
    //return player.position.objects.indexOf(object) === -1 || object === undefined ? false : true;
  }
  */

  function updateState(stateToChange,newStatus) {
    if (stateToChange === undefined) { return undefined }

    var value = player.roomStates[player.positionString][stateToChange]
    if (value === undefined) {
      value = gameData.states[stateToChange];
    }

    if (value === undefined) {
      console.error("Could not modify state - 'state' undefined")
      return undefined;
    }

    if (newStatus === "toggle") {
      value = !value
    } else if (newStatus === false || newStatus === true) {
      value = newStatus;
    } else {
      console.error("Could not modify state - 'newStatus' unclear")
      return undefined;
    }

    if (player.roomStates[player.positionString][stateToChange] !== undefined) {
      // console.log("toggle room state");
      // newState = !player.roomStates[player.positionString][stateToChange];
      player.roomStates[player.positionString][stateToChange] = value;
      return player.roomStates[player.positionString][stateToChange];
    } else if (gameData.states[stateToChange] !== undefined) {
      // console.log("toggle global state")
      // newState = !gameData.states[stateToChange];
      gameData.states[stateToChange] = value;
      return gameData.states[stateToChange];
    }

    console.error("Could not modify state")
    return undefined;
  }

  function matchKey(lookFor,inObject) {

    // create an array of the possible keys to look at from the object
    var keys = Object.keys(inObject);

    // variable to store the correct object key
    var matchedKey = ""

    if (lookFor === undefined || inObject === undefined) { return undefined }

    // loop through keys array
    for (var i = 0, l = keys.length; i < l; i++) {

      // don't bother checking the 'default' key, if it exists
      // This should be caght by the action logic before we
      // ever start looking for keys
      if (keys[i] === "default") { continue; }

      // keys are allowed to have mutiple matches, separated by slashes
      // if this is one of those keys, we have to loop through the SUB-strings
      if (keys[i].indexOf("/") !== -1) {
        //create array of sub-keys
        var splitKeys = keys[i].split("/");

        // nested loop, same as one level up (cue inception music....BOOOOOOM)
        for (var j = 0, k = splitKeys.length; j < k; j++) {
          if (splitKeys[j] === lookFor) {
            // make sure to set 'key' variable to the *whole* key
            matchedKey = keys[i]

            // break out of nested loop
            break
          }
        }

        //if you found a match, break out of outer for loop
        if (matchedKey !== "") { break }
      }

      // if it's not a complex key, just check for equivalence
      else if (keys[i] === lookFor) {
        matchedKey = keys[i];

        // break out of loop if you found a match
        break;
      }
    }

    return matchedKey;
  }

  function evaluateCondition(condition) {
    if (condition === undefined || condition === null) {
      return true;
    }

    var results = [];
    for (var i = 0, l = condition.test.length; i < l; i++) {
      var thingToTest = condition.test[i];
      if (thingToTest.item === undefined) {
        var result = player.roomStates[player.positionString][thingToTest] || gameData.states[thingToTest] || false;
        results.push(result)
      } else {
        var item = thingToTest.item.split(" ")
        if (matchWholeWord(item,player.inventory) === undefined) {
          results.push(false)
        } else {
          results.push(true)
        }
      }
    }

    if (results.sort().join(',') === condition.state.sort().join(',')) {
      return true;
    }
    return false;
  }

  function matchWholeWord(needleArray,haystackArray) {
    var object = "";
    var index = -1;
    if (needleArray.length < 1) { return undefined }
    for (var i = 0, l = needleArray.length; i < l; i++) {
      //needleArray[i];
      for (var j = 0, k = haystackArray.length; j < k; j++) {
        if (["a","the","some", "an"].indexOf(needleArray[i]) !== -1) { continue }

        //if (player.position.objects[j].indexOf(needleArray[i]) !== -1) {
        if (new RegExp("\\b" + needleArray[i] + "\\b").test(haystackArray[j])) {
          object = haystackArray[j];
          index = j;
          break;
        }
      }
      if (object !== "") { break }
    }
    if (object !== "" && index !== -1) {
      return {object: object, index: index};
    }
    return undefined;
  }

  function chooseRandomFromArray(inputArray) {
    if (inputArray instanceof Array === false) { return undefined }
    var index = Math.floor(Math.random() * inputArray.length);
    return inputArray[index];
  }

  function emitEvent(detail) {
    var event = new CustomEvent("gameEvent", {
      detail: detail
    });
    window.dispatchEvent(event);
  }


  /////////////////////////
  // Manage Output

  function showText(text,linebreak,style,scroll) {
    if (text === undefined) { return }

    if (linebreak === true) {
      //output.append($("<br>"));
      output.appendChild(document.createElement("br"));
    }

    var lineBreaks = text.split("<br>");
    var span = document.createElement("span");

    if (style === undefined) {
      span.className = "historytext";
    } else {
      span.className = "historytext " + style;
    }

    if (lineBreaks.length > 1) {
      for (var i = 0, l = lineBreaks.length; i < l; i++) {
        if (lineBreaks[i] !== "") {
          span.appendChild(document.createTextNode(lineBreaks[i]));
        }
        if (i < l - 1) {
          span.appendChild(document.createElement("br"));
        }
      }
    } else {
      span.appendChild(document.createTextNode(text));
    }

    var scrollDest = output.offsetHeight + input.offsetHeight;

    //output.append(span);
    output.appendChild(span);

    if (scroll === undefined || scroll === "bottom") {
      //$('#theGame').scrollTop($('#theGame')[0].scrollHeight);
      container.scrollTop = container.scrollHeight;
    } else if (scroll === "top") {
      container.scrollTop = scrollDest;
    }
  }

  function clear() {
    //input.text("");
    input.innerHTML = "";
  }

  function clearHistory() {
    //input.text("");
    output.innerHTML = "";
  }

  function showScore() {
    showText('Score: ' + player.score + " points after " + player.moves + " moves.",false,"highlight1");
  }

  function listInventory() {
    if (player.inventory.length === 0) {
      showText("You aren't carrying anything.")
    } else {
      var inventory = "You are carrying "
      for (var i = 0, l = player.inventory.length; i < l; i++) {
        inventory += player.inventory[i];
        if (i === l - 1) { inventory += "." }
        else if (i === l - 2) {
          if (l === 2) { inventory += " and " }
          else { inventory += ", and " }
        }
        else { inventory += ", " }
      }
      showText(inventory);
    }
  }

} // End 'Game' class
/////////////////////////////////////////////


/* eslint-disable */
/////////////////////////////////////////////
// Utils + Polyfills

// Crockford base32, used for save codes. It has no case distinction, which
// matters because everything the player types is lowercased.
!function() {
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
}();

// Base64
//!function(){function t(t){this.message=t}var r="undefined"!=typeof exports?exports:self,e="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";t.prototype=new Error,t.prototype.name="InvalidCharacterError",r.btoa||(r.btoa=function(r){for(var o,n,a=String(r),i=0,c=e,d="";a.charAt(0|i)||(c="=",i%1);d+=c.charAt(63&o>>8-i%1*8)){if(n=a.charCodeAt(i+=.75),n>255)throw new t("'btoa' failed: The string to be encoded contains characters outside of the Latin1 range.");o=o<<8|n}return d}),r.atob||(r.atob=function(r){var o=String(r).replace(/=+$/,"");if(o.length%4==1)throw new t("'atob' failed: The string to be decoded is not correctly encoded.");for(var n,a,i=0,c=0,d="";a=o.charAt(c++);~a&&(n=i%4?64*n+a:a,i++%4)?d+=String.fromCharCode(255&n>>(-2*i&6)):0)a=e.indexOf(a);return d})}();

// Array IndexOf
Array.prototype.indexOf||(Array.prototype.indexOf=function(a,b){var c;if(null==this)throw new TypeError('"this" is null or not defined');var d=Object(this),e=d.length>>>0;if(0===e)return-1;if(c=+b||0,1/0===Math.abs(c)&&(c=0),c>=e)return-1;for(c=Math.max(0<=c?c:e-Math.abs(c),0);c<e;){if(c in d&&d[c]===a)return c;c++}return-1});

// Custom Events
!function(){function a(a,b){b=b||{bubbles:!1,cancelable:!1,detail:void 0};var c=document.createEvent("CustomEvent");return c.initCustomEvent(a,b.bubbles,b.cancelable,b.detail),c}return"function"!=typeof window.CustomEvent&&(a.prototype=window.Event.prototype,void(window.CustomEvent=a))}();
