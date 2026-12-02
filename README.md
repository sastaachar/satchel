# Satchel

Trip packing, route, spend and souvenir tracker. Works offline and installs to the iPhone Home Screen or Mac Dock.

**Live:** https://sastaachar.github.io/satchel/

## What it does

- **Trips** — upcoming / on the road / been there, with a boarding-pass header per trip.
- **Route** — stops with dates, stay and notes; spend and photos are tagged to the stop by date.
- **Pack** — categories, quantities, consumable/perishable flag, a starter list sized to trip length, templates, copy from a past trip.
- **Spend** — any currency, one rate per currency, totals in home currency, budget meter, by category / stop / day, receipt photos.
- **Bought** — souvenirs and gifts with photo, who it's for, and an "in the bag" tick.
- **Photos** — stored on-device, resized to save space.
- **Tally** — for everything you took: back / used up / lost / left there / gave away. Gives a missing list, a restock list, and a shareable trip summary.
- **Backup** — export / import a JSON file (optionally with photos) to move data between devices.

## Data

Everything stays in the browser on the device (localStorage + IndexedDB for photos). Nothing is sent anywhere. Each device, and each installed Home Screen app, has its own copy — use Settings → Back up / Restore to move it.

## Run locally

```bash
python3 -m http.server 8642
```

Then open http://localhost:8642. No build step, no dependencies.
