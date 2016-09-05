$(document).ready(function(){
  var game = new Game(gameData);
});

gameData = { help: 'Type something and hit enter, see what happens. Maybe you want to GO somewhere? Think of some simple verbs and try them. Sometimes you need to take a LOOK around to know what your choices are.',
  about: '"404 Adventure" by Ivaylo Getov -  v1.0 ©2016 - Luxloop',
  start: 'serverRoom',
  states: { powerOn: true, gameOver: false },
  places:
   { serverRoom:
      { intro: 'You stare at nothing. A blank screen with a blinking cursor. Whatever you were looking for isn\'t here. It could not be found.',
        hint: 'Well...that door looks like it has an electronically controlled lock, and the only other thing in here is a computer, so..............maybe try USING the computer? Just a thought.',
        states: { doorLocked: true },
        directions:
         { south:
            { place: 'data1',
              conditions:
               [ { condition: 'doorLocked',
                   state: false,
                   else: '"Yep," you say to yourself. "Definitely Locked."' } ] } },
        actions:
         { use: { 'computer/terminal': { action: 'go', destination: 'computerPrompt' } },
           unlock: { door: { action: 'text', text: 'Come on now! That\'s too easy!' } } } } } }


/*
* *help* - Type something and hit enter, see what happens. Maybe you want to GO somewhere? Think of some simple verbs and try them. Sometimes you need to take a LOOK around to know what your choices are.
* *about* - "404 Adventure" by Luxloop, v1.0 2016.
* *inventory* - (lists items currently in inventory)
* *take*
* *drop/put*
* *save*
* *load*
* *fuck/etc.*
* *score*
* *hint*
 */
