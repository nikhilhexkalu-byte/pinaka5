# Rang Strike AR

2 se 6 dost, har ek apne phone par. Camera, phone ke direction sensor aur thodi maths milkar pehchante hain ki crosshair mein kaun hai. Goli lagne par health samne wale ke phone par kam hoti hai.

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
4. **Blue** ya **Red team** chuno. Naya player apne aap chhoti team mein jaata hai, par badal sakta hai.
5. Room banane wala **Match shuru karo** dabaye. Pehle Blue vs Red ka intro aata hai, phir 6 second chhupne ke liye milte hain.
6. Upar dono teams ka score (kills) dikhta hai. Jis team ke saare player out ho jaayein woh haar jaati hai; time khatam hone par zyada kills wali team jeetti hai. Apni team ko goli nahi lagti.
7. Har player ko ek match mein **1 grenade** aur **1 smoke** milta hai. Dono wahan girte hain jahan crosshair hai. Smoke ke peeche khada player 12 second tak nishane par nahi aata.

**Full screen:** Android par pehle tap par apne aap ho jaata hai. iPhone par Safari mein Share > Add to Home Screen karo aur game us icon se kholo.

**Symbols:** neeche baayein gun (tap karo to agli gun), uske upar grenade aur smoke. Daayein scope, reload aur fire. Upar dono teams ka score; har gola ek player hai, khaali gola matlab out.

## Files

| File | Kaam |
|---|---|
| `server.js` | Game bhejta hai aur ek room ke phones ko jodta hai |
| `index.html`, `game.js` | Screens aur game ke niyam |
| `fusion.js` | Maths: kaun, kitni door, kis disha mein |
| `sense.js` | Phone kis taraf dekh raha hai |
| `net.js` | Rooms se connection |
| `guns.js`, `sound.js` | 3D guns aur awaaz |
| `model.json` | Body detection model (MoveNet Lightning, Google, Apache-2.0; tfjs roop `@vladmandic/human-models` se, MIT) |

Camera ki video phone se bahar nahi jaati. Server ko sirf naam, shirt ka color, disha, distance aur score milta hai, aur woh kuch save nahi karta.
