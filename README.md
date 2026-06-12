# RideLoop

Personal cycling app: on-demand loop route generation with hard constraints (paved-only, low-traffic) plus in-ride navigation that explicitly handles self-intersecting routes. Completed rides sync to Strava. Built with React Native / Expo so it can be developed and shipped entirely through Claude Code + EAS cloud builds — no Mac required.

Full requirements live in [`docs/build-brief.md`](docs/build-brief.md).

## Build phases

- **Phase 0 — Plumbing (current):** Expo scaffold, map screen, EAS config, accounts/keys. Done when a cloud-built app installs on Nick's phone and shows a map.
- **Phase 1 — Route generation:** distance slider, paved/low-traffic constraints, openrouteservice round-trip routing, 2–3 loop options with quiet score.
- **Phase 2 — Recording + Strava sync:** GPS ride recording, finish screen, OAuth, upload queue.
- **Phase 3 — Navigation + self-intersection cues:** instruction bar, voice cues, intersection analyzer, off-route detection.

## Phase 0 checklist — things only Nick can do

- [ ] **openrouteservice API key** — sign up at https://openrouteservice.org/dev/, create a token (needed for Phase 1)
- [ ] **Strava API app** — https://www.strava.com/settings/api → note the Client ID and Client Secret (needed for Phase 2)
- [ ] **Expo account** — https://expo.dev/signup (free tier is fine)
- [ ] **Run the first build** from any computer or phone terminal:
  ```sh
  npm install -g eas-cli
  npx eas login
  npx eas build --profile development --platform ios
  ```
  EAS will walk you through linking your Apple Developer account and registering your iPhone for internal distribution the first time. When the build finishes, EAS gives you a QR code / link to install it on your phone.
- [ ] **Store secrets in EAS** (never in the repo):
  ```sh
  npx eas env:create --name EXPO_PUBLIC_ORS_API_KEY --value <key>
  npx eas env:create --name EXPO_PUBLIC_STRAVA_CLIENT_ID --value <id>
  npx eas env:create --name STRAVA_CLIENT_SECRET --value <secret>
  ```
  For local development, copy `.env.example` to `.env` and fill in values (`.env` is gitignored).

## Quick preview without a build

Install **Expo Go** from the App Store, then run `npx expo start` from a machine on the same network and scan the QR code. Good for fast iteration; the real EAS development build is still required to prove the pipeline.

## Stack

Expo (managed) · TypeScript · react-native-maps · expo-location · openrouteservice · Strava API v3 · EAS Build
