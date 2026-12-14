# Gym tracker programme and app handoff

This is the brief for a separate, beginner-friendly workout tracker inspired by [ClimberSys](../ClimberSys/README.md). It should help one person open her phone at the gym, see the next workout, know what to lift and how to do it, and log a set quickly. The first programme is 12 weeks of full-body strength training with room for her existing home workouts and the occasional missed gym day.

## Who it is for

She is in her mid-twenties and currently goes to the gym about three times per week. She also follows YouTube HIIT workouts at home about twice per week, has a range of dumbbells at home, and sometimes misses sessions. She is familiar with exercising but has little experience following a progressive lifting programme. One example of her current approach is doing curls, Arnold presses and rows back to back for an upper-body burn. She likes the format enough to keep it available as an optional circuit.

Her stated goal is weight loss. The gym programme focuses on getting stronger and building or retaining muscle. Visible definition alone gives little information about muscle mass or whether weight loss is appropriate. The examples below assume access to common gym machines and dumbbells. Confirm the actual equipment, exercises she enjoys, and any movements she needs to adapt before treating the exercise list as final. Starting weights are chosen individually during the first sessions.

## Training goals

- **Strength and muscle.** Use repeatable resistance exercises, a comfortable range of motion and gradually more reps or load. Heavier sets favour strength, while moderate-rep sets can build both strength and muscle. Give the priority lift its own rested sets early in the session. For example, if rowing strength is the priority, row before curls. [2026 ACSM resistance training review](https://pubmed.ncbi.nlm.nih.gov/41843416/)
- **Endurance.** Her home HIIT can train cardiovascular fitness. A short gym circuit can train local muscular endurance and retain a format she enjoys. Keep home sessions flexible. If hard intervals regularly affect her gym work, move one or make it easier.
- **Fat loss.** If she wants to pursue it and weight loss is appropriate, it can run alongside lifting. A sustained energy deficit drives fat loss. Added muscle has a modest resting energy cost, estimated at about 13 calories per kilogram per day. Lifting can help retain lean mass during dietary weight loss. The programme uses the same gym progression if fat loss becomes a priority. [Resting muscle energy expenditure](https://pubmed.ncbi.nlm.nih.gov/20962155/) · [Resistance exercise during dietary weight loss](https://doi.org/10.1136/bmjsem-2024-002363) · [ACSM physical activity and weight consensus](https://pubmed.ncbi.nlm.nih.gov/39277776/)

## Weekly schedule and split

Use three full-body sessions with different emphases. Monday, Wednesday and Friday are example gym days. Leave a day between gym sessions where practical. Home HIIT can happen on up to two other days as she prefers. The gym workouts run in order **1 → 2 → 3 → repeat**. If she misses Friday, workout 3 is still next. A two-visit week still gives her upper- and lower-body practice.

Full-body and muscle-group splits produce similar strength and muscle growth when weekly volume is matched. Full-body suits her current schedule because it distributes the work across visits and lets her practise key movements more often. If she strongly prefers focused days, **upper body / lower body / full body** is a viable alternate split to discuss with her. [Split versus full-body meta-analysis](https://pubmed.ncbi.nlm.nih.gov/38595233/)

### Exercise menu

Each slot uses the best exercise for its muscle group, whatever the equipment. Free weights are chosen where they're as good as the alternative. Cables and machines are used where they're clearly better: cables keep tension through the whole movement, and leg curls and extensions train hamstrings and quads in ways free weights can't match. Every workout is 3 sets of each exercise (about 55–65 minutes), and the first lift gets priority.

| Workout | Emphasis | Exercises in order (last one optional) |
| --- | --- | --- |
| 1 · Squat day | Quads, chest, back, side delts | Barbell back squat, dumbbell bench press, chest-supported dumbbell row, seated leg curl, cable lateral raise, overhead cable triceps extension |
| 2 · Shoulder press day | Shoulders, lats, hamstrings, legs | Dumbbell Arnold press, lat pulldown, barbell Romanian deadlift, Bulgarian split squat, incline dumbbell press, incline dumbbell curl |
| 3 · Hip thrust day | Glutes, upper back, chest, quads | Barbell hip thrust, seated cable row, barbell bench press, leg extension, reverse cable fly, Bayesian cable curl |

Rep ranges: 8–12 on compound lifts and 10–15 on isolation exercises. From block 2, the first lift of each workout uses 6–8. Each muscle group gets roughly 9 or more hard sets a week.

**Swaps:** every slot has 2–4 fallbacks that train the same muscles with different equipment. For example, barbell squat → hack squat, leg press, goblet squat or Smith squat; seated leg curl → lying leg curl, stability-ball curl or dumbbell RDL. Each substitute keeps its own load history. The full lists are in `SWAPS` in `logic.js`.

**No set days:** the workouts run in order 1 → 2 → 3 → repeat, and the order only moves on when one is finished. A missed day just means that workout is waiting next time. "Do a different workout" lets her pick any of the three; the order then carries on from the one after it. The optional curls → Arnold press → rows finisher circuit is available after any workout.

## The first 12 weeks

Each four-week block is a planning window. At the end of a block, check whether she feels comfortable with the movements, is recovering between sessions, and wants to change anything. Let her repeat or extend a block when attendance has been patchy or she wants more practice. Keep familiar lifts available across blocks so the history stays useful.

| Weeks | Focus | Working sets and changes |
| --- | --- | --- |
| 1–4 | Learn the lifts | Three working sets per exercise (8–12, or 10–15 on isolation exercises). Use the first couple of weeks to learn setups and find weights. Finish each set feeling she could do roughly two or three more good reps. Keep the exercise menu stable during this block, with swaps available for equipment or comfort. |
| 5–8 | Build strength | Once the movement feels familiar, use 6–8 reps on one priority lift per workout and 8–12 on the others. Keep three sets as the baseline and consider a fourth on selected lifts if she recovers well. She can choose one exercise to swap if interest is dropping. |
| 9–12 | Refresh the routine | Keep two or three benchmark lifts and rotate one or two other exercises with her input. For example, she could use a seated dumbbell shoulder press in place of the Arnold press. Keep the heavier range on priority lifts where it suits her. If she misses circuits, offer a short, optional two-exercise circuit after the main lifting. |

After week 12, review her preferred exercises, attendance, strength progress and whether her priorities have changed. Use that review to decide which lifts and session emphases continue into the next block.

### Progression within a block

1. Pick a weight she can lift for the lower end of the prescribed range with control and roughly two or three good reps to spare. Keep the reps and load easy to enter for each set.
2. Keep the same weight and build reps across sessions. For three sets of 8–12, a result of **10, 9 and 9** means she can use the same weight next time and try for an extra rep.
3. When all prescribed sets reach the top of the range with good form and some reps left, suggest the smallest available increase. After increasing, expect reps to fall back toward the bottom of the range. She can keep the current weight if the next increment is too large.
4. If she falls below the lower end or has to change her form to finish, she can reduce the load or repeat a manageable weight. Use the prescribed range for the exercise in the current block, including 6–8 on heavier lifts.

## App requirements

### Start and log a workout

- Put **Start next workout** on the home screen. Show the workout name or emphasis, the current block, and recent gym visits. An in-progress session should offer **Resume workout**.
- Show one exercise at a time with its name, set and rep target, previous weight and reps, and a short setup and technique cue. Make a brief exercise demo easy to open for someone learning the movement.
- Give weight and reps clear labels, prefill from the last result for the same exercise where available, and provide a large **Log set** button. Allow correction or undo. After logging, show a rest timer with a visible way to skip it.
- Offer **Swap exercise** when a station is occupied or a movement is unsuitable. Present a short list of equivalent options and retrieve the chosen exercise's history.
- Allow a session to finish with optional exercises skipped. Finishing a gym session advances the rotation. Skipping a day or recording home HIIT leaves the next gym workout in place.

### Track progress and manage the plan

- On the progress screen, show completed gym visits and exercise history with dates, weights and reps. Preserve history across blocks and let her compare the same lift over time.
- Show a plain-language suggestion beside the last result, such as **Try one more rep** or **Ready to try the next weight**. Confirm how the set felt before treating a rep target as a reason to increase the load. Let her choose the actual weight.
- Describe the full plan in a secondary view, including the next three workouts, what each block changes, and how to continue or extend a block.
- Treat home HIIT as an optional completion entry so she can keep following her own videos.

### Presentation and implementation

- Design for a phone at the gym. Use large tap targets, legible weights and reps, strong contrast, and clear progress feedback. Use plain phrases such as “two good reps left” in the workout flow.
- Carry over ClimberSys's useful ideas of fast logging, a rest timer, exercise history and offline access. Use separate app data for this programme. Treat the original repository app as a reference for behaviour. Its UI is bundled in [index.html](../ClimberSys/index.html) and its offline caching is in [sw.js](../ClimberSys/sw.js).
- This folder name is a working label. The app name, visual identity, exercise demo assets, equipment-specific substitutions and final implementation details are open.

## Checks for the first usable version

- A first-time user can start workout 1 and log a set without learning training jargon.
- Returning after a missed day shows the same next workout. Finishing it advances the rotation.
- Logging a substitute keeps the original exercise's progress intact and looks up the substitute's own history.
- A result of 10, 9 and 9 at an 8–12 target suggests keeping the weight. Three sets of 12 can prompt a weight increase after she confirms the effort was appropriate.
- Home workout logging is optional and independent of the gym rotation. A block review keeps her on the current plan until she chooses to advance.
- Set history and an in-progress workout survive a reload. Once the app is installed and cached, the gym workflow works offline.

## The app: Pickle's Plan

The app is built in this folder. There's no build step, and what's here is what ships.

| File | What it is |
| --- | --- |
| `index.html` | Page shell and all styles |
| `logic.js` | Programme, exercises, form videos, progression rules and data checks (no UI) |
| `app.js` | Screens, rest timer, back-button handling, backup and restore |
| `sw.js` | Offline cache. **Bump `VERSION` on every deploy.** |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png`, `icon.svg`, `pickle-fluent.png` | Install details and icons. `icon.svg` is the source; `rsvg-convert -w 512 icon.svg -o icon-512.png` re-renders it. The pickle is Microsoft's Fluent Emoji "Cucumber" (3D), MIT licence, from github.com/microsoft/fluentui-emoji |
| `tests/logic.test.js` | Logic tests: `node --test tests/logic.test.js` |
| `tests/ui.mjs` | Whole-app test in headless Firefox: `node tests/ui.mjs` (needs `firefox` installed; `SHOTS=/some/dir` also saves screenshots) |

**Run locally:** `python3 -m http.server 8765`, then open http://localhost:8765.

**Deploy:** push to GitHub Pages, Cloudflare Pages or Netlify, the same way as ClimberSys. On Android, Chrome offers "Install app". On iPhone, use Safari → Share → Add to Home Screen. After the first load, the app works with no signal.

**Shipping updates:** edit, bump `VERSION` in `sw.js` (e.g. `pp-v4` → `pp-v5`), then push. The phone picks up the new version the next time the app is opened. Each version is cached as a whole, so the page and its scripts always match.

### Behaviour worth knowing

- Every tap that changes something is saved immediately, so closing the app, a reload or the back button never loses a workout. Reopening during a workout goes straight back into it. A workout left unfinished for more than 8 hours shows on the home screen with Resume, Finish & save, or Discard.
- The phone's back button moves back through the app (sheet → screen → home) and doesn't leave it.
- The suggested weight only rises when all three sets reached the top of the range and the effort check wasn't "Hard". Dumbbells step up 1 kg below 10 kg and 2 kg from 10 kg; bars, cables and machines 2.5 kg. For assisted pull-up, less assistance means stronger. She always chooses the weight herself.
- **Supersets:** each workout is the main lift on its own, then two supersets, then the optional extra (`groups` in `WORKOUTS`). In a superset she alternates a set of A and a set of B, with 30 s rest in between and 90 s after the pair. The app shows both exercises on one screen and highlights whichever is up next. "Gym busy? Do them one at a time" switches that pair back to straight sets with normal rest, and that choice is saved with the workout in progress.
- Rest timer: 2.5 min after the first (main) lift, 2 min after other compound lifts, 75 s after isolation exercises and finisher rounds. In a superset it's 30 s between the two exercises and 90 s after the pair. Quick 30 s / 60 s / 90 s / 2 min timers sit at the bottom of every workout step.
- **Log a workout I did without the app** (home and History): records a gym workout with no sets. If it was the next one, the order moves on. The same sheet logs home workouts, with a choice of today or up to 3 days ago and an optional length.
- **Tabs:** Today, Progress (lifts and charts), History (6-week calendar and every session) and Plan. On the Plan tab, tap a coming-up workout to make it next.
- **kg / lb:** Plan → Units sets kg or lb for each kind of kit (barbells, dumbbells, cables, machines, added weight). The kg / lb switch on an exercise changes just that one. Each set is saved in the unit it was lifted in (`u: 'lb'` on the set; no `u` means kg), so a 25 lb dumbbell stays exactly 25. History, charts and suggestions show in the exercise's current unit, and new bests compare everything in kg.
- **New bests** on the finish screen: heaviest yet, or more reps at your top weight than ever before (least assistance for assisted pull-ups). The finish screen and History also show how long the workout took.
- **Setup notes** ("seat 4, pin 6") are kept per exercise and show every time it comes up. **Workout notes** can be added on the finish screen or in History.
- The app reloads itself when a new version arrives, as long as you're not mid-workout or have a sheet open, so an update shows on the first open.
- A swap applies for that day by default. Ticking "Use this from now on" makes it permanent, and the Plan tab can undo it. Each exercise keeps its own history.
- Block reviews come up after 4 weeks. She stays on the current block until she taps "Move on", and "Stay another week" snoozes the review.
- Data lives in `localStorage` (key `pp1`). Plan → "Back up my data" exports JSON, and "Restore from a backup" imports it after checking it. The home screen suggests a backup once a month after 6 gym visits.
- The rest timer stores an absolute end time, so it's correct after switching apps. The chime needs one tap after the app opens (browser rule). Vibration works on Android only. The screen stays awake during a workout where the browser supports it.

### Form videos

All 53 links were checked against YouTube's oEmbed endpoint in December 2026. Sources: NASM (National Academy of Sports Medicine), Renaissance Periodization (Dr Mike Israetel, short demos), Jeff Nippard, Jeremy Ethier, Scott Herman Fitness, ATHLEAN-X (Jeff Cavaliere, physical therapist), Shelley Darlington (glute training coach), Nuffield Health, Hunter Labrada, Colossus Fitness, Bodybuilding.com, Max Euceda, GymSpot and Physique Development. The dumbbell Romanian deadlift uses NASM's barbell video, and the app says so. The two ATHLEAN-X titles contain a starred-out swear word. To change a video, edit its id in `EX` in `logic.js`; `node --test tests/logic.test.js` checks every exercise has one.
