# Workout

A day-by-day training tracker for hockey + skateboarding: shows today's workout, logs weights/reps/notes, and has a calendar of completed sessions.

- `index.html`: the whole app (no build step).
- `netlify/functions/sync.mjs`: optional sync between devices, stored in Netlify Blobs. Turn it on in the app's Calendar tab with a sync code.

Deploy: connect this repo to Netlify. `netlify.toml` already sets the publish folder and functions.
