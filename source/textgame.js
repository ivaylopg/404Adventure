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




// TODO - move array text logic from LookAt and Help to showtext()
// Look up 'self' vs 'this'
// Generic Hints
// Fix spacing in arrays
// Add note about 'hints' to help and change order of info

/////////////////////////
// Setup

var Game = function(gameData, gameContainer) {
  this.gameData = gameData;

  // make it happen
  this.setup(gameContainer);
}

Game.prototype.setup = function(container) {

  // keyword 'this' gets re-scoped in document.addEventListener(),
  var self = this;

  self.possibleDirections = ["north","south","east","west","northeast","northwest","southeast","southwest","up","down"]

  // abbreviations of corresponding index in directions array
  self.abbrPossDirections = ["n","s","e","w","ne","nw","se","sw","u","d"]

  // object to store player state
  self.player = {
    score: 0,
    moves: 0,
    inventory: [],
    achievements: [],
    position: "",
    objectStates: {},
    roomStates: {}
  }


  // Create the input box and game history inside the element with the ID specified by the user.
  // Defaults to "#theGame" if no element is provided or if it the ID cannot be found in the DOM.
  //self.container = $(container).length > 0 && $(container) || $("#theGame");
  self.container = document.getElementById(container) || document.getElementById("theGame");

  // Double-check that the container could be found. If not, throw error
  if (self.container === null || self.container === undefined) {
    console.error("Error creating game DOM");
    return;
  }
  //self.container.first().html('<span id="history" class="gameSpan"></span><br><span id="input" contenteditable="true" class="gameSpan"></span>');
  self.container.innerHTML = '<span id="history" class="gameSpan"></span><br><span id="input" contenteditable="true" class="gameSpan"></span>';
  //self.input = $("#input");
  //self.output = $("#history");

  self.input = document.getElementById("input");
  self.output = document.getElementById("history");

  try {
   // add a keypress listener to the page to register ENTER and RETURN
    document.addEventListener('keypress', function(e) {
      if (e.charCode == 13) {
        e.preventDefault();

        // this is technically the only place we *have* to
        // use 'self' instead of 'this'
        self.processInput();
      }
    });
    document.addEventListener('keydown', function(e) {
      if (e.which >= 37 && e.which <= 40) {
        e.preventDefault();
      }
    });

    // add a click listener to the game DIV to focus text input
    //self.container[0].addEventListener('click', function() {
    self.container.addEventListener('click', function() {
      self.focus();
    });

    //if (self.input.length && self.output.length) {
    if (self.input !== null && self.output !== null) {
      self.startGame();
      return;
    }
  }
  catch (e) {
    console.error(e)
  }

  // If you got here, something has gone wrong...
  console.error("Error creating game DOM");

  // Destroy any leftover game setup
  //self.container.first().html('');
  self.container.innerHTML = null;
}

Game.prototype.startGame = function() {
  // focus text input:
  this.input.focus();
  // Take player to first location
  this.showText(this.gameData.intro,false);
  this.arrive(this.gameData.start,false);
}


/////////////////////////
// Game Logic

Game.prototype.processInput = function(internalInput,clearLine) {
  //var newText = $("<div>").text($(".input").text()).html();

  // the program could pass 'input' here internally
  //var newText = internalInput || this.input.text();
  var newText = internalInput || this.input.innerHTML;
  if (newText !== "") {
    // Replace auto-created nbsp's with real spaces
    newText = newText.replace("&nbsp;"," ");
    var parts = newText.toLowerCase().trim().split(" ");
    // trim space from individual elements:
    for (var i=0, l=parts.length; i<l; i++) {
        parts[i] = parts[i].trim();
    }
    // clear empty or undefined elements:
    //parts = $.grep(parts,function(n){ return (n != "" && n != undefined) || n });
    parts = parts.filter(function(n) { return (n != "" && n != undefined) || n });

    // if the input came directly from the user, clear
    // the field and count it as a 'move';
    if (internalInput === undefined) {
      // Except DON'T count it as a move if the move
      // was to show the score...
      if (parts[0] !== 'score') {
        this.player.moves += 1;
      }
    }
    if (internalInput === undefined || clearLine === true) {
      //this.input.text('');
      this.input.innerHTML = "";
      this.showText("> " + newText + "<br>",true,"longWord");
    }
    this.interpretInput(parts);
  }
}

Game.prototype.interpretInput = function(parts) {
  if (parts.length < 1) {
    return
  }

  var command = parts[0];

  // Global Commands /////////////////////////

  // ABOUT
  if (command === "about" || command === "info") {
    this.showText(gameData.about);
  }

  // HELP
  else if (command === "help") {
    this.interpretAction(this.gameData.help);
  }

  // SHOW SCORE
  else if (command === "score") {
    this.showScore();
  }

  // SHOW INVENTORY
  else if (["inventory","i"].indexOf(command) != -1) {
    this.listInventory();
  }

  // SAVE
  else if (command === "save") {
    this.saveGame()
  }

  // LOAD
  else if (command === "load" || command === "restore") {
    this.loadGame(parts);
  }

  // DROP
  else if (command === "drop") {
    this.dropObject(parts)
  }

  // Place-Specific Commands //////////////////

  // GO
  else if (command === "go" || this.possibleDirections.indexOf(command) != -1  || this.abbrPossDirections.indexOf(command) != -1) {
    this.goSomewhere(parts);
  }

  // LOOK
  else if (command === "look") {
    this.lookAt(parts);
  }

  // HINT
  else if (command === "hint") {
    this.showText(this.player.position.hint);
  }

  // TAKE
  else if (command === "take") {
    this.takeObject(parts)
  }

  // Custom Place Commands

  // look for match inside this room's 'actions' object and assign result to var
  else if (this.player.position.actions !== undefined && (command = this.matchKey(command,this.player.position.actions)) && command !== "" && command !== undefined) {
    parts[0] = command;
    //this.showText(parts)
    this.parseCustomAction(parts)
  }

  // Default
  else {
    this.showText("I don't know what that means");
  }
}

Game.prototype.parseCustomAction = function(parts) {
  var customAction;
  if (this.player.position.actions[parts[0]] === undefined) {
    // There is no matching action
    return;
  } else {
    customAction = this.player.position.actions[parts[0]]
  }

  var key = parts[1] ? this.matchKey(parts[1], customAction) : ""
  var result;

  if (parts.length == 1) {
    // one-word actions should look for 'default' key, if it exists
    if (customAction["default"] === undefined) {
      this.showText("What are you trying to " + parts[0] + "?");
    } else {
      result = customAction["default"]
    }
  } else if (key === "" || customAction[key] === undefined) {
    this.showText("I don't think you can do that here...")
  } else {
    result = customAction[key]
  }

  if (result === undefined) {return}
  //this.doAction(result);
  this.interpretAction(result);
}

Game.prototype.interpretAction = function(object,breakLines) {
  if (object === undefined) {return}
  var br = false;
  if (breakLines === true) {
    br = true;
  }

  // The value of the action/key can be an Array, 'Action', or String
  if (object instanceof Array) {
    var outputText = this.processArray(object);
    if (outputText != "") {this.showText(outputText,br)}
  } else if (object.action !== undefined) {
    this.doAction(object,br);
  } else if (typeof object === 'string') {
    this.showText(object,br);
  }
}

Game.prototype.doAction = function(object,breakLines) {
  if (object === undefined) {return}
  var br = false;
  if (breakLines === true) {
    br = true;
  }

  // Go To - instantly take player to 'destination'
  if (object.action === "goTo") {
    this.arrive(object.destination);
  }

  // Type - act as if player has typed a command into the game
  else if (object.action === "type") {
    this.processInput(object.command);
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
    this.showText(object.text,breakLine,style,scroll);
  }

  // Add a line break
  else if (object.action === "breakLine") {
    this.showText("",true);
  }

  // Add a clear line
  else if (object.action === "clearLine") {
    this.showText("<br>",true);
  }

  // Choose Random
  else if (object.action === "random") {
    this.interpretAction(this.chooseRandomFromArray(object.choices));
  }

  // Toggle - toggle value of 'state'
  else if (object.action === "toggle") {
    this.updateState(object.state,"toggle");
  }

  // Set state to 'false'
  else if (object.action === "setFalse") {
    this.updateState(object.state,false)
  }

  // Set state to 'true'
  else if (object.action === "setTrue") {
    this.updateState(object.state,true)
  }

  // Check the status of a state
  else if (object.action === "condition") {
    var state = this.evaluateCondition(object);
    if (state !== undefined) {
      if (state) {
        this.interpretAction(object.if,br);
      } else {
        this.interpretAction(object.else,br);
      }
    }
  }

  // Emit event
  else if (object.action === "emitEvent") {
    this.emitEvent(object.detail);
  }

  // Update Achievement
  else if (object.action === "achievement") {
    if (object.description !== undefined) {
      this.showText('Achievement unlocked: ' + object.description + "<br>",true,"highlight2");
      this.player.achievements.push(object.description);
    }

    if (object.points !== undefined) {
      this.player.score += object.points;
      this.showScore();
    }

  }

  // Modify Score
  else if (object.action === "score") {
    if (object.text !== undefined) {
      this.showText(object.text,true,"highlight2");
    }

    if (object.points !== undefined) {
      this.player.score += object.points;
      this.showScore();
    }
  }

  //////////

  // chain actions together
  if (object.doMore !== undefined) {
    this.interpretAction(object.doMore,br);
  }
}

Game.prototype.processArray = function(array) {
  if (array instanceof Array === false) {return}
  for (var i=0, l=array.length; i<l; i++) {
    this.interpretAction(array[i],false);
  }
}

Game.prototype.saveGame = function() {
  this.showText("Copy text...")
  //Slow + Expensive way to copy by value instead of by reference:
  var saveData = JSON.parse(JSON.stringify(this.player));
  saveData.position = null;
  var output = window.base32.encode(JSON.stringify(saveData));
  //console.log(output);
  //this.showText(output,true,'longWord');
  window.prompt("Copy to clipboard: Ctrl+C, Enter", output);
}

Game.prototype.loadGame = function(parts) {
  //this.showText("Will Load Game")
  if (parts.length <= 1) {
    this.showtext("Please paste-in the data code");
  } else {
      try {
        var data = window.base32.decode(parts[1])
        data = JSON.parse(data)

        if (data.positionString !== undefined && data.score !== undefined) {
          this.player = data;
          this.clearHistory();
          this.arrive(this.player.positionString,true);
        } else {
          this.showText("Error loading data.",false,'highlight1');
        }
      } catch (e) {
        this.showText("Error loading data.",false,'highlight1');
      }
  }
}


/////////////////////////
// Verbs

Game.prototype.goSomewhere = function(parts) {
  var direction = "";
  if (parts[0] === "go" && parts.length <= 1) {
    this.showText('Which way would you like to go?')
    return;
  } else if (parts[0] === "go") {
    direction = parts[1]
  } else if (parts.length === 1) {
    direction = parts[0]
  }

  // convert known abbreviations to full words
  if (this.abbrPossDirections.indexOf(direction) != -1) {
    direction = this.possibleDirections[this.abbrPossDirections.indexOf(direction)]
  }

  if (this.player.position !== undefined) {
    // this.showText(direction);
    if (this.player.position.directions[direction] !== undefined) {
      if (this.player.position.directions[direction].place !== undefined) {
        this.arrive(this.player.position.directions[direction].place);
      } else {
        this.interpretAction(this.player.position.directions[direction]);
      }
    } else {
      this.showText("You can't go that way");
    }
  } else {
    console.error("'this.player.position' is undefined");
  }
}

Game.prototype.arrive = function(destination, willShowText) {
  if (this.gameData.places[destination] === undefined || this.gameData.places[destination] == null) {
    console.error("Destination does not exist!")
  } else {
    // store player position:
    this.player.position = this.gameData.places[destination];
    this.player.positionString = destination;

    // create persistent copies of important data:
    this.player.objectStates[destination] = {
      objects: this.player.position.objects,
      specialTake: this.player.position.specialTake,
      specialDrop: this.player.position.specialDrop
    }

    this.player.roomStates[destination] = this.player.position.states;

    // console.log(this.player)

    if (willShowText === true || willShowText === undefined) {
      this.processInput("look");
      //this.interpretAction(this.player.position.look.default,true);
    }
  }
}

Game.prototype.lookAt = function(parts) {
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
    this.showText("Look at WHAT?");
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
    key = this.matchKey(object, this.player.position.look);
  }

  if (key === "" || this.player.position.look[key] === undefined || key === undefined) {
    this.showText("You don't see that here...are you sure you're not seeing things?")
  } else {
    var value = this.player.position.look[key];
    this.interpretAction(value);
    if (key === "default") {
      for (var i=0, l=this.player.objectStates[this.player.positionString].objects.length; i<l; i++) {
        this.showText("There is " + this.player.objectStates[this.player.positionString].objects[i].toUpperCase() + " here.",false);
      }
    }
  }
}

Game.prototype.takeObject = function(parts) {
  if (parts.length === 1) {
    this.showText("What do you want to take?")
  } else {
    var result = this.matchWholeWord(parts,this.player.objectStates[this.player.positionString].objects);

    if (result !== undefined && result.object !== undefined && result.index !== undefined) {
      this.player.inventory.push(result.object);
      this.player.objectStates[this.player.positionString].objects.splice(result.index, 1);

      if (!this.specialTake(result.object)) {
        this.showText("You picked up " + result.object + ".");
      }
    } else if (this.player.position.actions !== undefined && this.player.position.actions["take"] !== undefined) {
      var key = this.matchKey(parts[1], this.player.position.actions["take"]);
      if (this.player.position.actions["take"][key] !== undefined) {
        this.interpretAction(this.player.position.actions["take"][key])
      } else {
        this.showText("You don't see that here...are you sure you're not seeing things?");
      }
    } else {
      this.showText("You don't see that here...are you sure you're not seeing things?");
    }
  }
}

Game.prototype.dropObject = function(parts) {
  if (parts.length === 1) {
    this.showText("What do you want to drop?")
  } else {
    var result = this.matchWholeWord(parts,this.player.inventory);

    if (result !== undefined && result.object !== undefined && result.index !== undefined) {
      this.player.objectStates[this.player.positionString].objects.push(result.object);
      this.player.inventory.splice(result.index, 1);
      if (!this.specialDrop(result.object)) {
        this.showText("You dropped " + result.object + ".");
      }
    } else {
      this.showText("You're not carrying that.");
    }
  }
}

// Repeated functions... To Do: combine these while maintaining direct access to player data
Game.prototype.specialTake = function(object) {
  var isSpecial = false;
  if (this.player.objectStates[this.player.positionString].specialTake === undefined) { return false }
  for (var i=0, l=this.player.objectStates[this.player.positionString].specialTake.length; i<l; i++) {
    if (object.indexOf(this.player.objectStates[this.player.positionString].specialTake[i].object) !== -1) {
      this.interpretAction(this.player.objectStates[this.player.positionString].specialTake[i]);
      isSpecial = true;
      this.player.objectStates[this.player.positionString].specialTake[i].object = 0;
    }
  }
  return isSpecial;
}

Game.prototype.specialDrop = function(object) {
  var isSpecial = false;
  if (this.player.objectStates[this.player.positionString].specialDrop === undefined) { return false }
  for (var i=0, l=this.player.objectStates[this.player.positionString].specialDrop.length; i<l; i++) {
    if (object.indexOf(this.player.objectStates[this.player.positionString].specialDrop[i].object) !== -1) {
      this.interpretAction(this.player.objectStates[this.player.positionString].specialDrop[i]);
      isSpecial = true;
      this.player.objectStates[this.player.positionString].specialDrop[i].object = 0;
    }
  }
  return isSpecial;
}
/////////////////////////////////////////////////////////////////////////////////////////



/////////////////////////
// More General Utils:

Game.prototype.focus = function () {
  this.input.focus();
}

Game.prototype.findObject = function(object) {
  for (var i=0, l=this.player.objectStates[this.player.positionString].objects.length; i<l; i++) {
    if (this.player.objectStates[this.player.positionString].objects[i].indexOf(object) !== -1) {
      return true;
    }
  }
  return false;
  //return this.player.position.objects.indexOf(object) === -1 || object === undefined ? false : true;
}

Game.prototype.updateState = function(stateToChange,newStatus) {
  if (stateToChange === undefined) {return undefined}

  var value = this.player.roomStates[this.player.positionString][stateToChange]
  if (value === undefined) {
    value = this.gameData.states[stateToChange];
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

  if (this.player.roomStates[this.player.positionString][stateToChange] !== undefined) {
    // console.log("toggle room state");
    // newState = !this.player.roomStates[this.player.positionString][stateToChange];
    this.player.roomStates[this.player.positionString][stateToChange] = value;
    return this.player.roomStates[this.player.positionString][stateToChange];
  } else if (this.gameData.states[stateToChange] !== undefined) {
    // console.log("toggle global state")
    // newState = !this.gameData.states[stateToChange];
    this.gameData.states[stateToChange] = value;
    return this.gameData.states[stateToChange];
  }

  console.error("Could not modify state")
  return undefined;
}

Game.prototype.matchKey = function(lookFor,inObject) {

  // create an array of the possible keys to look at from the object
  var keys = Object.keys(inObject);

  // variable to store the correct object key
  var matchedKey = ""

  if (lookFor === undefined || inObject === undefined) {return undefined}

  // loop through keys array
  for (var i=0, l=keys.length; i<l; i++) {

    // don't bother checking the 'default' key, if it exists
    // This should be caght by the action logic before we
    // ever start looking for keys
    if (keys[i] === "default") {continue;}

    // keys are allowed to have mutiple matches, separated by slashes
    // if this is one of those keys, we have to loop through the SUB-strings
    if (keys[i].indexOf("/") != -1) {
      //create array of sub-keys
      var splitKeys = keys[i].split("/");

      // nested loop, same as one level up (cue inception music....BOOOOOOM)
      for (var j=0, k=splitKeys.length; j<k; j++) {
        if (splitKeys[j] === lookFor) {
          // make sure to set 'key' variable to the *whole* key
          matchedKey = keys[i]

          // break out of nested loop
          break
        }
      }

      //if you found a match, break out of outer for loop
      if (matchedKey !== "") {break}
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

Game.prototype.evaluateCondition = function(condition) {
  if (condition === undefined || condition === null) {
    return true;
  }

  var results = [];
  for (var i=0, l=condition.test.length; i<l; i++) {
    var thingToTest = condition.test[i];
    if (thingToTest.item != undefined) {
      var item = thingToTest.item.split(" ")
      if (this.matchWholeWord(item,this.player.inventory) !== undefined) {
        results.push(true)
      } else {
        results.push(false)
      }
    } else {
      var result = this.player.roomStates[this.player.positionString][thingToTest] || this.gameData.states[thingToTest] || false;
      results.push(result)
    }
  }

  if(results.sort().join(',') === condition.state.sort().join(',')){
    return true;
  }
  else return false;
}

Game.prototype.matchWholeWord = function(needleArray,haystackArray) {
  var object = "";
  var index = -1;
  if (needleArray.length < 1) {return undefined}
  for (var i=0, l=needleArray.length; i<l; i++) {
    needleArray[i];
    for (var j=0, k=haystackArray.length; j<k; j++) {
      if (["a","the","some", "an"].indexOf(needleArray[i]) !== -1) {continue}

      //if (this.player.position.objects[j].indexOf(needleArray[i]) !== -1) {
      if (new RegExp("\\b" + needleArray[i] + "\\b").test(haystackArray[j])) {
        object = haystackArray[j];
        index = j;
        break;
      }
    }
    if (object !== "") {break}
  }
  if (object !== "" && index !== -1) {
    return {object: object, index: index};
  } else {
    return undefined;
  }
}

Game.prototype.chooseRandomFromArray = function(inputArray) {
  if (inputArray instanceof Array === false) {return}
  var index = Math.floor(Math.random() * (inputArray.length));
  return inputArray[index];
}

Game.prototype.emitEvent = function(detail) {
  var event = new CustomEvent("gameEvent", {
    detail: detail
  });
  window.dispatchEvent(event);
}


/////////////////////////
// Manage Output

Game.prototype.showText = function(text,linebreak,style,scroll) {
  if (text === undefined) {return}

  if (linebreak === true) {
    //this.output.append($("<br>"));
    this.output.appendChild(document.createElement("br"));
  }

  var lineBreaks = text.split("<br>");
  var span = document.createElement("span");

  if (style !== undefined) {
    span.className = "historytext " + style;
  } else {
    span.className = "historytext";
  }

  if (lineBreaks.length > 1) {
    for (var i=0, l=lineBreaks.length; i<l; i++) {
      if (lineBreaks[i] !== "") {
        span.appendChild(document.createTextNode(lineBreaks[i]));
      }
      if (i<l-1) {
        span.appendChild(document.createElement("br"));
      }
    }
  } else {
    span.appendChild(document.createTextNode(text));
  }

  var scrollDest = this.output.offsetHeight + this.input.offsetHeight;

  //this.output.append(span);
  this.output.appendChild(span);

  if (scroll === undefined || scroll === "bottom") {
    //$('#theGame').scrollTop($('#theGame')[0].scrollHeight);
    this.container.scrollTop = this.container.scrollHeight;
  } else if (scroll === "top") {
    this.container.scrollTop = scrollDest;
  }
}

Game.prototype.clear = function() {
  //this.input.text("");
  this.input.innerHTML = "";
}

Game.prototype.clearHistory = function() {
  //this.input.text("");
  this.output.innerHTML = "";
}

Game.prototype.showScore = function() {
  this.showText('Score: ' + this.player.score + " points after " + this.player.moves + " moves.",false,"highlight1");
}

Game.prototype.listInventory = function() {
  if (this.player.inventory.length === 0) {
    this.showText("You aren't carrying anything.")
  } else {
    var inventory = "You are carrying "
    for (var i=0, l=this.player.inventory.length; i<l; i++) {
      inventory += this.player.inventory[i];
      if (i === l-1) {inventory += "."}
      else if (i === l-2) {
        if (l===2) {inventory += " and "}
        else {inventory += ", and "}
      }
      else {inventory += ", "}
    }
    this.showText(inventory);
  }
}

/////////////////////////
// Utils + Polyfills

//base32 - Crockford Base32 by latentflip - https://github.com/latentflip/base32-crockford-browser
!function(){function d(){var b=0,c=0;this.output="",this.readByte=function(d){return"string"==typeof d&&(d=d.charCodeAt(0)),b<0?c|=d>>-b:c=d<<b&248,b>3?(b-=8,1):(b<4&&(this.output+=a[c>>3],b+=5),0)},this.finish=function(d){var e=this.output+(b<0?a[c>>3]:"")+(d?"$":"");return this.output="",e}}function e(){var b=0,d=0;this.output="",this.readChar=function(a){"string"!=typeof a&&"number"==typeof a&&(a=String.fromCharCode(a)),a=a.toLowerCase();var e=c()[a];"undefined"!=typeof e&&(e<<=3,d|=e>>>b,b+=5,b>=8&&(this.output+=String.fromCharCode(d),b-=8,d=b>0?e<<5-b&255:0))},this.finish=function(c){var e=this.output+(b<0?a[d>>3]:"")+(c?"$":"");return this.output="",e}}function f(a){var b=new d,c=b.update(a,!0);return c}function g(a){var b=new e,c=b.update(a,!0);return c}var a="0123456789abcdefghjkmnpqrtuvwxyz",b={o:0,i:1,l:1,s:5},c=function(){for(var d={},e=0;e<a.length;e++)d[a[e]]=e;for(var f in b)b.hasOwnProperty(f)&&(d[f]=d[""+b[f]]);return c=function(){return d},d};d.prototype.update=function(a,b){for(var c=0;c<a.length;)c+=this.readByte(a[c]);var d=this.output;return this.output="",b&&(d+=this.finish()),d},e.prototype.update=function(a,b){for(var c=0;c<a.length;c++)this.readChar(a[c]);var d=this.output;return this.output="",b&&(d+=this.finish()),d};var h={Decoder:e,Encoder:d,encode:f,decode:g};window.base32=h}();

// Base64
//!function(){function t(t){this.message=t}var r="undefined"!=typeof exports?exports:self,e="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";t.prototype=new Error,t.prototype.name="InvalidCharacterError",r.btoa||(r.btoa=function(r){for(var o,n,a=String(r),i=0,c=e,d="";a.charAt(0|i)||(c="=",i%1);d+=c.charAt(63&o>>8-i%1*8)){if(n=a.charCodeAt(i+=.75),n>255)throw new t("'btoa' failed: The string to be encoded contains characters outside of the Latin1 range.");o=o<<8|n}return d}),r.atob||(r.atob=function(r){var o=String(r).replace(/=+$/,"");if(o.length%4==1)throw new t("'atob' failed: The string to be decoded is not correctly encoded.");for(var n,a,i=0,c=0,d="";a=o.charAt(c++);~a&&(n=i%4?64*n+a:a,i++%4)?d+=String.fromCharCode(255&n>>(-2*i&6)):0)a=e.indexOf(a);return d})}();

// Array IndexOf
Array.prototype.indexOf||(Array.prototype.indexOf=function(a,b){var c;if(null==this)throw new TypeError('"this" is null or not defined');var d=Object(this),e=d.length>>>0;if(0===e)return-1;if(c=+b||0,1/0===Math.abs(c)&&(c=0),c>=e)return-1;for(c=Math.max(0<=c?c:e-Math.abs(c),0);c<e;){if(c in d&&d[c]===a)return c;c++}return-1});

// Custom Events
!function(){function a(a,b){b=b||{bubbles:!1,cancelable:!1,detail:void 0};var c=document.createEvent("CustomEvent");return c.initCustomEvent(a,b.bubbles,b.cancelable,b.detail),c}return"function"!=typeof window.CustomEvent&&(a.prototype=window.Event.prototype,void(window.CustomEvent=a))}();
