# Velora V11

## Play on your computer

1. Extract the whole ZIP. Open a terminal in the Velora-V11 folder.
2. With Node.js 18 or newer installed, run `npm start`. The game and its libraries are bundled, so you can skip the install step.
3. Open [Velora](http://127.0.0.1:4173/) in a modern browser. Stop the server with Ctrl+C.

If you have Python 3, you can also use `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist` from the same folder. On Windows, use `py -m http.server 4173 --bind 127.0.0.1 --directory dist`.

Use a local server because the browser needs HTTP to load the game modules and WebAssembly. To host on a static site, publish the contents of `dist` with `index.html` at the web root.

## Formula GP

Select Formula GP, enter a driver name, choose 1, 3 or 5 laps and press Start GP. The first orange ramp is on the right. Enter at 108 km/h or faster. Aim for the middle of the tyre and land between the cyan lines to earn ERS. Take the flat lane to skip a jump. Follow the yellow arrows to avoid the tyre barriers. Tap Live to toggle the full standings.

| Action | Key |
| --- | --- |
| Accelerate or brake | W or S, up or down |
| Steer | A or D, left or right |
| Boost or ERS | Shift |
| Gear up toward P / down toward D | Q / E |
| Change camera | C |
| Pause | Esc or P |
| Restart | R |
| Sound | M |

On phones the game runs in landscape with a cockpit: drag the steering wheel to steer (it self-centres when you let go), press the GAS and BRAKE pedals, and slide the P R N D gear lever. The gearbox works like a real automatic: the brake never reverses, select R and press GAS to reverse, N and P only rev the engine, and P or R can only be selected once the car has stopped. Android and iPad go full screen on the first touch. iPhone Safari does not allow full screen for web pages, so on iPhone use Share, then Add to Home Screen, and open Velora from the Home Screen; the game shows these steps itself. Driver names and race progress are saved in the browser. A new local address starts with its own save data.

## Online races

Tap **Online** in the lobby. Enter your name, pick Grand Race or Formula GP, then either **Quick match** (joins any open room, or opens one that starts by itself 15 seconds after a second driver arrives) or **Create room** and send the 4-letter code or the **Share link** to friends. Up to 7 drivers race together; the host presses **Start race**.

Every player drives their own car and the server (`live.mjs`, on the same address at `/live`) forwards each car's position about 15 times a second. Cars collide, and RAM knockouts work between players in Grand Race. When a car is wrecked it explodes and burns, then warps back to the last checkpoint (one is saved every 400 m) and drops back onto the road. Run `node test-live.mjs` and `node test-wreck.mjs` to check the room server and the wreck sequence.

## Source and tests

The editable game modules and the playable build share the same `dist` directory. Start with `game.js`, `hub.js` and `hud.js`. Formula GP uses `porto.js`, `gptrack.js`, `grandprix.js`, `gp-stunts.js`, `gp-show.js` and `singleseater.js`.

Run `node test-gp-stunts.mjs` to check jumps and tyre collisions, or `node test-porto.mjs` to test the full circuit. The other test scripts can also be run directly with Node.

The compiled `dist/pipeline.wasm` is included. If you edit `pipeline.c`, use Zig 0.13.0 and run `sh compile.sh` to rebuild it. Third-party licenses are included in `dist`.
