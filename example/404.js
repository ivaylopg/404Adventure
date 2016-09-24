(function () {

  if (!window.addEventListener) {
    console.warn("IE 8 Warning")
  }

  var game = new Game(gameData);
  //clear gameData global
  gameData = "Hey! No peeking!";

  // Add listener for game events
  window.addEventListener("gameEvent", function(e) {
    console.log(e.detail)
  });

})();
