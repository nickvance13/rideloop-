# RideLoop — Build Brief for Claude Code

**Owner:** Nick | **Type:** Personal-use mobile app (iOS + Android) | **Version:** v1.0 Brief
**How to use this document:** Paste or attach this entire file into a Claude Code session as the project brief. Build in the phases listed. Do not skip Phase 0.

-----

## 1. Problem Statement

Nick rides a road bike and uses Strava to record rides and follow routes. Two failures drive this project:

1. **Route creation lacks control.** Strava’s route builder makes it hard to force routes onto paved, low-traffic back roads, and there’s no fast way to say “give me a ~12-mile loop from right here.”
1. **In-ride guidance fails at self-intersecting routes.** On a recent ride, the route went straight through an intersection, made a large loop, returned to the same intersection, and then turned. The app gave no cue. Nick turned early, had to stop, pull over, and zoom around the map to figure out the sequence. There were no directional arrows, no “continue straight — you’ll return here later” messaging.

The app being built solves both: **on-demand loop generation with hard constraints** + **navigation cues that explicitly handle overlapping/self-intersecting route segments.**

## 2. Goals

1. From a pinned start point (default: current GPS location), generate 2–3 loop route options at a user-selected target distance, within ±0.5 miles of target.
1. Routes respect toggleable constraints: paved-only (default ON), low-traffic preference (default ON), terrain type for future mountain-bike use.
1. During a ride, the rider never has to stop to interpret the route. Every decision point gets a clear cue, including self-intersection points.
1. Completed rides sync to Nick’s Strava account automatically.
1. Buildable and maintainable by Nick via Claude Code from his phone (Expo cloud builds, no Mac required).

## 3. Non-Goals (v1)

- **No social features.** No feed, kudos, clubs, segments, or leaderboards. Strava already owns this; rides sync there.
- **No public release / monetization.** Personal app. Don’t build auth systems, onboarding flows, or multi-user infrastructure.
- **No offline maps in v1.** Nick rides with cell coverage; offline is a P2.
- **No workout/fitness module in v1.** A Zing-style strength module is a possible Phase 4 — architect navigation/state so a second module can be added, but build nothing for it now.
- **No custom routing engine.** Use a hosted routing API. Never compute routes from raw OpenStreetMap data ourselves.

## 4. Tech Stack (decided — do not relitigate)

|Layer              |Choice                                                                                |Why                                                                                                                                                                                                                             |
|-------------------|--------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
|Framework          |**React Native via Expo** (managed workflow)                                          |EAS cloud builds = no Mac needed; one codebase for iOS + Android                                                                                                                                                                |
|Builds/distribution|**EAS Build + EAS Submit**                                                            |Nick already has Apple + Google developer accounts                                                                                                                                                                              |
|Maps               |**react-native-maps** (Google/Apple base maps) or **Mapbox** if styling control needed|Mapbox preferred if cue overlays need custom rendering                                                                                                                                                                          |
|Route generation   |**openrouteservice (ORS) Directions API**                                             |Free tier; supports `round_trip` (target length + seed for variations), `cycling-road` profile, `avoid_features: ["unpavedroads"]`, alternative routes (up to 3), and round-trip routes up to 100 km — covers all v1 constraints|
|Low-traffic logic  |ORS road-class data + post-filter (see §6.2)                                          |ORS doesn’t have a literal “low traffic” flag; we approximate                                                                                                                                                                   |
|GPS / location     |expo-location (background mode)                                                       |Needed for live guidance                                                                                                                                                                                                        |
|Voice cues         |expo-speech (TTS)                                                                     |Spoken turn instructions                                                                                                                                                                                                        |
|Ride recording     |Local GPX/track recording in app state + SQLite (expo-sqlite)                         |Persist rides on-device                                                                                                                                                                                                         |
|Strava sync        |**Strava API v3** — OAuth2, `POST /uploads` (GPX/FIT)                                 |Pushes completed rides to Nick’s Strava profile                                                                                                                                                                                 |
|State              |Zustand or React Context (keep it simple)                                             |Personal app — no Redux ceremony                                                                                                                                                                                                |

**Phase 0 setup checklist (do this with Nick before writing app code):**

- [ ] Create openrouteservice account → API key
- [ ] Create Strava API application (strava.com/settings/api) → client ID + secret
- [ ] Expo account + EAS CLI configured; link Apple Developer + Google Play accounts
- [ ] GitHub repo created; Claude Code session connected to it
- [ ] Store all keys in environment config (eas.json secrets) — never hardcode

## 5. User Stories (priority order)

1. As a road cyclist, I want to drag a distance slider (5–50 mi, default 12) and tap “Generate” so that I get 2–3 loop options from my location within ±0.5 mi of my target.
1. As a road cyclist, I want a paved-roads-only toggle (default ON) so that I’m never routed onto gravel.
1. As a road cyclist, I want routes biased toward low-traffic back roads so that I ride safely.
1. As a rider mid-ride, I want a persistent on-screen instruction bar + voice cues so that I never have to stop and study the map.
1. As a rider approaching a self-intersection, I want an explicit cue (“Continue STRAIGHT through this intersection — you’ll return here at mile 9.2 and turn LEFT”) so that I don’t take the turn early.
1. As a rider who misses a turn, I want the app to detect I’m off-route within ~10 seconds and either guide me back or reroute, so that one mistake doesn’t end the ride.
1. As a Strava user, I want my completed ride to upload to Strava automatically when I tap “Finish,” so that my history and social presence stay in one place.
1. As a future mountain-bike owner, I want a terrain selector (Road / Gravel OK / Any) so the same app works when my equipment changes.
1. As the rider, I want to pin a different start point on the map (not just current location) so I can plan rides from home while at work.
1. As the rider, I want saved routes I can re-ride later with one tap.

## 6. Requirements

### 6.1 P0 — Route Generation

- Distance slider: 5–50 miles, 1-mile steps, large touch target (used with bike gloves eventually — everything in this app gets big touch targets).
- “Generate Routes” calls ORS `cycling-road` profile with `round_trip` options: `length` = target distance in meters, randomized `seed` per option to produce 2–3 distinct loops, `points` ≥ 4 for loop shape.
- **Acceptance:** Given target 12 mi, when routes return, then every displayed option is 11.5–12.5 mi. Options outside the buffer are regenerated with a new seed (max 5 retries) or discarded; if fewer than 2 valid options after retries, show closest matches labeled with actual distance.
- Paved toggle ON → request includes `avoid_features: ["unpavedroads"]`.
- Terrain selector: Road (cycling-road + avoid unpaved), Gravel OK (cycling-regular), Any (cycling-mountain). v1 ships with Road as default.
- Each option card shows: distance, estimated elevation gain, estimated time, mini map preview, and a road-mix indicator (see 6.2).
- Tap an option → full-screen map preview with the entire route, direction arrows along the path, and start/finish marker.

### 6.2 P0 — Low-Traffic Bias

ORS has no direct traffic-volume parameter. Approximate it:

- Request `extra_info: ["waycategory", "waytype", "roadaccessrestrictions"]` and score each candidate route by % of distance on residential/tertiary/unclassified roads vs. primary/secondary.
- Rank the 2–3 displayed options by this “quiet score” and show it as a simple badge (e.g., “92% back roads”).
- **Acceptance:** Given two candidate routes of equal distance, when displayed, then they are ordered by quiet score descending, and the score is visible on each card.
- P1 upgrade path: integrate a heatmap/popularity layer or a custom GraphHopper profile if ORS scoring proves too coarse. Do not build this in v1 — flag it if scores look wrong in testing.

### 6.3 P0 — Navigation & The Self-Intersection Cue System (the reason this app exists)

**Pre-ride analysis (runs when a route is selected):**

- Walk the route polyline and detect every point where the path passes within ~25 m of itself at different cumulative distances → these are **self-intersection nodes**.
- For each node, record: first-pass mile marker, first-pass action (e.g., straight), return-pass mile marker, return-pass action (e.g., left turn).

**In-ride behavior:**

- Persistent top instruction bar: next maneuver, distance to it, street name. Auto-advancing — never requires touch.
- Voice cue at 400 m, 100 m, and at the maneuver.
- **Self-intersection cue (P0, non-negotiable):** Approaching a first pass: visual + voice — “Continue straight through [road]. You will return to this intersection at mile [X] and turn [direction].” Approaching the return pass: “This is the intersection from earlier — turn [direction] onto [road] now.”
- Map renders the route with **direction-of-travel arrows** along the line; already-ridden segments dim to gray so overlapping segments are visually distinguishable.
- **Acceptance (recreates Nick’s failure ride):** Given a route that goes straight through intersection A, loops, and returns to A for a left turn — when the rider first approaches A, then the app announces “continue straight” AND states the future return + turn. When the rider returns to A, the app announces the left turn. If the rider turns left on the first pass, off-route detection fires within 10 seconds.
- Off-route: detect >50 m deviation for >10 s → voice alert → offer “Guide me back” (route to nearest point on original loop) with one large button. Auto re-lock onto the route when rejoined.

### 6.4 P0 — Ride Recording & Strava Sync

- Record GPS track (1-second intervals while moving), distance, moving time, average/max speed, elevation.
- Finish screen: summary stats + “Upload to Strava” (auto-upload if enabled in settings).
- Strava OAuth2 flow once at setup; refresh tokens handled silently; upload via `POST /uploads` as GPX with activity type Ride.
- **Acceptance:** Given a finished ride and connected Strava account, when Finish is tapped, then the activity appears in Strava within 2 minutes with correct distance/time/route shape.
- Failed uploads queue locally and retry — never lose a ride.

### 6.5 P1 — Nice-to-Have (fast follows, not v1 blockers)

- Pin-drop custom start point (story 9) — high value, build immediately after P0 ships.
- Saved routes library with one-tap re-ride.
- Per-route weather snapshot at generation time.
- Live stats overlay during ride (current speed, distance done/remaining).
- Avoid-area polygon (“never route me through downtown”) — ORS supports `avoid_polygons` natively.
- Auto-pause when stopped.

### 6.6 P2 — Future (architect for, don’t build)

- Offline map tiles + offline routing fallback.
- Zing-style strength workout module (muscle-group à la carte, smart recovery logic, exercise demo videos via ExerciseDB API or self-filmed library). Reserve a tab/nav slot.
- Heatmap-based “roads other cyclists actually use” overlay.
- Strava segment awareness on generated routes.

## 7. Strava Feature Teardown — What to Copy, Skip, and Beat

Researched June 2026. Strava free tier covers activity recording/GPS, social feed, kudos/comments, clubs, basic stats, and limited segment leaderboard views; the ~$79.99/yr subscription gates route planning/export, full segment leaderboards, training analytics (Fitness & Freshness), AI “Athlete Intelligence” workout summaries, performance/race predictions, live segments, Beacon live-location safety sharing on devices, weather on activities, and offline maps.

|Strava capability                |Decision for this app|Why                                                                                                 |
|---------------------------------|---------------------|----------------------------------------------------------------------------------------------------|
|GPS ride recording               |**Copy (P0)**        |Core function; ours feeds Strava anyway                                                             |
|Route builder                    |**Beat (P0)**        |Our slider + constraints + loop generation is the whole point                                       |
|Turn-by-turn cues                |**Beat (P0)**        |Their gap at self-intersections is the founding bug                                                 |
|Segments/leaderboards            |**Skip**             |Social moat we can’t and shouldn’t replicate; we sync rides to Strava and use theirs                |
|Feed/kudos/clubs                 |**Skip**             |Same                                                                                                |
|Beacon (live location share)     |**P2 consider**      |Genuine safety value for solo back-road rides; expo-location + a shared link could do a lite version|
|Weather on activity              |**P1**               |Cheap to add at route-generation time                                                               |
|Training analytics / AI summaries|**Skip**             |Strava + Zing already cover this for Nick                                                           |
|Offline maps                     |**P2**               |Premium-gated in Strava; nice but not v1                                                            |

**Strategic posture:** this app is a *route-generation and guidance layer that feeds Strava*, not a Strava replacement. Everything social and analytical stays in Strava via the upload sync.

## 8. UI Principles

- One-handed, glanceable, glove-friendly: minimum 56px touch targets on anything used mid-ride.
- Generation screen = one slider, two toggles, one button. No settings archaeology.
- In-ride screen = map + instruction bar + one emergency “Guide me back” button. Nothing else.
- High-contrast colors for sunlight readability; route line in saturated orange, ridden segments gray, direction arrows always visible at riding zoom level.

## 9. Build Phases (Claude Code: confirm completion of each phase with Nick before starting the next)

- **Phase 0 — Plumbing:** Accounts/keys checklist (§4), Expo project scaffold, repo, first EAS build installed on Nick’s phone (even if it’s a blank map screen). *Proves the pipeline end-to-end before features.*
- **Phase 1 — Route generation:** Slider, toggles, ORS integration, 2–3 options with quiet score, full-route preview with direction arrows. Testable without riding.
- **Phase 2 — Recording + Strava sync:** GPS recording, finish screen, OAuth, upload queue. Nick validates on a real ride while still using Strava for guidance.
- **Phase 3 — Navigation + self-intersection cues:** The hard 20%. Instruction bar, voice, intersection analyzer, off-route detection. Nick field-tests on the exact route that caused the original failure.
- **Phase 4 (optional, separate brief):** Workout module.

## 10. Open Questions (resolve during build, none blocking)

- ORS free tier limits (~2,000 directions requests/day) — fine for personal use; confirm during Phase 1. (Engineering)
- Mapbox vs react-native-maps — decide in Phase 1 based on how arrow overlays render. (Engineering)
- iOS background-location permission flow wording — Apple is strict; Claude Code should follow Expo’s documented pattern. (Engineering)
- Does Nick want auto-upload to Strava default ON or confirm-each-time? (Nick — answer in Phase 2)
- Voice cues through phone speaker vs. Bluetooth earbuds — affects TTS volume/ducking settings. (Nick — answer in Phase 3)

## 11. Definition of Done (v1)

Nick generates a 12-mile paved loop from his driveway in under 30 seconds, picks one of three options, rides it with voice + visual guidance, sails through the self-intersecting intersection twice without confusion or stopping, and the ride appears on his Strava profile before he’s back inside.