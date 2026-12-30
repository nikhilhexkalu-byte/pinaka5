# Credits

Rang Strike AR uses these free works. All were resized, cut or mixed for phones.

## 3D models

| In the game | Source | Author | Licence |
|---|---|---|---|
| Rifle | [AKM](https://opengameart.org/content/akm) | LonesomeDucky | CC0 |
| Sniper with scope | [Bolt Action Rifle 7.62](https://polyhaven.com/a/bolt_action_rifle_7_62) | Mateusz Sadek, Poly Haven | CC0 |
| Pistol | [Service Pistol](https://polyhaven.com/a/service_pistol) | Mateusz Sadek, Poly Haven | CC0 |
| Grenade, and the fuse of the smoke can | [Mk2 Grenade](https://opengameart.org/content/mk2-grenade) | LonesomeDucky | CC0 |
| Hands and arms | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), avatar Military_Male_03 | Microsoft | MIT, see below |
| Uniform of the soldier | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), avatar Military_Male_01 | Microsoft | MIT, see below |
| Helmet of the soldier | [PBR Tactical Helmet](https://sketchfab.com/3d-models/ad5de2de22af429cbcaf2a96e3520b80) | Simon Coenen | CC BY 4.0 |
| M4 | [AR-15 style rifle](https://sketchfab.com/3d-models/50d33435445e439c95e3b36e9d4bd798) | Mateusz Woliński | CC BY 4.0 |
| SMG | [MP5K](https://sketchfab.com/3d-models/b47fa4053c1e4cfabe91b0046689f8c9) | Shorty_Digitan | CC BY 4.0 |
| Shotgun | [Shotgun](https://sketchfab.com/3d-models/bec49e6f99e347cbb60e6390b2c4202c) | Jonathan Steylaerts | CC BY 4.0 |
| Bag level 1 | [Military Tactical Backpack](https://sketchfab.com/3d-models/9fa2da2c42234b58896e8d23393cac24) | Liam3D | CC BY 4.0 |
| Bag level 2 | [Military Bag](https://sketchfab.com/3d-models/67ea6da8af1341cba1322027bc47feaa) | kolopolo | CC BY 4.0 |
| Bag level 3 | [military_backpack](https://sketchfab.com/3d-models/2b4e4303a4ec42f69c3c91c16ea72828) | InReality Solutions | CC BY 4.0 |
| Medkit | [Tactical FIRST AID KIT](https://sketchfab.com/3d-models/011c33c121284bc88bb765a85511dae1) | Ruslan Koschey | CC BY 4.0 |
| Sandbags | [Sandbag](https://sketchfab.com/3d-models/169d7e568e594e0780f5742c48a9e3b0) | challe3d | CC BY 4.0 |
| Earth baskets | [Hesco box](https://opengameart.org/content/hesco-box) | Yughues (Nobiax) | CC0 |
| Concrete barrier | [Concrete Road Barrier 02](https://polyhaven.com/a/concrete_road_barrier_02) | Amal Kumar, Poly Haven | CC0 |
| Crates | [Old Military Crate](https://polyhaven.com/a/old_military_crate) | Jack Mavar, Poly Haven | CC0 |
| Red barrel | [Barrel_01](https://polyhaven.com/a/Barrel_01) | Jorge Camacho, Poly Haven | CC0 |
| Ammo box | [Ammo Box](https://polyhaven.com/a/ammo_box) | DanKit, Poly Haven | CC0 |

The licence of the CC BY models is [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). They were changed for this game: far fewer triangles, smaller pictures in shared sheets, other colours, and flags, names and unit signs taken off. The red dot sight, the smoke can and its paint were made for this game.

## Explosion and smoke

Fire, dust and smoke frames: [Free VFX image sequences and flipbooks](https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks) by Thomas Iché, Unity Labs (Explosion02HD, Explosion01-light-nofire, Cloud01, WispySmoke01), CC0.

## Sounds (freesound.org, all CC0)

| Used for | Sound | Author |
|---|---|---|
| Explosion | [M67 Fragmentation Grenade Explosion 3](https://freesound.org/s/67472/), [2](https://freesound.org/s/67470/), [EOD Explosion](https://freesound.org/s/855798/) (from public domain US military footage) | qubodup |
| Explosion | [Explosion And Schrapnel Fly-by](https://freesound.org/s/752630/) | modusmogulus |
| Explosion, far away | [Far Explosion](https://freesound.org/s/595240/) | EminYILDIRIM |
| Falling stones and earth | [Falling rock & dirt debris](https://freesound.org/s/675728/) | craigsmith |
| Pin and spoon | [Grenade with Pin Handling](https://freesound.org/s/876008/) | loganzsound |
| Grenade hits the ground | [Metal Drop in Garage](https://freesound.org/s/874472/), [small metal object fall](https://freesound.org/s/259553/) | loganzsound, nicktermer |
| Smoke | [Smoke Bomb](https://freesound.org/s/332602/), [Aerosol spray](https://freesound.org/s/516815/), [Descompresión](https://freesound.org/s/429911/) | vckhaze, C-V, juan9826 |

All other sounds are made in code (`sound.js`).

## Software

[three.js](https://threejs.org) (MIT), [TensorFlow.js](https://www.tensorflow.org/js) 4.22.0 (Apache-2.0; its WebAssembly part is saved here as `assets/tf_wasm.js` and `assets/tf_simd.wasm`), MoveNet Lightning (Google, Apache-2.0; tfjs version from `@vladmandic/human-models`, MIT), [BodyPix](https://github.com/tensorflow/tfjs-models/tree/master/body-pix) MobileNetV1 0.50 (Google, Apache-2.0; cut down to its person outline, saved here as `outline.json`).

The wall model (`assets/walls.bin`) was trained for this game on about 480 panoramas from [Poly Haven](https://polyhaven.com) (CC0). It starts from MobileNetV2 as published in [timm](https://github.com/huggingface/pytorch-image-models) (`mobilenetv2_100.ra_in1k`, Apache-2.0) and learned the distances from [Depth Anything V2 Small, metric indoor](https://huggingface.co/depth-anything/Depth-Anything-V2-Metric-Indoor-Small-hf) (Apache-2.0).

## Microsoft Rocketbox: MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
