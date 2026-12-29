# Rang Strike AR

2 se 6 dost, har ek apne phone par. Camera, phone ke direction sensor aur thodi maths milkar pehchante hain ki crosshair mein kaun hai. Goli lagne par health samne wale ke phone par kam hoti hai. Sabki health 2000 hai (`game.js` mein `HP`).

## Render par chalana

1. Is folder ki saari files GitHub ke ek repo mein daalo (`node_modules` nahi).
2. Render par **New > Web Service** chuno aur wahi repo jodo.
3. Yeh values rakho, phir **Create** dabao:
   - Language: `Node`
   - Region: `Singapore` (India ke sabse paas)
   - Build Command: `npm ci`
   - Start Command: `node server.js`
   - Instance Type: `Free`
4. Kuch der mein `https://...onrender.com` link milega. Yahi link doston ko bhejo.

Server **ek hi instance** par chalna chahiye, kyunki rooms usi ki memory mein rehte hain.

## Khelna

1. Link phone ke Chrome ya Safari mein kholo, **Room 2-6** chuno, naam aur aaj pehni t-shirt ka color daalo.
2. Ek player **Room banao** dabaye. Isi Wi-Fi ke doston ko room apne aap dikhega; baaki log 4 akshar ka code daalein.
3. Sab ek saath khade hokar door ki ek hi cheez par crosshair rakhein aur **Disha set karo** dabayein.
4. Har dost ko ek baar **Set karo**: uske naam ke aage button dabao, crosshair us par rakho, **Yahi hai** dabao. Uske kapdon ka rang sab phones ko mil jaata hai. Phir frame aur goli sirf set kiye hue players par lagti hai, raaste ke doosre logon par nahi. Room mein har player ko ek hi phone se set karna kaafi hai.
5. **Blue** ya **Red team** chuno. Naya player apne aap chhoti team mein jaata hai, par badal sakta hai.
6. Room banane wala **Match shuru karo** dabaye. Pehle Blue vs Red ka intro aata hai, phir 6 second chhupne ke liye milte hain.
7. Upar dono teams ka score (kills) dikhta hai. Jis team ke saare player out ho jaayein woh haar jaati hai; time khatam hone par zyada kills wali team jeetti hai. Apni team ko goli nahi lagti.
8. Shuru mein sirf **pistol, 1 grenade, 1 smoke aur 1 deewar** milti hai. Baaki sab map se uthana hai (neeche "Map se loot").
9. Grenade aur smoke wahan girte hain jahan crosshair hai. Grenade haath se chhootne ke 2.3 second baad phatta hai: 1.4 m tak 110 damage, uske aage kam hota jaata hai, 5.5 m ke baad kuch nahi. Grenade sirf usko lagta hai jo phenkne wale ke camera ko dikh raha ho: deewar ke peeche wala bach jaata hai. Smoke ke peeche ya andar khada player kareeb 10 second tak nishane par nahi aata.

**Map se loot:** cheezein sach mein zameen par padi dikhti hain aur aap chalo to wahin rehti hain. Crosshair kisi cheez par rakho, gola bharte hi woh bag mein aa jaati hai; jitna paas, utni jaldi. Us par tap karna bhi chalta hai. Upar baayein chhota map sab dikhata hai, us par tap karo to bada hota hai. Uthayi hui cheez ki jagah 24 second baad kuch aur aata hai.

| Cheez | Kaam |
|---|---|
| Goliyon ka dibba | Haath wali gun ke 2 magazine, baaki guns ka 1-1 |
| Medkit | 2 second mein +800 health (goli chalane se ruk jaata hai) |
| Guns | Rifle, M4 (3x scope), SMG, Shotgun, Sniper (4x scope) |
| Bag level 1, 2, 3 | Bina bag 1 badi gun, phir 2, 3 aur 5; goliyan aur medkit bhi zyada aate hain |
| Grenade, smoke, deewar | Ek aur |

Bag mein jagah na ho to zameen wali gun par tap karo: haath wali gun se badal jaati hai.

**Nakli deewarein:** concrete barrier, mitti ke baskets, crates aur laal drum map par khade hain. Goli inse ruk jaati hai. Crates toot te hain, laal drum phat ta hai. Boriyon wala button aapke saamne apni deewar lagata hai (1 minute, ya jab tak goliyon se toote nahi). Woh kareeb 1.2 m oonchi hai: khade hokar upar se goli chalao, baith kar chhupo.

**Soldier:** Practice mein sirf **ek** insaan soldier banta hai: jis par crosshair thodi der ruke, jisko goli lage, ya jis par tap karo. Vardi, helmet aur rifle uske shareer ke saath hilti hai. Woh aap par goli bhi chalata hai; deewar ke peeche raho ya chalte raho to kam lagti hai. Upar wala target button use chhod deta hai. Room mein sirf pehchane hue players soldier dikhte hain, baazu par team ke rang ki patti ke saath.

**Chhoti jagah:** Practice mein camera asli deewar aur saamaan ki doori ka andaza lagata hai. Jo loot ya nakli deewar asli deewar ke peeche padti, woh uske saamne aa jaati hai, aur bahut chhote kamre mein badi nakli deewarein hat jaati hain. Room mein map sab phones par ek jaisa rehna chahiye, isliye wahan aisa nahi hota: khuli jagah chuno.

**Deewar:** goli tabhi lagti hai jab shareer ka woh hissa camera mein sach mein dikh raha ho. Deewar, khambe ya gaadi ke peeche chhupa hissa safe hai, aur poora chhupte hi frame hat jaata hai. (Yeh asli deewar ki baat hai.) Grenade aur smoke deewar se takra kar uske saamne girte hain, aur deewar ke peeche ka dhamaka ya dhuaan dikhta nahi. Deewar ki doori ek chhota model camera ki photo aur phone ke direction sensor se naapta hai; woh andaza hai, isliye kabhi thoda aage-peeche ho sakta hai.

**Full screen:** Android par pehle tap par apne aap ho jaata hai. iPhone par Safari mein Share > Add to Home Screen karo aur game us icon se kholo.

**Symbols:** neeche baayein gun (tap karo to doosri gun; do se zyada hon to list khulti hai) aur bag ka level, uske upar grenade, smoke, deewar aur medkit. Beech mein health aur goliyan (gun mein / bag mein). Daayein scope, reload aur fire. Upar dono teams ka score; har gola ek player hai, khaali gola matlab out.

**Chalna:** phone ka camera zameen ko dekhta hai aur kadam ginta hai, isse pata chalta hai ki aap kitna chale. Asli iPhone ki recordings par 10 m chalne ke baad sadak par kareeb 35 se 50 cm aur mall mein 30 se 80 cm ka farq aaya. Seedhiyon, bilkul saadi, chamakdaar ya andheri zameen par farq kaafi zyada ho sakta hai. Room mein sab ek hi jagah khade hokar **Disha set karo** dabayein: wahi jagah map ka beech hai.

## Files

| File | Kaam |
|---|---|
| `server.js` | Game bhejta hai aur ek room ke phones ko jodta hai |
| `index.html`, `game.js` | Screens aur game ke niyam |
| `fusion.js` | Maths: kaun, kitni door, kis disha mein |
| `walk.js` | Player kitna chala: zameen ki tasveer aur kadam |
| `loot.js` | Map ke niyam: kya kahan pada hai, bag mein kitni jagah, goli kahan rukti hai |
| `gear.js` | Loot, nakli deewarein aur soldier ki vardi (WebGL) |
| `walls.js` | Farsh kahan khatam hota hai aur deewar kitni door hai (model: `assets/walls.bin`, isi game ke liye sikhaya gaya) |
| `mark.js` | Kapdon ke rang se pehchan, aur shareer ka kaunsa hissa dikh raha hai |
| `sense.js` | Phone kis taraf dekh raha hai |
| `net.js` | Rooms se connection |
| `guns.js` | Guns aur haath: asli models `assets/` se; load hone tak code se bane guns |
| `nades.js` | 3D duniya ka canvas, grenade aur smoke (WebGL): dhamaka, dhool, malba, dhuaan |
| `sound.js` | Awaaz: recordings `assets/` se, baaki code se |
| `assets/` | Models, textures, dhamake ke frames, recordings. Koi file badlo to `game.js` mein `ART` ka number badhao |
| `CREDITS.md` | Free models aur awaaz kisne banaye |
| `outline.json` | Insaan ka dikhne wala hissa pehchanne ka model (BodyPix MobileNet 0.50, Google, Apache-2.0) |
| `model.json` | Body detection model (MoveNet Lightning, Google, Apache-2.0; tfjs roop `@vladmandic/human-models` se, MIT) |

Camera ki video phone se bahar nahi jaati. Server ko sirf naam, kapdon ka rang (42 akshar, photo nahi), disha, map par jagah, distance aur score milta hai, aur woh kuch save nahi karta.
