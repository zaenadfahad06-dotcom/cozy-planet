# Nook data (GitHub Pages copy)

Nook on GitHub Pages (`/cozy-planet/nook/`, served from the `gh-pages` branch) reads everything
it shows from `nook/data.json`. To add, change or tick something for Dana, edit that file on
`gh-pages` and push. The site picks it up the next time she opens Nook or taps the refresh
button (GitHub Pages can take a minute or two to publish a push).

## The format

`data.json` is one JSON object. The full field list is in the comment headed
"NOOK: DATA FORMAT" at the top of the script in `nook/index.html`. In short:

- Lists, each an array of items with a stable, unique `id` (never change or reuse an id):
  `sections`, `tasks`, `goals`, `exams`, `events`, `projects`, `nights`, `notes`, `finals`.
- Text maps: `hijri` (`"YYYY-MM-DD": text`), `hijriMonth` and `monthNotes` (`"YYYY-MM": text`).
- Dates are `YYYY-MM-DD` in Asia/Kuwait, times `HH:MM` (24 hour), timestamps ISO
  (`2026-12-31T10:00:00.000Z`).
- A task's `week` is the Sunday that starts its week (weeks run Sunday to Saturday).
  When `date` is set, `week` must be the Sunday of that date.

## Common edits

- **Add a task:** append to `tasks` an object with every field:
  `{ "id", "title", "sectionId", "week", "date", "start", "end", "done": false, "doneAt": null, "createdAt" }`.
  `sectionId` is a section id (`cvt181`, `cvt105`, `cnet276`, `aret124`, `astro-acm`, `astro-own`, `side`, or one she added) or `null`.
- **Final exam material:** each course page has a "الفاينل" tab listing its `finals` items in
  `createdAt` order: `{ "id", "title", "detail", "sectionId", "done", "doneAt", "createdAt" }`.
  `detail` is one short line or `""`. Tick one the same way as a task.
- **Tick a task, goal or night:** set `"done": true` and `"doneAt"` to the time.
- **Untick:** `"done": false`, `"doneAt": null`.
- **Delete:** remove the item from its list.
- **Imaging hours:** add a done night with `hours`, or raise the project's `extraHours` (not both for the same hours).

Keep the file valid JSON (check with `python3 -m json.tool nook/data.json`).
Field order and spacing do not matter.

## Changes made on her device

Dana can still add and tick things in Nook itself. Those changes stay on that device only
(localStorage key `nook-mine`), item by item, together with the file's version of that item at
the time. Each time Nook loads:

- an item she changed keeps her change while the file's version of that item stays the same;
- once the file changes that same item, the file's version wins and her change to it is dropped;
- once the file says the same as her change, her copy is dropped as no longer needed.

So her own ticks are not wiped by unrelated edits here. To keep both sides in step, put her
ticks into the file when she tells you about them. Her device changes never reach this file.

## Offline

`nook/sw.js` keeps the page, its pictures and the stickers for offline use. The page itself is always fetched fresh when online. Raise `V` in `sw.js`
(e.g. `nook-2`) when a picture or sticker changes, so phones drop the old copies. `data.json` itself is
not kept by the service worker: the page saves the newest copy it read (localStorage key
`nook-file`) and shows that when there is no internet.

## Changing the page itself

When you change `nook/index.html`, also change `BUILD` near the end of its storage code and
`"build"` in `nook/version.json` to the same new value. Open Nook pages see that version.json
is newer and reload once, so the change reaches her home-screen app without her doing anything.
