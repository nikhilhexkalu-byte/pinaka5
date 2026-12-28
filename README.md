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
4. Room banane wala **Match shuru karo** dabaye. 6 second chhupne ke liye milte hain.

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
