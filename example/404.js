/* global Game */
(function () {

  var game = new Game(gameData);
  //clear gameData global
  gameData = "Hey! No peeking!";

  // Add listener for game events
  window.addEventListener("gameEvent", function(e) {
    // remember the win, so that the rest of the website can show a badge
    if (e.detail === "win") {
      try {
        localStorage.setItem("404adventure", JSON.stringify(game.getProgress()));
      } catch (error) {
        console.warn("Could not store the win", error);
      }
    }
  });

  // Add help link
  document.getElementById("helpButton").addEventListener("click", function(e) {
    e.preventDefault();
    game.externalInput("help",true);
    game.focus();
  });
})();
