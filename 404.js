$(document).ready(function(){
  var game = new Game(gameData);
});

gameData =
{ help: 'Type something and hit enter, see what happens. Maybe you want to GO somewhere? Think of some simple verbs and try them. Sometimes you need to take a LOOK around to know what your choices are.',
  about: '"404 Adventure" by Ivaylo Getov -  v1.0 ©2016 - Luxloop',
  start: 'serverRoom',
  states: { powerOn: true, gameOver: false },
  places:
   { serverRoom:
      { intro: 'You stare at nothing. A blank screen with a blinking cursor. Whatever you were looking for isn\'t here. It could not be found.',
        hint: 'Well...that door looks like it has an electronically controlled lock, and the only other thing in here is a computer, so..............maybe try USING the computer? Just a thought.',
        states: { doorLocked: true, switchBroken: false },
        objects: [ 'a keycard' ],
        specialTake: [ { object: 'keycard', action: 'score', text: 'bar', points: 10 } ],
        specialDrop: [ { object: 'keycard', action: 'score', points: 10, text: 'foo' } ],
        directions:
         { south:
            { place: 'data1',
              condition:
               { test: [ 'doorLocked' ],
                 state: [ false ],
                 else: '"Yep," you say to yourself. "Definitely Locked." You\'re still stuck in this room.' } } },
        look:
         { default: [ 'You sit at a COMPUTER TERMINAL. There is a NOTE taped to the screen. The room around you is windowless, dark and full of loudly humming server towers. Bright light barely streams under the crack in the only door, to the SOUTH.' ],
           'computer/terminal': '"It\'s a UNIX System...I know this," you think to yourself. Although you\'re wrong. It\'s actually linux, but hey, close enough for Hollywood. The only text on screen says "admin:ivaylogetov.com in ~ $"',
           door: 'Just your standard impenetrable solid steel security door. It\'s got some sort of strong electromagnetic lock on it. "Fucking Magnets," you think to yourself, "How do they work?" Science. The answer is that they work because of science.',
           note: 'The note says: \'Jim - This data situation is getting crazy. Since we switched over to the experimental quantum servers, we\'ve had FOUR people get sucked in here through the superposition instability. THROUGH THE TUBES, JIM! Do you understand me?! I keep telling you, this is NOT SAFE. I can no longer be a part of this - I QUIT!!!. I\'ve taken some of the most problematic sites offline, so hopefully that keeps things quiet until you find the next poor schmuck to replace me. You\'ll have to get someone over at the reduntant farm to manually pull them off of the nightly backup. -Dolph\'',
           switch:
            [ 'It\'s a big industrial SWITCH attached to a humming box. Metal conduit runs along the wall to another box above the DOOR.',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'It is in the ON position.',
                   else: 'It is in the OFF position.' } } ] },
        actions:
         { use:
            { 'computer/terminal': { action: 'teleport', destination: 'computerPrompt' },
              door: { action: 'type', command: 'go south' },
              switch:
               { action: 'boolean',
                 test: 'switchBroken',
                 if:
                  { action: 'text',
                    text: 'You look at the mangled switch. You long to use it just one more time. Sadly, you cannot.' },
                 else:
                  { action: 'toggle',
                    state: 'powerOn',
                    doMore:
                     { action: 'boolean',
                       test: 'powerOn',
                       if:
                        { action: 'text',
                          text: 'With a loud CRACK the switch breaks off in your hand. The lights flicker and snap on. The room fills with activity as server fans begin to whirl. The TERMINAL begins to boot up.',
                          doMore:
                           { action: 'setTrue',
                             state: 'switchBroken',
                             doMore:
                              { action: 'achievement',
                                description: 'Power Broker',
                                points: 10 } } },
                       else:
                        { action: 'setFalse',
                          state: 'doorLocked',
                          doMore:
                           { action: 'text',
                             text: 'The lights suddenly cut out. The TERMINAL screen goes blank. The room goes silent as the whir of the server fans slowly dies down. The door releases from the magnet and slowly swings open under its own weight.' } } } } } },
           unlock:
            { door:
               { action: 'text',
                 text: 'Come on now! That\'s too easy! You\'re still stuck in this room.' } },
           read: { note: { action: 'type', command: 'look note' } },
           exit:
            { default:
               { action: 'text',
                 text: 'Yeah...that\'s kind of the point of this whole puzzle. But you\'re going to have to be more clever than that!' } } } } } }
