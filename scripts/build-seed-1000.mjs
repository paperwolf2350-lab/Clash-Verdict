import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.join(__dirname, 'seed-list.json');

const EXISTING_100 = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));

// Built-in 40 fighters already in fighters.ts + extraFighters.ts (never duplicate these)
const BUILTIN_40 = new Set([
  'superman', 'son goku', 'goku', 'saitama', 'thor odinson', 'thor', 'omni-man', 'homelander',
  'kratos', 'doom slayer', 'satoru gojo', 'naruto uzumaki', 'darth vader', 'iron man',
  'batman', 'spider-man', 'wolverine', 'dante', 'master chief', 'solid snake', 'john wick',
  'levi ackerman', 'achilles', 'spartan hoplite', 'feudal samurai', 'viking berserker',
  'thanos', 'the hulk', 'hulk', 'the flash', 'flash', 'wonder woman', 'captain america',
  'deadpool', 'vegeta', 'monkey d. luffy', 'luffy', 'ryomen sukuna', 'sukuna',
  'ichigo kurosaki', 'ichigo', 'sephiroth', 'link', 'geralt of rivia', 'terminator (t-800)',
  'predator (yautja)', 'sun wukong',
]);

const EXPANSION = [
  // === ANIME & MANGA (~220) ===
  "Gohan", "Piccolo", "Future Trunks", "Beerus", "Whis", "Jiren", "Cell", "Majin Buu", "Krillin", "Android 17",
  "Android 18", "Tien Shinhan", "Master Roshi", "Bardock", "Hit (Dragon Ball)", "Gogeta", "Vegito", "Zeno", "Janemba", "Cooler",
  "Kakashi Hatake", "Sakura Haruno", "Minato Namikaze", "Jiraiya", "Tsunade", "Orochimaru", "Gaara", "Rock Lee", "Might Guy", "Obito Uchiha",
  "Pain (Nagato)", "Hashirama Senju", "Tobirama Senju", "Shikamaru Nara", "Hinata Hyuga", "Killer Bee", "Kaguya Otsutsuki", "Boruto Uzumaki", "Shisui Uchiha", "Neji Hyuga",
  "Sanji", "Nami", "Usopp", "Tony Tony Chopper", "Nico Robin", "Franky", "Brook", "Jinbe", "Portgas D. Ace", "Sabo",
  "Shanks", "Whitebeard", "Kaido", "Big Mom", "Marshall D. Teach (Blackbeard)", "Dracule Mihawk", "Trafalgar Law", "Eustass Kid", "Akainu", "Kizaru",
  "Aokiji", "Monkey D. Garp", "Gol D. Roger", "Boa Hancock", "Donquixote Doflamingo", "Charlotte Katakuri", "Rob Lucci", "Yamato (One Piece)",
  "Rukia Kuchiki", "Renji Abarai", "Byakuya Kuchiki", "Kenpachi Zaraki", "Toshiro Hitsugaya", "Kisuke Urahara", "Yoruichi Shihoin", "Genryusai Yamamoto", "Ulquiorra Cifer", "Grimmjow Jaegerjaquez",
  "Yhwach", "Orihime Inoue", "Uryu Ishida", "Shunsui Kyoraku", "Mayuri Kurotsuchi",
  "Megumi Fushiguro", "Nobara Kugisaki", "Yuta Okkotsu", "Maki Zenin", "Toji Fushiguro", "Suguru Geto", "Kenjaku", "Mahito", "Jogo", "Aoi Todo",
  "Kento Nanami", "Choso", "Hakari Kinji", "Kashimo Hajime", "Mahoraga",
  "Nezuko Kamado", "Zenitsu Agatsuma", "Inosuke Hashibira", "Kyojuro Rengoku", "Tengen Uzui", "Giyu Tomioka", "Shinobu Kocho", "Muichiro Tokito", "Gyomei Himejima", "Sanemi Shinazugawa",
  "Muzan Kibutsuji", "Kokushibo", "Akaza", "Doma", "Yoriichi Tsugikuni",
  "Katsuki Bakugo", "Shoto Todoroki", "Endeavor", "Hawks", "Mirko", "Shota Aizawa", "Tomura Shigaraki", "All For One", "Dabi", "Himiko Toga", "Stain", "Twice",
  "Mikasa Ackerman", "Armin Arlert", "Erwin Smith", "Reiner Braun", "Zeke Yeager", "Annie Leonhart", "Hange Zoe", "Kenny Ackerman",
  "Power (Chainsaw Man)", "Aki Hayakawa", "Makima", "Kishibe", "Quanxi", "Reze", "Yoru (War Devil)", "Darkness Devil",
  "Jonathan Joestar", "Joseph Joestar", "Josuke Higashikata", "Jolyne Cujoh", "Johnny Joestar", "Kars", "Yoshikage Kira", "Diavolo", "Enrico Pucci", "Funny Valentine", "Bruno Bucciarati", "Jean Pierre Polnareff", "Noriaki Kakyoin",
  "Genos", "Garou", "Boros", "Bang (Silver Fang)", "Atomic Samurai", "Flashy Flash", "Mumen Rider", "King (One-Punch Man)", "Blast", "Fubuki", "Sonic (One-Punch Man)",
  "Hisoka Morow", "Kurapika", "Chrollo Lucilfer", "Meruem", "Isaac Netero", "Neferpitou", "Illumi Zoldyck", "Feitan",
  "Alphonse Elric", "Roy Mustang", "King Bradley", "Scar (Fullmetal Alchemist)", "Greed", "Envy", "Father (Fullmetal Alchemist)",
  "Griffith", "Casca", "Skull Knight", "Nosferatu Zodd",
  "Natsu Dragneel", "Erza Scarlet", "Gray Fullbuster", "Laxus Dreyar", "Acnologia", "Zeref",
  "Asta (Black Clover)", "Yuno", "Yami Sukehiro", "Julius Novachrono",
  "Rimuru Tempest", "Anos Voldigoad", "Ainz Ooal Gown", "Shalltear Bloodfallen", "Albedo",
  "Kirito", "Asuna", "Sung Jin-Woo", "Kaneki Ken", "Meliodas", "Escanor", "Ban (Seven Deadly Sins)",
  "Shinra Kusakabe", "Arthur Boyle", "Benimaru Shinmon", "Maka Albarn", "Death the Kid", "Black Star",
  "Simon the Digger", "Kamina", "Lelouch vi Britannia", "Suzaku Kururugi", "Light Yagami", "L Lawliet",
  "Vash the Stampede", "Hiei", "Kurama", "Kuwabara", "Sesshomaru", "Kagome Higurashi",
  "Sailor Moon", "Tuxedo Mask", "Pegasus Seiya", "Kenshiro", "Raoh", "Baki Hanma", "Yujiro Hanma", "Ippo Makunouchi",
  "Thorfinn", "Askeladd", "Thorkell", "Musashi Miyamoto (Vagabond)", "Kenshin Himura", "Shishio Makoto",
  "Gintoki Sakata", "Kagura (Gintama)", "Saiki Kusuo", "Reigen Arataka", "Frieren", "Fern", "Stark (Frieren)",
  "Yor Forger", "Loid Forger", "Anya Forger", "Mash Burnedead", "Kafka Hibino (Kaiju No. 8)", "Okarun (Dandadan)", "Momo Ayase",
  "Motoko Kusanagi", "Tetsuo Shima", "Kaneda Shotaro", "Shinji Ikari (Eva-01)", "Asuka Langley", "Rei Ayanami",
  "Seto Kaiba", "Yugi Muto", "Ash Ketchum", "Red (Pokemon)", "Cynthia (Pokemon)", "Omnimon", "WarGreymon",

  // === MARVEL, DC & INDIE COMICS (~175) ===
  "Black Widow", "Hawkeye", "Scarlet Spider", "Miles Morales", "Spider-Gwen", "Spider-Man 2099", "Green Goblin", "Doctor Octopus", "Kraven the Hunter", "Mysterio",
  "Sandman (Marvel)", "Electro", "Lizard (Marvel)", "Kingpin", "Bullseye", "Elektra", "Luke Cage", "Iron Fist", "Jessica Jones", "Moon Knight",
  "Blade", "Morbius", "Ant-Man", "Wasp", "Vision", "Falcon", "Winter Soldier", "War Machine", "Captain Marvel", "Ms. Marvel",
  "She-Hulk", "Red Hulk", "Abomination", "Loki", "Hela", "Odin", "Valkyrie", "Beta Ray Bill", "Gorr the God Butcher", "Surtur",
  "Star-Lord", "Gamora", "Drax the Destroyer", "Rocket Raccoon", "Groot", "Nebula", "Adam Warlock", "Nova (Richard Rider)", "Galactus", "Eternity",
  "Living Tribunal", "Beyonder", "Sentry", "Hyperion", "Blue Marvel", "Gladiator (Marvel)", "Kang the Conqueror", "Ultron", "Taskmaster", "Baron Zemo",
  "Red Skull", "MODOK", "Crossbones", "Cable", "Cyclops", "Jean Grey (Phoenix)", "Storm", "Rogue", "Gambit", "Nightcrawler",
  "Colossus", "Beast", "Iceman", "Professor X", "Emma Frost", "Psylocke", "Magik", "Juggernaut", "Sabretooth", "Mystique",
  "Apocalypse", "Mister Sinister", "X-23", "Domino", "Mr. Fantastic", "Invisible Woman", "Human Torch", "The Thing", "Namor", "Mephisto",
  "Dormammu", "Shuma-Gorath", "Knull", "Gwenpool", "Squirrel Girl", "Howard the Duck", "Shang-Chi", "Nick Fury",
  "Robin (Damian Wayne)", "Red Hood", "Red Robin", "Batgirl", "Catwoman", "Harley Quinn", "Poison Ivy", "Bane", "Ra's al Ghul", "Scarecrow",
  "Riddler", "Two-Face", "Penguin", "Mr. Freeze", "Killer Croc", "Clayface", "Solomon Grundy", "Hush", "Azrael", "Batman Who Laughs",
  "Supergirl", "Power Girl", "Superboy", "General Zod", "Doomsday", "Brainiac", "Lex Luthor", "Bizarro", "Metallo", "Parasite",
  "Reverse-Flash", "Zoom (Hunter Zolomon)", "Kid Flash", "Captain Cold", "Gorilla Grodd", "Sinestro", "Atrocitus", "Larfleeze", "John Stewart", "Kyle Rayner",
  "Martian Manhunter", "Shazam", "Black Adam", "Green Arrow", "Black Canary", "Hawkman", "Hawkgirl", "Zatanna", "John Constantine", "Swamp Thing",
  "Raven (DC)", "Starfire", "Beast Boy", "Blue Beetle", "Booster Gold", "Plastic Man", "Firestorm", "Atom", "Static Shock", "Lobo",
  "Cheetah", "Ares (DC)", "Black Manta", "Ocean Master", "Trigon", "Anti-Monitor", "Lucifer Morningstar", "Doctor Manhattan", "Rorschach", "Ozymandias",
  "The Comedian", "V (V for Vendetta)", "Atom Eve", "Battle Beast", "Thragg", "Conquest", "Allen the Alien", "Robot (Invincible)", "Rex Splode",
  "Billy Butcher", "Soldier Boy", "A-Train", "Black Noir", "Queen Maeve", "Starlight", "Stormfront",
  "Leonardo (TMNT)", "Raphael (TMNT)", "Donatello (TMNT)", "Michelangelo (TMNT)", "Shredder", "Splinter", "Casey Jones",
  "Optimus Prime", "Megatron", "Bumblebee", "Starscream", "Grimlock", "Soundwave", "Unicron",
  "He-Man", "Skeletor", "Lion-O", "Snake Eyes", "Storm Shadow", "Judge Dredd", "The Mask", "Kick-Ass", "Hit-Girl", "Scott Pilgrim",

  // === VIDEO GAMES (~175) ===
  "Luigi", "Princess Peach", "Wario", "Waluigi", "Yoshi", "Donkey Kong", "Diddy Kong", "King K. Rool", "Rosalina", "Bowser Jr.",
  "Zelda", "Ganondorf", "Midna", "Fierce Deity Link", "Tails", "Knuckles", "Dr. Eggman", "Metal Sonic", "Silver the Hedgehog", "Amy Rose",
  "King Dedede", "Bandana Waddle Dee", "Lucario", "Greninja", "Rayquaza", "Arceus", "Gengar", "Dragonite", "Garchomp", "Machamp",
  "Gardevoir", "Blaziken", "Snorlax", "Eevee", "Gyarados", "Lugia", "Ho-Oh", "Dialga", "Palkia", "Giratina",
  "Ridley", "Dark Samus", "Fox McCloud", "Falco Lombardi", "Wolf O'Donnell", "Captain Falcon", "Ness", "Lucas (Mother 3)", "Marth", "Ike",
  "Byleth", "Shulk", "Pit (Kid Icarus)", "Palutena", "Olimar", "Isabelle (Animal Crossing)", "Villager", "Little Mac", "Pac-Man",
  "Tifa Lockhart", "Aerith Gainsborough", "Barret Wallace", "Zack Fair", "Squall Leonhart", "Tidus", "Lightning (Final Fantasy)", "Noctis Lucis Caelum", "Clive Rosfield", "Kefka Palazzo",
  "Riku", "Roxas", "Aqua (Kingdom Hearts)", "Xehanort", "Chrono", "2B (NieR: Automata)", "9S", "A2",
  "Nero (Devil May Cry)", "Trish", "Lady (Devil May Cry)", "Atreus", "Zeus (God of War)", "Thor (God of War)", "Baldur (God of War)", "Odin (God of War)",
  "Arbiter", "Atriox", "Noble Six", "Marcus Fenix", "Commander Shepard", "Garrus Vakarian", "Wrex", "Sam Fisher", "Big Boss", "Raiden (Metal Gear)",
  "Jetstream Sam", "Senator Armstrong", "Revolver Ocelot", "Liquid Snake", "Quiet",
  "Chris Redfield", "Jill Valentine", "Claire Redfield", "Ada Wong", "Albert Wesker", "Nemesis (Resident Evil)", "Mr. X", "Lady Dimitrescu",
  "Pyramid Head", "Isaac Clarke", "Gordon Freeman", "Chell (Portal)", "GLaDOS", "Heavy (TF2)", "Scout (TF2)", "Spy (TF2)", "Soldier (TF2)", "Pyro (TF2)",
  "Tracer", "Genji", "Reaper (Overwatch)", "Doomfist", "D.Va", "Reinhardt", "Widowmaker", "Hanzo",
  "Ken Masters", "Chun-Li", "Akuma", "M. Bison", "Guile", "Cammy", "Zangief", "Sagat", "Juri Han",
  "Liu Kang", "Raiden (Mortal Kombat)", "Johnny Cage", "Sonya Blade", "Kitana", "Mileena", "Shao Kahn", "Shang Tsung", "Goro", "Noob Saibot", "Kenshi",
  "Kazuya Mishima", "Jin Kazama", "Heihachi Mishima", "King (Tekken)", "Paul Phoenix", "Terry Bogard", "Mai Shiranui", "Sol Badguy", "Ky Kiske", "Ragna the Bloodedge",
  "Zero (Mega Man)", "Mega Man X", "Proto Man", "Sigma", "Crash Bandicoot", "Spyro the Dragon", "Ratchet & Clank", "Jak & Daxter", "Sly Cooper", "Nathan Drake",
  "Lara Croft", "Ellie (The Last of Us)", "Joel Miller", "Aloy", "Jin Sakai", "Cole MacGrath", "Alex Mercer", "Delsin Rowe",
  "Altair Ibn-La'Ahad", "Connor Kenway", "Edward Kenway", "Kassandra", "Eivor", "Agent 47", "Max Payne", "Trevor Philips", "CJ (San Andreas)", "John Marston",
  "V (Cyberpunk 2077)", "Johnny Silverhand", "Adam Smasher", "David Martinez",
  "Tarnished (Elden Ring)", "Malenia", "Radahn", "Chosen Undead", "Ashen One", "Hunter (Bloodborne)", "Wolf (Sekiro)", "Dragonborn (Skyrim)", "Alduin", "Courier Six",
  "Vault Dweller", "Frank Horrigan", "Ciri", "Yennefer", "Arthur (Ghosts 'n Goblins)", "Simon Belmont", "Alucard (Castlevania)", "Dracula (Castlevania)",
  "Hollow Knight (The Knight)", "Hornet (Hollow Knight)", "Shovel Knight", "Cuphead", "Sans", "Undyne", "Frisk", "Chara", "Asriel Dreemurr",
  "Freddy Fazbear", "Springtrap", "Bendy", "Slender Man", "Herobrine", "Ender Dragon", "Wither", "Terrarian", "V1 (Ultrakill)", "Zagreus",
  "Jinx (League of Legends)", "Vi (League of Legends)", "Yasuo", "Zed", "Ahri", "Aurelion Sol", "Mordekaiser", "Aatrox", "Kratos (Classic)", "Peashooter", "Crazy Dave",

  // === CARTOONS & WESTERN ANIMATION (~95) ===
  "Patrick Star", "Sandy Cheeks", "Squidward Tentacles", "Plankton", "Daffy Duck", "Wile E. Coyote", "Road Runner", "Taz", "Tom Cat", "Jerry Mouse",
  "Mickey Mouse", "Donald Duck", "Goofy", "Stitch", "Elsa", "Hercules (Disney)", "Mulan", "Aladdin", "Genie (Aladdin)", "Maleficent",
  "Maui", "Simba", "Tarzan", "Mr. Incredible", "Elastigirl", "Dash Parr", "Violet Parr", "Frozone", "Syndrome", "Jack-Jack",
  "Shrek", "Puss in Boots", "Death (Puss in Boots)", "Po (Kung Fu Panda)", "Tai Lung", "Tigress", "Master Shifu", "Kai (Kung Fu Panda)", "Lord Shen",
  "Hiccup & Toothless", "Megamind", "Metro Man", "Tighten", "Gru", "Minions",
  "Katara", "Sokka", "Toph Beifong", "Zuko", "Iroh", "Azula", "Fire Lord Ozai", "Korra", "Amon", "Zaheer",
  "Finn the Human", "Jake the Dog", "Marceline", "Ice King", "The Lich", "Mordecai", "Rigby", "Skips", "Pops",
  "Steven Universe", "Garnet", "Pearl", "Amethyst", "Dipper Pines", "Mabel Pines", "Stanford Pines", "Luz Noceda", "Eda Clawthorne", "Anne Boonchuy",
  "Kim Possible", "Shego", "Perry the Platypus", "Dr. Doofenshmirtz", "Phineas & Ferb", "Gumball Watterson", "Nicole Watterson", "Blossom (Powerpuff Girls)", "Bubbles", "Buttercup", "Mojo Jojo", "HIM",
  "Courage the Cowardly Dog", "Dexter (Dexter's Lab)", "Johnny Bravo", "Ed (Ed, Edd n Eddy)", "Aku", "Kevin Levin", "Gwen Tennyson", "Vilgax",
  "Peter Griffin", "Homer Simpson", "Eric Cartman", "Randy Marsh", "Stewie Griffin", "Bender", "Morty Smith", "BoJack Horseman", "Sterling Archer",
  "Scooby-Doo", "Shaggy Rogers", "Ultra Instinct Shaggy", "Inspector Gadget", "Garfield", "Snoopy", "Woody Woodpecker", "Pink Panther",

  // === MOVIES, SCI-FI, FANTASY & TV (~115) ===
  "Anakin Skywalker", "Ahsoka Tano", "Mace Windu", "Qui-Gon Jinn", "Darth Maul", "Count Dooku", "General Grievous", "Boba Fett", "Jango Fett", "Din Djarin (Mandalorian)",
  "Han Solo", "Chewbacca", "Leia Organa", "Kylo Ren", "Rey", "Darth Revan", "Starkiller", "Cad Bane", "Grand Admiral Thrawn",
  "Aragorn", "Legolas", "Gimli", "Frodo Baggins", "Samwise Gamgee", "Boromir", "Saruman", "Witch-king of Angmar", "Balrog", "Smaug", "Gollum",
  "Hermione Granger", "Ron Weasley", "Albus Dumbledore", "Severus Snape", "Sirius Black", "Bellatrix Lestrange", "Grindelwald", "Dobby",
  "Morpheus", "Trinity", "Agent Smith", "Paul Atreides", "Duncan Idaho", "Feyd-Rautha",
  "T-1000", "Sarah Connor", "RoboCop", "Ellen Ripley", "Dutch (Predator)", "Rambo", "Rocky Balboa", "Ivan Drago", "Apollo Creed", "Adonis Creed",
  "Bruce Lee", "Ip Man", "Jackie Chan", "Chuck Norris", "Ethan Hunt", "James Bond", "Jason Bourne", "Bryan Mills (Taken)", "Jack Reacher", "Dominic Toretto",
  "Luke Hobbs", "Max Rockatansky (Mad Max)", "Furiosa", "Indiana Jones", "Jack Sparrow", "Davy Jones", "Will Turner", "Zorro", "Inigo Montoya", "Westley",
  "Maximus Decimus Meridius", "King Leonidas", "William Wallace", "Conan the Barbarian", "Red Sonja", "Beowulf", "King Arthur", "Merlin", "Robin Hood",
  "Percy Jackson", "Annabeth Chase", "Eragon", "Kaladin Stormblessed", "Kelsier", "Rand al'Thor", "Kvothe", "Drizzt Do'Urden", "Elric of Melnibone",
  "Jon Snow", "Daenerys Targaryen", "Arya Stark", "Jaime Lannister", "The Mountain", "The Hound", "Oberyn Martell", "Khal Drogo", "Night King", "Daemon Targaryen",
  "Walter White", "Mike Ehrmantraut", "Lalo Salamanca", "Gus Fring", "Tony Soprano", "Thomas Shelby", "Ragnar Lothbrok", "Bjorn Ironside", "Lagertha",
  "Eleven (Stranger Things)", "Vecna", "Demogorgon", "Buffy Summers", "Dean Winchester", "Sam Winchester", "Castiel", "The Doctor (Doctor Who)",
  "Spock", "Captain Kirk", "Jean-Luc Picard", "Data (Star Trek)", "Worf", "Khan Noonien Singh",
  "Sherlock Holmes", "James Moriarty", "James Bond (Daniel Craig)", "Beatrix Kiddo (The Bride)", "Django", "Anton Chigurh", "Tyler Durden", "Patrick Bateman", "Vito Corleone", "Scarface",

  // === HORROR, MONSTERS & KAIJU (~55) ===
  "Freddy Krueger", "Leatherface", "Ghostface", "Chucky", "Pinhead", "Pennywise", "Art the Clown", "Candyman", "Jigsaw", "Hannibal Lecter",
  "Count Dracula", "Frankenstein's Monster", "The Wolfman", "The Mummy", "Invisible Man", "Nosferatu", "Cthulhu", "King Ghidorah", "Mothra", "Rodan",
  "Mechagodzilla", "Destoroyah", "SpaceGodzilla", "Gigan", "Gamera", "Ultraman", "Gipsy Danger", "Striker Eureka", "Cloverfield Monster", "Stay Puft Marshmallow Man",
  "Kraken", "Leviathan", "Hydra", "Medusa", "Minotaur", "Cerberus", "Chimera", "Manticore", "Basilisk", "Phoenix",
  "Bigfoot", "Mothman", "Chupacabra", "Loch Ness Monster", "Wendigo", "Skinwalker", "Banshee", "Dullahan", "Vampire Lord", "Werewolf Alpha",
  "The Thing (1982)", "Graboid", "Indominus Rex", "Megalodon", "Jaws (Bruce)",

  // === MYTHOLOGY & FOLKLORE (~45) ===
  "Zeus", "Poseidon", "Hades", "Athena", "Ares", "Apollo", "Artemis", "Hermes", "Hephaestus", "Heracles",
  "Perseus", "Odysseus", "Hector", "Theseus", "Jason (Argonauts)", "Cronus", "Typhon",
  "Odin (Mythology)", "Thor (Mythology)", "Loki (Mythology)", "Tyr", "Freyja", "Fenrir", "Jormungandr", "Valkyrie (Mythology)", "Sigurd",
  "Ra", "Anubis", "Horus", "Osiris", "Set", "Sekhmet", "Sobek",
  "Shiva", "Vishnu", "Indra", "Hanuman", "Kali", "Rama",
  "Amaterasu", "Susanoo", "Tsukuyomi", "Raijin", "Quetzalcoatl", "Cu Chulainn", "Gilgamesh", "Enkidu", "Paul Bunyan",

  // === HISTORICAL WARRIORS (~35) ===
  "Miyamoto Musashi", "Oda Nobunaga", "Minamoto no Yoshitsune", "Tomoe Gozen", "Hattori Hanzo",
  "Julius Caesar", "Alexander the Great", "Hannibal Barca", "Spartacus", "Genghis Khan",
  "Attila the Hun", "Saladin", "Richard the Lionheart", "Joan of Arc", "El Cid",
  "Blackbeard", "William Marshal", "Vlad the Impaler", "Lu Bu", "Guan Yu",
  "Zhang Fei", "Zhao Yun", "Sun Tzu", "Aztec Jaguar Warrior", "Maori Toa",
  "Zulu Impi Warrior", "Apache Warrior", "Comanche Raider", "Mongol Horse Archer", "Persian Immortal",
  "Ottoman Janissary", "Scottish Highlander", "French Musketeer", "US Navy SEAL", "British SAS Operative",

  // === REAL ANIMALS & DINOSAURS (~55) ===
  "African Elephant", "Polar Bear", "Kodiak Bear", "Siberian Tiger", "African Lion", "Jaguar", "Leopard", "Snow Leopard", "Cheetah", "Cougar",
  "Gray Wolf", "Spotted Hyena", "Wolverine (Animal)", "Honey Badger", "Hippopotamus", "White Rhinoceros", "Cape Buffalo", "Moose", "Bison", "Wild Boar",
  "Saltwater Crocodile", "Nile Crocodile", "Komodo Dragon", "Green Anaconda", "King Cobra", "Black Mamba", "Great White Shark", "Orca (Killer Whale)", "Giant Squid", "Colossal Squid",
  "Sperm Whale", "Blue Whale", "Hippo", "Chimpanzee", "Orangutan", "Baboon", "Kangaroo", "Cassowary", "Harpy Eagle", "Golden Eagle",
  "Ostrich", "Mantis Shrimp", "Goliath Birdeater", "Triceratops", "Velociraptor", "Spinosaurus", "Stegosaurus", "Ankylosaurus", "Allosaurus", "Carnotaurus",
  "Giganotosaurus", "Mosasaurus", "Quetzalcoatlus", "Saber-Toothed Tiger (Smilodon)", "Woolly Mammoth", "Dire Wolf", "Titanoboa", "Gigantopithecus"
];

function norm(s) {
  return String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const seen = new Set([...BUILTIN_40].map(norm));
const finalList = [];

for (const name of [...EXISTING_100, ...EXPANSION]) {
  const k = norm(name);
  if (!k || seen.has(k)) continue;
  seen.add(k);
  finalList.push(name);
  if (finalList.length === 1000) break;
}

fs.writeFileSync(SEED_PATH, JSON.stringify(finalList, null, 2));
console.log(`Wrote ${finalList.length} unique fighters to scripts/seed-list.json`);
