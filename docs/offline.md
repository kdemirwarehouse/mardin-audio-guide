# Offline use (T18) — how it works and how to check it by hand

A visitor who opened a place and pressed play, or who saved it with **"Save for offline"**, can open that place and
hear its audio guide with no network, in airplane mode too. This page explains what the app does, what it does not do,
and the steps a human follows to check it. The reasons behind each choice are in `docs/DECISIONS.md` (ADR-022).

![A place page after "Save for offline"](offline/place-saved.png)

## 1. What works offline

| You did this while online | Offline you get |
|---|---|
| Opened a place page | The page (text, sources, directions link). |
| …and pressed **play** | The audio too, with seeking (the player asks for byte ranges; the worker answers them from the stored file). |
| Pressed **Save for offline** on a place | Page, audio, **all photos** of the place (ADR-026, ADR-027) and the files the page needs, even if you never opened it before. |
| Chose several places in **Offline route** on the home page | The same, for all chosen places, with progress for each. |
| Opened the home page | The home page and the list of places as of the last visit. |
| Scanned a QR code (`/p/{slug}`) while offline | The place in your language if it is saved or visited, else in the other language, else the offline page. |

Anything else shows the offline page (`/tr/offline`, `/en/offline`), which lists the places saved on the device.

**Does not work offline** (v1, on purpose or by limit of the platform):

- The **first visit ever** needs the network: a service worker controls pages only after it is installed.
- **Map tiles** come from another host; they are not stored, so offline the map shows no tiles. **Photos** are
  stored only for places you pressed "Save for offline" on (a place that was just opened shows no photos offline, a
  photo that failed to download does not fail the save). The text and audio are the guide.
- A place that was **opened but never played or saved** has its text but no audio offline.
- **Admin** (`/admin`, `/api/*`) is never stored and never works offline.
- **iPhone Safari** deletes the stored data of sites that were not added to the home screen after about 7 days without
  use. Save the places again before the trip (see §5).

## 2. How the app keeps things fresh and small

- Pages you visit: the network answers first (so you read today's text); the stored copy is used when there is no
  network, or when the network takes longer than 4 seconds. At most 40 visited pages and 20 played recordings are kept
  (the oldest go first). Saved places are never evicted.
- Saved places are compared with the server when a page opens online (at most every 6 hours) and when a new version of
  the app is installed. A **changed** place is downloaded again. A place that is **no longer published is deleted from
  the device** (unverified or withdrawn text must not stay on a phone, `AGENTS.md` §8). If the server answers with an
  empty list (for example the database is down), **nothing is deleted**.
- Remove a saved place with **Remove**. That also deletes its page and its audio from the device.
- With *Data Saver* on, audio is not downloaded when you press play; it only downloads when you press **Save for offline**.

## 3. Check in Chrome DevTools (desktop)

The worker only exists in a **production build** (`next dev` never registers it).

```bash
npm run build      # also compiles public/sw.js
npm run start      # http://localhost:3000
```

1. Open `http://localhost:3000/tr` in Chrome, then DevTools (F12) → **Application**.
2. **Service workers**: `sw.js` is *activated and running*. Reload once so the page is controlled by it.
3. Open a place (`/tr/places/<slug>`). **Cache storage** now has `mag-pages-v1` (the page) and `mag-static-v1` (app files).
   The caches are named `mag-<kind>-v1`; the number is the layout version, not the deploy.
4. Press play on a place with audio. After a moment `mag-audio-v1` holds the MP3 (the worker fetches the whole file once).
5. In **Service workers** tick **Offline**, reload the place: it opens, and the audio plays and seeks.
6. **Network** tab, play and seek while offline: the audio request shows **206** and *(ServiceWorker)* under *Size*;
   *Response headers* has `Content-Range: bytes <start>-<end>/<total>`. That is the byte-range answer built from the cache.
7. Open a place you never visited: you get the offline page at that address. Untick **Offline** and it works again.
8. `/admin` must never appear in Cache storage; nor may any `/api/...` URL.
9. **Storage** shows how much space the site uses. **Clear site data** resets everything for a fresh test.

To test **Save for offline**: on the home page open **Offline route** → choose places → **Save selected**. Cache storage
`mag-saved-v1` gets one page, its files, the audio and a record `/__offline/saved/<locale>/<slug>` per place. Tick
**Offline**, open a saved place you had never visited: it opens.

![Offline route while saving](offline/home-panel-saving-dark.png)
![Offline route after saving](offline/home-panel-saved.png)

To test **deploy freshness**: change a place in the admin (or publish a new recording), wait for the page cache
(up to an hour) or revalidate it, then on a device with the old copy clear the key `mag-offline-last-refresh` in
*Application → Local storage* and reload online. The saved place is downloaded again.

## 4. Check on a real Android phone (airplane mode)

Do this on the deployed site (HTTPS), not on `localhost`:

1. Chrome on Android: open the site, open a place, press **play** for a few seconds, and press **Save for offline** on a
   second place. Wait until it says *Saved for offline*.
2. Optional: *Add to home screen* (the install prompt).
3. Switch on **airplane mode** (and Wi-Fi off).
4. Open the app (or Chrome → the site): the home page opens.
5. Open the first place: text opens, the audio plays, drag the scrubber to the middle: it keeps playing.
6. Open the second place (never visited): it opens from the saved copy, audio plays.
7. Open a third place that is not saved: the **offline page** appears and lists the saved places.
8. Scan a QR code of a saved place with the camera app: it opens the place.
9. Switch airplane mode off, reopen the home page. Nothing should look broken. **Offline route** shows the space used.

Tick each step in the PR or tell the project owner which one failed, with the phone model and Chrome version.

## 5. iPhone notes (Safari)

- A real iPhone is the only reliable test: simulators and desktop Safari handle audio ranges differently.
- Do steps 1–8 of §4 with Safari. Pay attention to **seeking**: it needs the byte-range answer (§3 step 6); if the audio
  plays but jumps back to the start, report it.
- Safari removes stored data of a site not used for about 7 days unless it was *added to the home screen*. Save the
  places again before the trip and add the site to the home screen.
- The *Data Saver* detection (`navigator.connection`) does not exist in Safari; audio downloads on play.

![The offline page lists saved places](offline/offline-saved-list.png)

## 6. If something does not work

| Symptom | Likely cause |
|---|---|
| No service worker in DevTools | You are on `next dev`, or on plain `http://` that is not `localhost`. Use `npm run build && npm run start`. |
| Place does not open offline | You did not open it online first, or the page was served for another language (the cache is per URL, `/tr/...` and `/en/...` are different pages). |
| Audio does not play offline | It was never played or saved (§1), or *Data Saver* blocked the automatic download. Press **Save for offline** online. |
| Audio plays, seeking restarts it | The range answer is wrong. Check §3 step 6 and report the `Range` and `Content-Range` headers. |
| "Not enough space on this device" | The browser's quota. Remove saved places in **Offline route**. |
| An old text shows after an update | Wait for the refresh (§2), or reload once online. A saved place is replaced after its next refresh. |
| You want a clean slate | DevTools → Application → **Clear site data**, then *Service workers → Unregister*. |

## 6a. Where the code is

| What | Where |
|---|---|
| The service worker (wiring only) | `src/lib/offline/sw/worker.ts`, compiled to `public/sw.js` by `src/lib/offline/sw/build.ts` (git-ignored) |
| Rules as pure, tested functions | `src/lib/offline/` — `routing.ts` (what to do with a request, what may be stored), `range.ts` (byte ranges), `fallback.ts` (offline pages, QR language), `assets.ts` (files a page needs), `freshness.ts` (refresh plan, eviction) |
| Saving, removing, refreshing on the device | `src/lib/offline/store.ts` |
| Screens | `src/features/offline/` — `SaveOfflineButton` (place page), `SaveOfflinePanel` (home), `SavedPlacesList` (offline page) |
| List of what can be saved | `GET /api/offline/manifest` → `getOfflineManifest()` in `src/server/places/queries.ts` |
