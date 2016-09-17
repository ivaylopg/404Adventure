$(document).ready(function(){
  var game = new Game(gameData);
});

gameData =
{ help: '<br>Welcome to 404 Adventure - Page Not Found. <br><br>This is a text-adventure game. You play by typing commands and using your imagination. Type something and hit enter, see what happens. Maybe you want to GO somewhere? Think of some simple verbs and try them. Sometimes you need to take a LOOK around to know what your choices are. <br><br>- You can save your game with the \'save\' command, and restore it with the \'load\' command. <br>- Directions are: north, south, east, west, northeast, southeast, northwest, southwest, up, down. <br>- These can be abbreviated: n, s, e, w, ne, se, nw, sw, u, d. <br>- You can be concise. \'south\' or \'s\' will work just as well as \'go south\' and some commands can be shortenned to their first letter, like \'i\' for \'inventory\' <br>- valid commands include: \'go\' - \'look\' - \'take\' - \'drop\' - \'use\' - \'score\' <br>- there are other valid commands, but it\'s up to you to find them!',
  about: '"404 Adventure" by Ivaylo Getov -  v1.0 ©2016 - Luxloop',
  start: 'serverRoom',
  states: { powerOn: true, gameOver: false },
  intro: 'You stare at nothing. A blank screen with a blinking cursor. Whatever you were looking for isn\'t here. It could not be found.',
  places:
   { serverRoom:
      { hint: 'Try LOOKING at stuff. Sometimes that leads to new things to LOOK at, and sometimes it even leads to things you can USE.',
        states: { doorLocked: true, switchBroken: false },
        objects: [],
        directions:
         { south:
            { place: 'officeHallway',
              condition:
               { test: [ 'doorLocked' ],
                 state: [ false ],
                 else: '"Yep," you say to yourself. "Definitely Locked." You\'re still stuck in this room.' } } },
        look:
         { default:
            [ 'You stand at a COMPUTER TERMINAL. There is a NOTE taped to the screen. The room around you is windowless, dark ',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'and full of loudly humming server racks. Bright light barely streams under the crack in the only DOOR, to the south.',
                   else: 'and full of dormant server racks. You can barely make out a faint redish light coming through a crack under the only DOOR, to the south.' } },
              'A metal PIPE runs along the wall from a box above the door.' ],
           'computer/terminal': '"It\'s a UNIX System...I know this," you think to yourself. Although you\'re wrong. It\'s actually linux, but hey, close enough for Hollywood.',
           door: 'Just your standard impenetrable solid steel security door. A metal PIPE runs along the wall to a box above the door, probably connected to some sort of strong electromagnetic lock. "Fucking Magnets," you think to yourself, "How do they work?" Science. The answer is that they work because of science.',
           note: 'The note says: \'Jim - This data situation is getting crazy. Since we switched over to the experimental quantum servers, we\'ve had FOUR people get sucked in here through the superposition instability. THROUGH THE TUBES, JIM! Do you understand me?! I keep telling you, this is NOT SAFE. I can no longer be a part of this - I QUIT!!!. I\'ve taken some of the most problematic sites offline, so hopefully that keeps things quiet until you find the next poor schmuck to replace me. You\'ll have to get someone over at the reduntant farm to manually pull them off of the nightly backup. -Dolph\'',
           pipe: 'A thin steel PIPE runs along the south wall. It seems to connect the box above the door to another box with a large SWITCH.',
           switch:
            [ 'It\'s a big industrial SWITCH attached to a humming box.',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'It is in the ON position. ',
                   else: 'It is in the OFF position. ' } },
              'Metal pipe runs along the wall to another box above the DOOR.' ] },
        actions:
         { use:
            { 'computer/terminal':
               { action: 'boolean',
                 test: 'powerOn',
                 if: { action: 'teleport', destination: 'computerPrompt' },
                 else:
                  { action: 'text',
                    text: 'You have a hard time using the TERMINAL. You spend some time trying to figure out why before you remember that things like computers only work when the power is ON. You also realize that you\'re standing alone in room that\'s totally dark. This makes you sad.' } },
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
           open: { door: { action: 'type', command: 'go south' } },
           read: { note: { action: 'type', command: 'look note' } },
           exit:
            { default:
               { action: 'text',
                 text: 'Yeah...that\'s kind of the point of this whole puzzle. But you\'re going to have to be more clever than that!' } },
           take: { note: { action: 'text', text: 'You should probably leave that here.' } } } },
     officeHallway:
      { states: {},
        objects: [],
        directions:
         { north: { place: 'serverRoom' },
           west: { place: 'officeHallwayWest' },
           east: { place: 'officeHallwayEast' } },
        look:
         { default:
            [ 'You are in a short east/west hallway.',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'Fluorescent lighting hums overheard.',
                   else: 'Dim red lights near the floor barely illuminate the hallway.' } },
              'There is a DOOR to the north and a WINDOW to the south.' ],
           window: 'A vast, almost endless server farm stretches out below you as far as you can see. Above it all is a convoluted web of pipes and tubes. "Huh," you say to yourself, "Turns out that it\'s a \'Series of Tubes\' after all." Among the servers you can just make out the occasional MSE-6 scurrying around. Every few seconds, you see people wearing leather trenchcoats zip down the hallways on rollerblades. Above it all hangs a sign that says "It Has Been [ ] Days Since an Incident!" There is no number.' } },
     officeHallwayWest:
      { states: {},
        objects: [],
        directions:
         { north:
            { action: 'text',
              text: 'You crack the door and peek into a windowless office. A pale engineer looks up from the green glow of his terminal and rubs his eyes. He does not recognize you. "Emacs is better than Vim!" He Screams. "Let me show y-" You quickly close the door. You are back in the hallway.' },
           east: { place: 'officeHallway' } },
        look:
         { default:
            [ 'You are at the west end of a short east/west hallway.',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'Fluorescent lighting hums overheard.',
                   else: 'Dim red lights near the floor barely illuminate the hallway.' } },
              'There is a DOOR to the north and a WINDOW to the south.' ],
           window: 'A vast, almost endless server farm stretches out below you as far as you can see. Above it all is a convoluted web of pipes and tubes. "Huh," you say to yourself, "Turns out that it\'s a \'Series of Tubes\' after all." Among the servers you can just make out the occasional MSE-6 scurrying around. Every few seconds, you see people wearing leather trenchcoats zip down the hallways on rollerblades. Above it all hangs a sign that says "It Has Been [ ] Days Since an Incident!" There is no number.' } },
     officeHallwayEast:
      { states: {},
        objects: [],
        directions: { west: { place: 'officeHallway' }, down: { place: 'data1' } },
        look:
         { default:
            [ 'You are at the east end of a short east/west hallway.',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'Fluorescent lighting hums overheard.',
                   else: 'Dim red lights near the floor barely illuminate the hallway.' } },
              'There is a DOOR to the north and a WINDOW to the south. A STAIRCASE leads down from here.' ],
           window: 'A vast, almost endless server farm stretches out below you as far as you can see. Above it all is a convoluted web of pipes and tubes. "Huh," you say to yourself, "Turns out that it\'s a \'Series of Tubes\' after all." Among the servers you can just make out the occasional MSE-6 scurrying around. Every few seconds, you see people wearing leather trenchcoats zip down the hallways on rollerblades. Above it all hangs a sign that says "It Has Been [ ] Days Since an Incident!" There is no number.' },
        actions: { use: { stairs: { action: 'type', command: 'go down' } } } },
     data1:
      { states: {},
        objects: [],
        directions: { up: { place: 'serverRoom' } },
        look:
         { default:
            [ 'You are in a long east/west hallway among endless rows of server racks, too tall to see over. "I could get lost in here," you think to yourself, and you are correct.',
              { condition:
                 { test: [ 'powerOn' ],
                   state: [ true ],
                   if: 'A harsh, bright light illuminates this part of the hallway, making it hard to see where it leads farther in to the darkness.',
                   else: 'Dim red lights near the floor barely illuminate the hallway, seemingly going on forever into the darkness.' } },
              'A STAIRCASE leads up from here.' ] },
        actions: { use: { stairs: { action: 'type', command: 'go up' } } } } } }
