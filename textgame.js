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
  this.score = 0;

  this.setup(gameContainer);
}

Game.prototype.setup = function(container) {

  // keyword 'this' gets re-scoped in document.addEventListener(),
  // so we store the reference to the class instance here for use later
  var gameInstance = this;

  gameInstance.container = container || $("#theGame");
  gameInstance.container.html('<span id="history"></span><br><span id="input" contenteditable="true"></span>');
  gameInstance.input = $("#input");
  gameInstance.output = $("#history");

  document.addEventListener('keypress', function(e) {
    if (e.charCode == 13) {
      e.preventDefault();

      // this is technically the only place we *have* to
      // use 'gameInstance' instead of 'this'
      gameInstance.processInput();
    }
  });

  gameInstance.container[0].addEventListener('click', function() {
    gameInstance.focus();
  });

  if (gameInstance.input.length && gameInstance.output.length) {
    gameInstance.startGame();
  } else {
    console.error("Error creating game DOM");
  }
}

Game.prototype.startGame = function() {
  this.input.focus();
  this.appendToHistory("Intro",false);
}

Game.prototype.focus = function () {
  this.input.focus();
}

Game.prototype.doAction = function(parts) {
  this.appendToHistory("I don't know what that means");
}

Game.prototype.appendToHistory = function(text,linebreak) {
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
    this.appendToHistory("> " + newText);
    var parts = newText.split(" ");
    //doAction(parts);
    this.doAction(parts);
    // $(".history").append($("<p>").text(newText));
  }
}
