<div align="center">

<img src="docs/banner.webp" alt="you're my bias: four holo card backs behind a gold rare photocard in a stickered toploader" width="100%">

<br><br>

**turn yourself into five k-pop style photocards. seal them in a mailer. send a friend the link.**<br>
the last one is always gold.

<sub>next.js &nbsp;✦&nbsp; react &nbsp;✦&nbsp; three.js &nbsp;✦&nbsp; hand-written shaders</sub>

<br>

<img src="docs/opening.webp" alt="pulling the strap, flipping through five cards, the gold rare one, then the postcard" width="300">

</div>

<br>

## ✦ making a gift

<img src="docs/make.webp" alt="four screens: photos, foil, stickers, postcard" width="100%">

| | |
|:--|:--|
| **a pack of me** | five photos of you, for a friend. number five is the gold rare. |
| **a card of them** | one photocard of your friend, with their name on it. |
| **the shine** | glossy, rainbow holo, glitter or hearts holo |
| **the back** | silver star, constellation, moon or shooting stars, carved into liquid foil |
| **the toploader** | holographic stickers, puffy hearts, bows, gems and letter beads. drag, pinch, spin, peel. |
| **the postcard** | a note, a finger-drawn signature, and your pick of paper, ink, stamp, picture and caption |

## ✦ opening one

<img src="docs/open.webp" alt="four screens: the sealed mailer, a face-down card, the rare one, the postcard" width="100%">

pull the pink strap. tap to flip. flick for the next. tilt your phone and the foil moves with it.
after the gold one, a postcard slides out. then save it all as story-sized images, or make one back.

## ✦ run it

```bash
npm install
npm run build && npm start
```

open `localhost:3000`. there are no keys to set up: gifts are saved to a local `.data` folder.

<details>
<summary><b>put it online</b></summary>
<br>

1. import the repo in vercel.
2. storage → create a **blob** store with **private** access and connect it. vercel adds the keys itself.
3. add `RATE_SALT` (any long random string) and `NEXT_PUBLIC_SITE_URL` (your address). `REPORT_WEBHOOK_URL` is optional, see [`.env.example`](.env.example).
4. deploy. without a blob store the site refuses to save gifts instead of losing them.

</details>

<details>
<summary><b>how privacy works</b></summary>
<br>

- photos are cropped in the browser and re-encoded on the server, so location and camera data never survive.
- the link holds only a random 128-bit id. link previews show the sealed mailer, never a face.
- gifts stop opening after 30 days, and the maker gets a private delete link.
- anyone with the link can report a gift, which hides it straight away.
- gift pages ask search engines to stay out. there is no public gallery.
- 12 gifts a day and 4 per 10 minutes per visitor. ip addresses are scrambled daily, never stored.

</details>

<details>
<summary><b>where things live</b></summary>
<br>

| | |
|:--|:--|
| `components/maker.tsx` | the five steps of making a gift |
| `components/opener.tsx` | everything the friend sees |
| `lib/engine/` | the 3d: foil shaders, cards, mailer, stickers, postcard |
| `lib/card.ts` | what a gift is made of, and its limits |
| `lib/server/` | saving, deleting, reporting |

</details>

<details>
<summary><b>tests</b></summary>
<br>

```bash
npx playwright install chromium webkit
tests/serve.sh   # build, then run on port 3111
tests/all.sh     # make a pack on one phone, open it on another, and everything around it
```

`node scripts/readme.mjs` redraws the pictures on this page.

</details>

<br>

<div align="center">

works with a keyboard, a screen reader, reduced motion, and inside in-app browsers.<br>
all artwork is original. the face in the pictures is a drawing, not a person.

<br>

made by **@thany.exe** ♡

</div>
