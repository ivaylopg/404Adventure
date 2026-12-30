/* global Game, TerminalSounds, CrtTerminal */
(function () {

  const game = new Game(gameData);
  //clear gameData global
  gameData = "Hey! No peeking!";

  ///////////////////////////////////////////
  // The terminal

  const driveLight = document.getElementById("driveLight");
  let lightTimer;
  // the light on the monitor blinks with the noises of the drive
  const sounds = new TerminalSounds(function() {
    driveLight.classList.add("busy");
    clearTimeout(lightTimer);
    lightTimer = setTimeout(() => driveLight.classList.remove("busy"), 45);
  });
  new CrtTerminal(document.getElementById("theGame"), sounds);

  ///////////////////////////////////////////
  // Game events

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

  ///////////////////////////////////////////
  // The buttons on the page

  document.getElementById("helpButton").addEventListener("click", function() {
    game.externalInput("help", true);
    game.focus();
  });

  const soundButton = document.getElementById("soundButton");

  function updateSoundButton() {
    soundButton.setAttribute("aria-pressed", String(sounds.isOn()));
    soundButton.title = sounds.isOn() ? "Turn sound off" : "Turn sound on";
  }

  soundButton.addEventListener("click", function() {
    sounds.setOn(!sounds.isOn());
    updateSoundButton();
    // lets the player hear that it works
    sounds.beep();
    game.focus();
  });
  updateSoundButton();

  // browsers keep a page silent until the first click or key press
  for (const eventName of ["pointerdown", "keydown"]) {
    document.addEventListener(eventName, sounds.unlock, true);
  }
})();
