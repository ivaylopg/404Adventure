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
              condition:
               { test: [ 'doorLocked' ],
                 state: [ false ],
                 else: '"Yep," you say to yourself. "Definitely Locked." You\'re still stuck in this room.' } } },
        look:
         { default: 'You sit at a COMPUTER TERMINAL. The room around you is windowless, dark and full of loudly humming server towers. Bright light barely streams under the crack in the only door, to the SOUTH.',
           'computer/terminal': '"It\'s a UNIX System...I know this," you think to yourself. Although you\'re wrong. It\'s actually linux, but hey, close enough for Hollywood. The only text on screen says "admin:ivaylogetov.com in ~ $"',
           door: 'Just your standard impenetrable solid steel security door. It\'s got some sort of strong electromagnetic lock on it. "Fucking Magnets," you think to yourself, "How do they work?" Science. The answer is that they work because of science.' },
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
