# Rang Strike AR

A shooting game in the real world, for phones. The camera shows the real place; guns, loot, cover and one soldier are drawn into it. Play alone (**Practice**) or with 2 to 6 friends (**Room**), each on their own phone. Everybody has 2000 health (`HP` in `game.js`).

## Put it on Render

1. Put all files of this folder into a GitHub repo (without `node_modules`).
2. On Render choose **New > Web Service** and connect that repo.
3. Set these values and press **Create**:
   - Language: `Node`
   - Region: `Singapore` (nearest to India)
   - Build Command: `npm ci`
   - Start Command: `node server.js`
   - Instance Type: `Free`
4. After a short time you get a link `https://...onrender.com`. Send it to your friends.

Run **exactly one instance**: the rooms live in its memory.

## Play alone

1. Open the link in Chrome or Safari, choose **Practice**, press **Play with camera** and allow camera and motion.
2. The first time, look around slowly for a few seconds. The phone learns its own lens then and remembers it.
3. Keep the crosshair on one person (or tap on somebody): only that person becomes the soldier, and he shoots back. The target button at the top lets him go.

## Loot

You start with a **pistol, 1 grenade, 1 smoke and 1 wall**. Everything else lies around you.

- Things lie on the ground, or on something: on an ammo crate of the game, and in Practice also on **your real table, chair, bed or stairs**. The game measures real furniture while you walk up to it, so you see those things only when you are close.
- They stay in their place when you walk around them, bend down or look away.
- Walk up to a thing. When your hand can reach it, a hand appears on it. Tap it (or the green hand button) and your hand picks it up. From far away you only read how far it is.
- The small map at the top left shows everything; tap it to make it large. 24 seconds after you took a thing, something new lies somewhere.

| Thing | What it does |
|---|---|
| Ammo box | 2 magazines for the gun in your hand, 1 for each other gun |
| Medkit | +800 health in 2 seconds (shooting stops it) |
| Guns | Rifle, M4 (3x scope), SMG, shotgun, sniper (4x scope) |
| Bag level 1, 2, 3 | Without a bag you carry 1 big gun, then 2, 3 and 5; also more ammo and medkits |
| Grenade, smoke, wall | One more of it |

No room for a gun? Pick it up anyway: it changes places with the one in your hand.

**Cover:** concrete barriers, earth baskets, crates and red barrels stand on the map. They stop bullets. Crates break, barrels explode. The sandbag button puts your own wall in front of you, about 1.2 m high, for one minute or until it is shot to pieces.

**Small places:** in Practice the camera estimates how far away real walls and furniture are. Loot and cover that would be behind them come in front of them; in a very small room the large cover goes away. In a Room the map must be the same on all phones, so there it stays as it is: choose an open place.

## Play with friends

1. Choose **Room 2-6**, enter your name and the color of your T-shirt.
2. One player presses **Create room**. Friends on the same Wi-Fi see the room by themselves, others enter the 4 letters.
3. Stand together at one spot, all point the crosshair at the same far thing, and each presses **Set direction**. That spot is the middle of the map.
4. Set every friend once: press the button next to the name, hold the crosshair on that friend, press **This is the one**. All phones learn the colors of the clothes. Only players who were set can be hit, so people passing by are safe. It is enough if one phone sets each player.
5. Choose **Blue team** or **Red team**. The one who made the room presses **Start match**. After the intro you have 6 seconds to hide.
6. The score of both teams is at the top. A team loses when all its players are out; when the time is up, the team with more kills wins. Your own team cannot be hit.

**Grenade and smoke** land where the crosshair is. A grenade explodes 2.3 seconds after it leaves the hand: 110 damage up to 1.4 m, less farther away, nothing beyond 5.5 m, and only to players the thrower can see. Nobody can be aimed at behind or inside smoke for about 10 seconds.

**Real walls:** a shot only counts if that part of the body is really visible in the camera. Whatever is hidden behind a wall, a pillar or a car is safe.

**Full screen:** on Android it happens with the first tap. On an iPhone use Share > Add to Home Screen in Safari and open the game from there.

**On a slow phone** the game makes itself lighter: first the 3D things get less sharp, then shadows go and it looks for people less often. If that does not help, the sharp picture comes back. An iPhone in Low Power Mode shows 30 pictures a second, whatever the game does.

## What it cannot do

- The place of the phone comes from the camera picture, the direction sensor and the motion sensor, not from a depth camera. On recordings from real iPhones a thing that was put down 3 m away was usually about 10 cm from its spot when the player had walked up to it, and in one of ten cases more than 25 cm. Very dark places, plain shiny floors and stairs are worse.
- Real furniture is found only if its edges can be seen and the player comes closer than about 2.5 m. Not every table is found.
- The distance of real walls is an estimate and can be wrong.
- Test it on your own phone and place: all measurements here were made with recordings and simulations.

## Files

| File | What it does |
|---|---|
| `server.js` | Sends the game and connects the phones of a room |
| `index.html`, `game.js` | Screens and rules |
| `walk.js` | Where the phone is: ground, corners of real things, motion sensor, steps. Also learns the lens and the delay of the camera |
| `tops.js` | Finds real tables, chairs, beds and steps, and how high they are |
| `walls.js` | Where the floor ends and how far the walls are (model `assets/walls.bin`, trained for this game) |
| `eye.js` | Takes small pictures out of the camera video on the graphics chip, without making the game wait |
| `way.js`, `track.js` | Run `walk.js` and `tops.js` on another core of the phone and tell the game where the player is |
| `nets.js` | Runs the models for people and walls on another core of the phone (or on the graphics chip if that is not possible) |
| `loot.js` | Rules of the map: what lies where, what fits into the bag, what stops a bullet |
| `gear.js` | Draws loot, cover, the hand and the uniform of the soldier (WebGL) |
| `guns.js` | Guns and hands, from real models in `assets/` |
| `nades.js` | The canvas of the 3D world, grenades and smoke |
| `fusion.js` | Who is where: puts together what all phones see |
| `mark.js` | Knows players by the colors of their clothes, and which part of a body is visible |
| `sense.js` | Direction sensor and motion sensor |
| `net.js` | Connection to the room |
| `sound.js` | Sounds: recordings from `assets/`, the rest from code |
| `assets/` | Models, textures, explosion frames, recordings. If you change one, raise the number `ART` in `game.js` |
| `CREDITS.md` | Who made the free models and sounds |
| `outline.json` | Model for the visible part of a person (BodyPix MobileNet 0.50, Google, Apache-2.0) |
| `model.json` | Model for the joints of the body (MoveNet Lightning, Google, Apache-2.0; tfjs form from `@vladmandic/human-models`, MIT) |

The video of the camera never leaves the phone. The server only gets name, clothes colors (42 letters, no photo), direction, place on the map, distances and score, and it saves nothing. While you play with the camera, the phone also sends one line of numbers every 12 seconds about how fast the game runs (pictures per second, milliseconds per part, screen size, version of the system). That line goes to the log of the server, without a name, and is there to find out why a phone is slow.
