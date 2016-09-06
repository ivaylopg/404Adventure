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

var Game = function(gameData, gameContainer) {
  this.gameData = gameData;

  // make it happen
  this.setup(gameContainer);
}

Game.prototype.setup = function(container) {

  // keyword 'this' gets re-scoped in document.addEventListener(),
  // so we store the reference to the class instance here for use later
  var gameInstance = this;

  gameInstance.possibleDirections = ["north","south","east","west","northeast","northwest","southeast","southwest","up","down"]

  // abbreviations of corresponding index in directions array
  gameInstance.abbrPossDirections = ["n","s","e","w","ne","nw","se","sw","u","d"]

  // object to store player state
  gameInstance.player = {
    score: 0,
    inventory: [],
    position: ""
  }

  // Create the input box and game history inside the element with the ID specified by the user.
  // Defaults to "#theGame" if no element is provided or if it the ID cannot be found in the DOM.
  gameInstance.container = $(container).length > 0 && $(container) || $("#theGame");

  // Double-check that the container could be found. If not, throw error
  if (!gameInstance.container.length) {
    console.error("Error creating game DOM");
    return;
  }
  gameInstance.container.first().html('<span id="history"></span><br><span id="input" contenteditable="true"></span>');
  gameInstance.input = $("#input");
  gameInstance.output = $("#history");

  try {
   // add a keypress listener to the page to register ENTER and RETURN
    document.addEventListener('keypress', function(e) {
      if (e.charCode == 13) {
        e.preventDefault();

        // this is technically the only place we *have* to
        // use 'gameInstance' instead of 'this'
        gameInstance.processInput();
      }
    });

    // add a click listener to the game DIV to focus text input
    gameInstance.container[0].addEventListener('click', function() {
      gameInstance.focus();
    });

    if (gameInstance.input.length && gameInstance.output.length) {
      gameInstance.startGame();
      return;
    }
  }
  catch (e) {
    //console.error(e)
  }

  // If you got here, something has gone wrong...
  console.error("Error creating game DOM");

  // Destroy any leftover game setup
  gameInstance.container.first().html('');
}

Game.prototype.startGame = function() {
  // focus text input:
  this.input.focus();
  // Take player to first location
  this.arrive(this.gameData.start);
}

Game.prototype.focus = function () {
  this.input.focus();
}

Game.prototype.doAction = function(parts) {
  if (parts.length < 1) {
    return
  }

  var command = parts[0];

  // GO
  if (command === "go" || this.possibleDirections.indexOf(command) != -1  || this.abbrPossDirections.indexOf(command) != -1) {
    this.goSomewhere(parts)
  }

  // Default
  else {
    this.showText("I don't know what that means");
  }
}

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
    if (this.player.position.directions[direction] != undefined) {
      var destination = this.player.position.directions[direction];
      if (destination.condition !== undefined) {
        if (this.evaluateCondition(destination.condition)) {
          this.arrive(destination.place)
        } else {
          this.showText(destination.condition.else);
        }
      } else {
        this.arrive(destination.place)
      }
    } else {
      this.showText("You can't go that way");
    }
  } else {
    console.error("'this.player.position' is undefined");
  }
}

Game.prototype.arrive = function(destination) {
  if (this.gameData.places[destination] === undefined || this.gameData.places[destination] == null) {
    console.error("Destination does not exist!")
  } else {
    // store player position:
    this.player.position = this.gameData.places[destination];
    // show first location's intro text:
    this.showText(this.player.position.intro,false);
  }
}

Game.prototype.showText = function(text,linebreak) {
  if (linebreak === undefined || linebreak === true) {
    this.output.append($("<br>")).append(document.createTextNode(text));
  } else {
    this.output.append(document.createTextNode(text));
  }
  $('#theGame').scrollTop($('#theGame')[0].scrollHeight);
}

Game.prototype.processInput = function() {
  //var newText = $("<div>").text($(".input").text()).html();
  var newText = this.input.text();
  if (newText !== "") {
    this.input.text("");
    this.showText("> " + newText);
    var parts = newText.toLowerCase().split(" ");
    this.doAction(parts);
  }
}

Game.prototype.evaluateCondition = function(condition) {
  if (condition === undefined || condition === null) {
    return true;
  }

  var results = [];
  for (var i=0, l=condition.test.length; i<l; i++) {
    var thingToTest = condition.test[i];
    var result = this.player.position.states[thingToTest] || this.gameData.states[thingToTest] || false;
    results.push(result)
  }

  if(results.sort().join(',') === condition.state.sort().join(',')){
    return true;
  }
  else return false;
}
