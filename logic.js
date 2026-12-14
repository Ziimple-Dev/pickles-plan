/* Pickle's Plan — programme data and pure logic (no DOM).
   Loaded by index.html as a plain script, and by tests/logic.test.js under Node. */
(function (root) {
  'use strict';

  const STORE_KEY = 'pp1';
  const SCHEMA = 1;

  /* ---------- Exercise catalogue ----------
     kind: bar | db (dumbbell) | cable | machine | body | assist (assisted machine: less weight = harder)
     iso: single-joint exercise → higher rep range and shorter rest.
     video: YouTube demos, every id checked with YouTube oEmbed (Dec 2026). */
  function E(name, kind, vid, by, cues, extra) {
    return Object.assign({ name, kind, video: { id: vid, by }, cues, iso: false, note: null }, extra || {});
  }
  const ONE_DB = 'Enter the weight of one dumbbell.';
  const EX = {
    /* --- Quads --- */
    bb_squat: E('Barbell back squat', 'bar', 'gcNh17Ckjgg', 'Jeremy Ethier', [
      'Set the bar in the rack at mid-chest height and the safety pins just below your lowest point.',
      'Bar across your upper back, feet about shoulder-width, toes turned out slightly.',
      'Brace your stomach, then sit down between your heels with your knees following your toes.',
      'Go as deep as you can with a flat back, then drive up through your whole foot.'
    ], { note: 'Enter the total weight including the bar (an Olympic bar is usually 20 kg or 45 lb).' }),
    goblet_squat: E('Goblet squat', 'db', 'nfX7IFK9UNI', 'NASM', [
      'Hold one dumbbell upright against your chest, elbows pointing down.',
      'Sit down between your heels, keeping your chest up.',
      'Stand up by pushing the floor away.'
    ]),
    hack_squat: E('Hack squat', 'machine', 'rYgNArpwE7E', 'Renaissance Periodization', [
      'Shoulders under the pads, back flat on the pad, feet mid-platform about hip-width.',
      'Release the safeties and lower slowly as deep as is comfortable.',
      'Drive up through your whole foot without locking your knees.'
    ], { note: 'Enter the plates you add (leave out the sled).' }),
    leg_press: E('Leg press', 'machine', 'cDGOn-yfKJA', 'NASM', [
      'Feet hip-width apart, in the middle of the platform.',
      'Lower until your knees are bent to about a right angle. Keep your lower back on the pad.',
      'Push through your whole foot. Stop just before your knees lock.'
    ]),
    smith_squat: E('Smith machine squat', 'machine', 'AHnX-aimA4E', 'Scott Herman Fitness', [
      'Bar across your upper back, feet a little in front of you.',
      'Sit down as low as is comfortable, knees following your toes.',
      'Drive up through your whole foot.'
    ], { note: 'Enter the plates you add (leave out the bar).' }),
    leg_extension: E('Leg extension', 'machine', 'ljO4jkwv8wQ', 'Jeff Nippard', [
      'Line your knees up with the machine’s pivot; pad just above your ankles.',
      'Lean back slightly and hold the handles.',
      'Straighten your legs fully and squeeze, then lower slowly all the way back.'
    ], { iso: true }),
    bss: E('Bulgarian split squat', 'db', 'SkNsa3eBwLA', 'Max Euceda', [
      'Back foot laces-down on a bench, front foot far enough forward that you can sink straight down.',
      'Hold a dumbbell in each hand and lower until your back knee nearly touches the floor.',
      'Push through your front foot to stand. Do all reps on one leg, then switch.'
    ], { note: 'Reps are per leg. ' + ONE_DB }),
    reverse_lunge: E('Dumbbell reverse lunge', 'db', 'sjlsISvHyZs', 'Scott Herman Fitness', [
      'Stand tall with a dumbbell in each hand.',
      'Step one foot back and lower until both knees are bent to about a right angle.',
      'Push through your front foot to step back up.'
    ], { note: 'Reps are per leg. ' + ONE_DB }),
    step_up: E('Dumbbell step-up', 'db', '7AtIjR-QqVA', 'Bodybuilding.com', [
      'Use a box or bench about knee height.',
      'Put your whole foot on the box and drive up through that heel.',
      'Lower slowly with control. Do all reps on one leg, then switch.'
    ], { note: 'Reps are per leg. ' + ONE_DB }),

    /* --- Hamstrings & glutes --- */
    bb_rdl: E('Barbell Romanian deadlift', 'bar', '_oyxCn2iSjU', 'Jeff Nippard', [
      'Stand tall holding the bar against your thighs, hands just outside your legs.',
      'Push your hips back and slide the bar down your legs. Knees slightly bent, back flat.',
      'Stop at a strong hamstring stretch (around mid-shin), then squeeze your glutes to stand.'
    ], { note: 'Enter the total weight including the bar.' }),
    db_rdl: E('Dumbbell Romanian deadlift', 'db', 'xgusDooVfKU', 'NASM', [
      'Stand tall with the dumbbells in front of your thighs.',
      'Push your hips back and slide the weights down your legs. Knees slightly bent, back flat.',
      'Stop at a hamstring stretch, then squeeze your glutes to stand.'
    ], { note: 'The video uses a barbell; the movement is the same. ' + ONE_DB }),
    back_extension: E('45° back extension', 'body', 'OMb1VFQK9Tk', 'Physique Development', [
      'Pad just below your hip bones, feet locked in.',
      'Hinge down at the hips with a flat back until you feel a hamstring stretch.',
      'Squeeze your glutes to come back up to a straight line. Hold a plate or dumbbell to add weight.'
    ], { note: 'Enter the weight you hold (0 if none).' }),
    cable_pull_through: E('Cable pull-through', 'cable', 'pv8e6OSyETE', 'Renaissance Periodization', [
      'Rope on a low cable between your legs, face away from the stack.',
      'Push your hips back with a flat back until you feel a hamstring stretch.',
      'Squeeze your glutes to stand tall.'
    ]),
    seated_leg_curl: E('Seated leg curl', 'machine', 'Orxowest56U', 'Renaissance Periodization', [
      'Knees lined up with the pivot, pad on your lower calves, thigh pad snug.',
      'Lean forward slightly to stretch the hamstrings more.',
      'Curl all the way down and squeeze, then return slowly to straight legs.'
    ], { iso: true }),
    lying_leg_curl: E('Lying leg curl', 'machine', 'n5WDXD_mpVY', 'Renaissance Periodization', [
      'Lie face down, knees just off the end of the pad, pad above your heels.',
      'Keep your hips pressed down and curl your heels towards your bum.',
      'Lower slowly to straight legs.'
    ], { iso: true }),
    ball_leg_curl: E('Stability-ball leg curl', 'body', 'XkESHgkTdFw', 'Nuffield Health', [
      'Lie on your back with your heels on a stability ball.',
      'Lift your hips into a straight line.',
      'Curl the ball towards you, keeping your hips up, then roll it back out slowly.'
    ], { iso: true, note: 'Enter 0 for weight; just track reps.' }),
    hip_thrust: E('Barbell hip thrust', 'bar', 'cjeWbow5uWo', 'Shelley Darlington', [
      'Upper back on the edge of a bench, padded bar across your hips, feet flat.',
      'Tuck your chin and drive your hips up until you’re flat from shoulders to knees.',
      'Squeeze your glutes hard at the top, then lower with control.'
    ], { note: 'Enter the total weight including the bar.' }),
    hip_thrust_machine: E('Hip thrust machine', 'machine', 'tztHvSLdXLA', 'Colossus Fitness', [
      'Back against the pad, belt or pad across your hips, feet flat.',
      'Drive your hips up until your body is flat from shoulders to knees.',
      'Squeeze your glutes at the top, lower with control.'
    ]),
    glute_bridge: E('Dumbbell glute bridge', 'db', '8bbE64NuDTU', 'Scott Herman Fitness', [
      'Lie on your back, knees bent, feet flat, a dumbbell resting on your hips.',
      'Push through your heels and lift your hips into a straight line.',
      'Pause and squeeze, then lower slowly.'
    ]),

    /* --- Chest --- */
    db_bench: E('Dumbbell bench press', 'db', 'AuNRCrdhquE', 'NASM', [
      'Lie on the bench with the dumbbells over your chest, feet flat.',
      'Lower slowly to the sides of your chest, elbows angled a little in from your sides.',
      'Press back up and slightly together.'
    ], { note: ONE_DB }),
    bb_bench: E('Barbell bench press', 'bar', 'hWbUlkb5Ms4', 'Jeff Nippard', [
      'Set the safety bars or ask for a spot. Eyes under the bar, feet flat.',
      'Squeeze your shoulder blades together and hold the bar a little wider than shoulder-width.',
      'Lower to your lower chest with control, then press back up.'
    ], { note: 'Enter the total weight including the bar.' }),
    chest_press: E('Machine chest press', 'machine', 'xUm0BiZCWlQ', 'Scott Herman Fitness', [
      'Set the seat so the handles line up with the middle of your chest.',
      'Shoulder blades back and down against the pad.',
      'Press out smoothly, stop just short of locking your elbows, then return slowly.'
    ]),
    pushup: E('Push-up', 'body', 'WDIpL0pjun0', 'NASM', [
      'Hands slightly wider than shoulders, body in a straight line.',
      'Lower your chest to just above the floor, elbows angled back.',
      'Push back up. Hands on a bench makes it easier.'
    ], { note: 'Enter 0 for weight; just track reps.' }),
    incline_db: E('Incline dumbbell press', 'db', '0f6-uCUKqgA', 'Renaissance Periodization', [
      'Bench at a low incline (about 30°), dumbbells over your upper chest.',
      'Lower slowly until you feel a stretch across your chest.',
      'Press back up and slightly together.'
    ], { note: ONE_DB }),
    incline_bb: E('Incline barbell press', 'bar', 'SrqOu55lrYU', 'Scott Herman Fitness', [
      'Bench at about 30°, eyes under the bar, shoulder blades squeezed together.',
      'Lower the bar to your upper chest with control.',
      'Press back up over your shoulders.'
    ], { note: 'Enter the total weight including the bar.' }),
    incline_machine: E('Incline machine press', 'machine', 'ig0NyNlSce4', 'Scott Herman Fitness', [
      'Set the seat so the handles start around upper-chest height.',
      'Shoulder blades back against the pad.',
      'Press out, stop short of locking out, and return slowly.'
    ]),

    /* --- Back --- */
    lat_pulldown: E('Lat pulldown', 'cable', 'CAwf7n6Luuc', 'Scott Herman Fitness', [
      'Thigh pad snug, hands a little wider than your shoulders.',
      'Lean back slightly and pull the bar to your upper chest, driving your elbows down.',
      'Let the bar rise slowly until your arms are straight and you feel the stretch.'
    ]),
    assisted_pullup: E('Assisted pull-up', 'assist', 'gx0RWT7WbmA', 'Colossus Fitness', [
      'More assistance weight makes it easier. Pick a setting that lets you reach the reps.',
      'Pull your chest towards the bar, driving your elbows down.',
      'Lower all the way with control.'
    ], { note: 'Enter the assistance weight. Getting stronger means using less.' }),
    pullup: E('Pull-up', 'body', '9yVGh3XbJ34', 'NASM', [
      'Hang with hands a little wider than shoulders.',
      'Pull your chest towards the bar, elbows driving down.',
      'Lower all the way with control.'
    ], { note: 'Enter any added weight (0 for bodyweight).' }),
    cs_db_row: E('Chest-supported dumbbell row', 'db', 'tZUYS7X50so', 'Renaissance Periodization', [
      'Lie face down on an incline bench, dumbbells hanging straight down.',
      'Pull your elbows back towards your hips and squeeze your shoulder blades.',
      'Lower slowly until your arms are straight and you feel the stretch.'
    ], { note: ONE_DB }),
    one_arm_row: E('One-arm dumbbell row', 'db', 'pYcpY20QaE8', 'Scott Herman Fitness', [
      'One hand and knee on a bench, back flat.',
      'Pull the dumbbell up towards your hip pocket.',
      'Lower slowly, then do the same reps on the other side.'
    ], { note: 'Reps are per arm.' }),
    cable_row: E('Seated cable row', 'cable', 'UCXxvVItLoM', 'Renaissance Periodization', [
      'Sit tall with a slight bend in your knees, chest up.',
      'Pull the handle to your belly and squeeze your shoulder blades together.',
      'Let your arms reach forward slowly for a full stretch without rounding your lower back.'
    ]),
    machine_row: E('Chest-supported machine row', 'machine', '_FrrYQxA6kc', 'Renaissance Periodization', [
      'Chest against the pad, set the seat so the handles are at mid-chest.',
      'Pull your elbows back and squeeze your shoulder blades.',
      'Return slowly to a full stretch.'
    ]),
    bb_row: E('Barbell bent-over row', 'bar', 'bm0_q9bR_HA', 'NASM', [
      'Hinge forward with a flat back, bar hanging below your shoulders.',
      'Pull the bar to your lower ribs, squeezing your shoulder blades.',
      'Lower with control without standing up between reps.'
    ], { note: 'Enter the total weight including the bar.' }),

    /* --- Shoulders --- */
    arnold: E('Dumbbell Arnold press', 'db', 'ris9tKqMwgU', 'ATHLEAN-X', [
      'Sit tall with back support, dumbbells at shoulder height, palms facing you.',
      'Press up while turning your palms to face forward.',
      'Reverse the turn on the way down. Keep your ribs down; don’t arch.'
    ], { note: ONE_DB }),
    db_shoulder_press: E('Seated dumbbell shoulder press', 'db', 'HzIiNhHhhtA', 'Renaissance Periodization', [
      'Sit tall with back support, dumbbells at shoulder height, palms forward.',
      'Press up until your arms are nearly straight.',
      'Lower slowly back to shoulder height.'
    ], { note: ONE_DB }),
    bb_ohp: E('Barbell overhead press', 'bar', '_RlRDWO2jfg', 'Jeff Nippard', [
      'Bar on your upper chest, hands just outside your shoulders, glutes and stomach tight.',
      'Press straight up, moving your head back out of the way, then through once the bar passes.',
      'Lower with control to your upper chest.'
    ], { note: 'Enter the total weight including the bar.' }),
    machine_shoulder_press: E('Machine shoulder press', 'machine', 'WvLMauqrnK8', 'Renaissance Periodization', [
      'Set the seat so the handles start at shoulder height.',
      'Press up until your arms are nearly straight.',
      'Lower slowly to a deep stretch.'
    ]),
    cable_lateral: E('Cable lateral raise', 'cable', 'lq7eLC30b9w', 'Renaissance Periodization', [
      'Low cable, handle in the hand furthest from the machine. Hold on and lean away slightly.',
      'Raise your arm out to the side to about shoulder height, leading with your elbow.',
      'Lower slowly. Do all reps on one side, then switch.'
    ], { iso: true, note: 'Reps are per arm.' }),
    db_lateral: E('Dumbbell lateral raise', 'db', 'XPPfnSEATJA', 'NASM', [
      'Stand tall, slight bend in your elbows, dumbbells at your sides.',
      'Raise your arms out to the sides to shoulder height, leading with your elbows.',
      'Lower slowly. No swinging.'
    ], { iso: true, note: ONE_DB }),
    machine_lateral: E('Machine lateral raise', 'machine', 'NNAs8jx_zJI', 'Colossus Fitness', [
      'Set the seat so your shoulders line up with the pivots.',
      'Raise your arms out to the sides to shoulder height.',
      'Lower slowly.'
    ], { iso: true }),
    reverse_cable_fly: E('Reverse cable fly', 'cable', 'JENKmsEZQO8', 'Hunter Labrada', [
      'Two cables at shoulder height, cross them so each hand holds the opposite cable.',
      'With soft elbows, sweep your arms out and back to a T.',
      'Return slowly until your hands cross again.'
    ], { iso: true, note: 'Enter the weight on one side.' }),
    db_rear_fly: E('Dumbbell rear delt fly', 'db', 'ttvfGg9d76c', 'Scott Herman Fitness', [
      'Hinge forward with a flat back (or lie face down on an incline bench).',
      'With soft elbows, raise the dumbbells out to the sides.',
      'Lower slowly.'
    ], { iso: true, note: ONE_DB }),
    reverse_pec_deck: E('Reverse pec deck', 'machine', 'dC7jhEk-29A', 'Colossus Fitness', [
      'Face the pad, handles set to the rear position, at shoulder height.',
      'With soft elbows, sweep your arms back to a T.',
      'Return slowly.'
    ], { iso: true }),
    face_pull: E('Face pull', 'cable', 'eTCBSFlCJ_s', 'NASM', [
      'Rope at about forehead height.',
      'Pull towards your face, elbows high, rotating your hands back.',
      'Return slowly.'
    ], { iso: true }),

    /* --- Arms --- */
    oh_cable_tri: E('Overhead cable triceps extension', 'cable', '1u18yJELsh0', 'Renaissance Periodization', [
      'Rope on a low cable, face away and hold it behind your head, elbows by your ears.',
      'Straighten your arms overhead.',
      'Lower slowly into a deep stretch behind your head.'
    ], { iso: true }),
    db_oh_tri: E('Dumbbell overhead triceps extension', 'db', '-Vyt2QdsR7E', 'Scott Herman Fitness', [
      'Hold one dumbbell overhead with both hands, elbows by your ears.',
      'Lower it behind your head into a stretch.',
      'Straighten your arms back up.'
    ], { iso: true }),
    tri_pushdown: E('Cable triceps pushdown', 'cable', '6Fzep104f0s', 'Renaissance Periodization', [
      'High cable, elbows pinned at your sides.',
      'Push down until your arms are straight and squeeze.',
      'Let your forearms rise slowly; elbows stay still.'
    ], { iso: true }),
    incline_db_curl: E('Incline dumbbell curl', 'db', 'DCe8f6vMe9A', 'ATHLEAN-X', [
      'Sit back on an incline bench (about 45–60°), arms hanging straight down.',
      'Curl up without letting your elbows drift forward.',
      'Lower slowly all the way to a full stretch.'
    ], { iso: true, note: ONE_DB }),
    bayesian_curl: E('Bayesian cable curl', 'cable', 'VPmJ-OpCoyY', 'GymSpot', [
      'Low cable behind you, face away with the handle in one hand, arm stretched back.',
      'Curl up keeping your elbow slightly behind your body.',
      'Lower slowly into the stretch. Do all reps on one side, then switch.'
    ], { iso: true, note: 'Reps are per arm.' }),
    db_curl: E('Dumbbell curl', 'db', 'sAq_ocpRh_I', 'Scott Herman Fitness', [
      'Stand tall with your elbows tucked by your sides.',
      'Curl up without swinging, palms facing up.',
      'Lower slowly all the way down.'
    ], { iso: true, note: ONE_DB }),
    hammer_curl: E('Hammer curl', 'db', 'CFBZ4jN1CMI', 'NASM', [
      'Stand tall, palms facing each other, elbows by your sides.',
      'Curl up without swinging.',
      'Lower slowly all the way down.'
    ], { iso: true, note: ONE_DB }),
    cable_curl: E('Cable curl', 'cable', '2MUEL4nL6hA', 'Colossus Fitness', [
      'Low cable with a bar or handles, elbows by your sides.',
      'Curl up without leaning back.',
      'Lower slowly all the way down.'
    ], { iso: true })
  };

  /* Equivalent options offered by "Swap exercise" (first = planned choice).
     Same muscles, different equipment — for a busy gym or missing kit. */
  const SWAPS = {
    bb_squat: ['bb_squat', 'hack_squat', 'leg_press', 'goblet_squat', 'smith_squat'],
    db_bench: ['db_bench', 'bb_bench', 'chest_press', 'pushup'],
    cs_db_row: ['cs_db_row', 'machine_row', 'cable_row', 'one_arm_row', 'bb_row'],
    seated_leg_curl: ['seated_leg_curl', 'lying_leg_curl', 'ball_leg_curl', 'db_rdl'],
    cable_lateral: ['cable_lateral', 'db_lateral', 'machine_lateral'],
    oh_cable_tri: ['oh_cable_tri', 'db_oh_tri', 'tri_pushdown'],
    arnold: ['arnold', 'db_shoulder_press', 'machine_shoulder_press', 'bb_ohp'],
    lat_pulldown: ['lat_pulldown', 'assisted_pullup', 'pullup'],
    bb_rdl: ['bb_rdl', 'db_rdl', 'back_extension', 'cable_pull_through'],
    bss: ['bss', 'reverse_lunge', 'step_up', 'leg_press'],
    incline_db: ['incline_db', 'incline_machine', 'incline_bb', 'pushup'],
    incline_db_curl: ['incline_db_curl', 'bayesian_curl', 'db_curl', 'cable_curl'],
    hip_thrust: ['hip_thrust', 'hip_thrust_machine', 'glute_bridge', 'cable_pull_through'],
    cable_row: ['cable_row', 'machine_row', 'cs_db_row', 'one_arm_row', 'bb_row'],
    bb_bench: ['bb_bench', 'db_bench', 'chest_press', 'pushup'],
    leg_extension: ['leg_extension', 'hack_squat', 'leg_press', 'goblet_squat'],
    reverse_cable_fly: ['reverse_cable_fly', 'reverse_pec_deck', 'db_rear_fly', 'face_pull'],
    bayesian_curl: ['bayesian_curl', 'incline_db_curl', 'cable_curl', 'hammer_curl']
  };

  /* ---------- Programme ----------
     Best exercise per muscle group first; free weights where they're as good. */
  /* groups: how the slots are done. A group of one is straight sets; a group of two is a
     superset (alternate a set of each, short rest between them, full rest after the pair).
     The main lift stays on its own so it gets full rest. */
  const WORKOUTS = [
    {
      n: 1, name: 'Squat day', emphasis: 'Quads, chest, back and side delts',
      groups: [[0], [1, 2], [3, 4], [5]],
      slots: [
        { key: 'w1s1', ex: 'bb_squat' },
        { key: 'w1s2', ex: 'db_bench' },
        { key: 'w1s3', ex: 'cs_db_row' },
        { key: 'w1s4', ex: 'seated_leg_curl' },
        { key: 'w1s5', ex: 'cable_lateral' },
        { key: 'w1s6', ex: 'oh_cable_tri', optional: true }
      ]
    },
    {
      n: 2, name: 'Shoulder press day', emphasis: 'Shoulders, lats, hamstrings and legs',
      groups: [[0], [1, 2], [3, 4], [5]],
      slots: [
        { key: 'w2s1', ex: 'arnold' },
        { key: 'w2s2', ex: 'lat_pulldown' },
        { key: 'w2s3', ex: 'bb_rdl' },
        { key: 'w2s4', ex: 'bss' },
        { key: 'w2s5', ex: 'incline_db' },
        { key: 'w2s6', ex: 'incline_db_curl', optional: true }
      ]
    },
    {
      n: 3, name: 'Hip thrust day', emphasis: 'Glutes, upper back, chest and quads',
      groups: [[0], [1, 2], [3, 4], [5]],
      slots: [
        { key: 'w3s1', ex: 'hip_thrust' },
        { key: 'w3s2', ex: 'cable_row' },
        { key: 'w3s3', ex: 'bb_bench' },
        { key: 'w3s4', ex: 'leg_extension' },
        { key: 'w3s5', ex: 'reverse_cable_fly' },
        { key: 'w3s6', ex: 'bayesian_curl', optional: true }
      ]
    }
  ];

  const FINISHER = {
    ex: ['db_curl', 'arnold', 'one_arm_row'],
    rounds: 3,
    reps: '10–12'
  };

  const BLOCKS = [
    {
      n: 1, name: 'Learn the lifts', priority: [8, 12],
      summary: 'Three sets on everything: 8–12 reps, or 10–15 on the smaller exercises. Learn the setups and find your weights.',
      detail: 'Use the first couple of weeks to learn each setup and find your weights, especially the barbell lifts. Go a little lighter while you learn them. Finish each set feeling you could do two or three more good reps. Keep the same exercises so you can compare one week with the next.'
    },
    {
      n: 2, name: 'Build strength', priority: [6, 8],
      summary: 'The first lift of each workout goes heavier: 6–8 reps. Everything else stays the same.',
      detail: 'The first lift of each workout moves to a heavier 6–8 reps. Everything else stays the same. If you’re recovering well, add a fourth set to a lift you want to bring up. If you’re getting bored of an exercise, swap it for good.'
    },
    {
      n: 3, name: 'Refresh the routine', priority: [6, 8],
      summary: 'Keep your favourite lifts and rotate one or two others. The finisher circuit is always optional.',
      detail: 'Keep your favourite lifts and rotate one or two others using Swap (for example the seated shoulder press instead of the Arnold press). Keep the heavier 6–8 range on the first lift where it suits you.'
    }
  ];

  const NORMAL_RANGE = [8, 12];
  const ISO_RANGE = [10, 15];
  const SETS = 3;
  const BLOCK_WEEKS = 4;
  const REST = { priority: 150, normal: 120, iso: 75, finisher: 75, ssMid: 30, ssEnd: 90 };

  /* ---------- Helpers ---------- */
  const DAY = 864e5;

  function pad(n) { return String(n).padStart(2, '0'); }
  function isoDay(d) { d = d ? new Date(d) : new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysBetween(aIso, bIso) {
    const a = new Date(aIso + 'T12:00:00'), b = new Date(bIso + 'T12:00:00');
    return Math.round((b - a) / DAY);
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function round2(x) { return Math.round(x * 100) / 100; }

  function parseNum(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (typeof v !== 'string') return NaN;
    v = v.trim().replace(',', '.');
    if (!/^\d*\.?\d+$|^\d+\.$/.test(v)) return NaN;
    return parseFloat(v);
  }
  function validWeight(w) { return typeof w === 'number' && isFinite(w) && w >= 0 && w <= 1000; }
  function validReps(r) { return Number.isInteger(r) && r >= 1 && r <= 100; }

  function fmtKg(w) {
    if (!validWeight(w)) return '–';
    return (Math.round(w * 100) / 100).toString();
  }

  /* ---------- Units ----------
     A set is saved in the unit it was lifted in: {w, r, u: 'lb'}, or no u for kg. So a
     dumbbell labelled 25 lb stays exactly 25. Each exercise is shown in one unit: its own
     choice, else the choice for its kind of kit, else the default below, else kg.
     History is converted into that unit for display and suggestions. */
  const LB = 0.45359237;
  const UNIT_KINDS = [['bar', 'Barbells'], ['db', 'Dumbbells'], ['cable', 'Cables'], ['machine', 'Machines'], ['body', 'Added weight on bodyweight moves']];
  const DEFAULT_UNITS = {};
  function unitKind(exId) {
    const k = EX[exId] ? EX[exId].kind : 'db';
    return k === 'assist' ? 'machine' : k;
  }
  /* Unit for an exercise's kind of kit, ignoring any choice made for that one exercise. */
  function unitOfKind(state, k) {
    return (state.units && state.units.kinds[k]) || DEFAULT_UNITS[k] || 'kg';
  }
  function kindUnit(state, exId) { return unitOfKind(state, unitKind(exId)); }
  function unitFor(state, exId) {
    return (state.units && state.units.ex[exId]) || kindUnit(state, exId);
  }
  function convertW(w, from, to) {
    if (!w || from === to) return w;
    return Math.round((to === 'lb' ? w / LB : w * LB) * 10) / 10;
  }
  function setUnit(st) { return st && st.u === 'lb' ? 'lb' : 'kg'; }
  function wIn(st, unit) { return convertW(st.w, setUnit(st), unit); }
  function setKg(st) { return setUnit(st) === 'lb' ? st.w * LB : st.w; }
  function cleanSet(st) {
    const out = { w: st.w, r: st.r, t: Number(st.t) || 0 };
    if (st.u === 'lb') out.u = 'lb';
    return out;
  }

  /* ---------- State ---------- */
  function freshState(today) {
    today = today || isoDay();
    return {
      v: SCHEMA,
      createdAt: today,
      block: 1,
      blockStart: today,
      reviewSnoozeUntil: null,
      next: 0,                 // index into WORKOUTS
      overrides: {},           // slot key -> exercise id (permanent swaps)
      sessions: [],            // finished gym + home sessions, oldest first
      active: null,            // gym session in progress
      units: { kinds: {}, ex: {} },   // kg/lb choices: per kind of kit, and per exercise
      setup: {},               // exercise id -> setup note ("seat 4, pin 6")
      lastExport: null
    };
  }

  /* Returns a clean, valid state object from untrusted input, or null. */
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const s = freshState(typeof raw.createdAt === 'string' ? raw.createdAt : undefined);
    if (raw.v !== SCHEMA) return null;
    if ([1, 2, 3].includes(raw.block)) s.block = raw.block;
    if (typeof raw.blockStart === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.blockStart)) s.blockStart = raw.blockStart;
    if (typeof raw.reviewSnoozeUntil === 'string') s.reviewSnoozeUntil = raw.reviewSnoozeUntil;
    if (Number.isInteger(raw.next) && raw.next >= 0 && raw.next < WORKOUTS.length) s.next = raw.next;
    if (raw.overrides && typeof raw.overrides === 'object') {
      for (const k of Object.keys(raw.overrides)) {
        const slot = findSlot(k);
        if (slot && SWAPS[slot.ex] && SWAPS[slot.ex].includes(raw.overrides[k])) s.overrides[k] = raw.overrides[k];
      }
    }
    if (Array.isArray(raw.sessions)) s.sessions = raw.sessions.map(cleanSession).filter(Boolean);
    s.sessions.sort(bySessionOrder);
    if (raw.active) {
      const a = cleanSession(raw.active, true);
      // An in-progress workout must match the current programme's layout.
      if (a && a.entries.length === WORKOUTS[a.workout].slots.length && a.entries.every((e, i) => e.slot === WORKOUTS[a.workout].slots[i].key)) s.active = a;
    }
    if (raw.units && typeof raw.units === 'object') {
      const ok = v => v === 'kg' || v === 'lb';
      for (const [k] of UNIT_KINDS) if (raw.units.kinds && ok(raw.units.kinds[k])) s.units.kinds[k] = raw.units.kinds[k];
      if (raw.units.ex) for (const id of Object.keys(raw.units.ex)) if (EX[id] && ok(raw.units.ex[id])) s.units.ex[id] = raw.units.ex[id];
    }
    if (raw.setup && typeof raw.setup === 'object') {
      for (const id of Object.keys(raw.setup)) {
        const t = typeof raw.setup[id] === 'string' ? raw.setup[id].trim().slice(0, 80) : '';
        if (EX[id] && t) s.setup[id] = t;
      }
    }
    if (typeof raw.lastExport === 'string') s.lastExport = raw.lastExport;
    return s;
  }

  function cleanSession(x, isActive) {
    if (!x || typeof x !== 'object') return null;
    if (x.type === 'home') {
      if (typeof x.date !== 'string') return null;
      return {
        id: String(x.id || uid()), type: 'home', date: x.date,
        finishedAt: Number(x.finishedAt) || Date.parse(x.date) || 0,
        label: typeof x.label === 'string' ? x.label.slice(0, 60) : 'Home workout',
        minutes: Number.isInteger(x.minutes) && x.minutes > 0 && x.minutes < 600 ? x.minutes : null
      };
    }
    if (x.type !== 'gym') return null;
    if (!Number.isInteger(x.workout) || x.workout < 0 || x.workout >= WORKOUTS.length) return null;
    const entries = Array.isArray(x.entries) ? x.entries.map(e => {
      if (!e || typeof e !== 'object' || typeof e.slot !== 'string' || !EX[e.ex]) return null;
      return {
        slot: e.slot, ex: e.ex,
        sets: Array.isArray(e.sets) ? e.sets.filter(st => st && validWeight(st.w) && validReps(st.r)).map(cleanSet) : [],
        effort: ['easy', 'good', 'hard'].includes(e.effort) ? e.effort : null,
        skipped: !!e.skipped
      };
    }).filter(Boolean) : [];
    const out = {
      id: String(x.id || uid()), type: 'gym', workout: x.workout,
      block: [1, 2, 3].includes(x.block) ? x.block : 1,
      date: typeof x.date === 'string' ? x.date : isoDay(x.startedAt),
      startedAt: Number(x.startedAt) || 0,
      finishedAt: isActive ? null : (Number(x.finishedAt) || Number(x.startedAt) || 0),
      entries,
      finisher: cleanFinisher(x.finisher)
    };
    if (typeof x.note === 'string' && x.note.trim()) out.note = x.note.slice(0, 500);
    if (x.offApp && !isActive) {
      out.offApp = true;
      out.minutes = Number.isInteger(x.minutes) && x.minutes > 0 && x.minutes < 600 ? x.minutes : null;
    }
    if (isActive) {
      out.step = Number.isInteger(x.step) && x.step >= 0 ? x.step : 0;
      out.restEnd = Number(x.restEnd) || null;
      out.restTotal = Number(x.restTotal) || null;
      const gs = WORKOUTS[x.workout].groups;
      if (!Array.isArray(x.split)) {
        // Saved before supersets, when a step was one exercise: move to the step that holds it.
        out.step = out.step >= entries.length ? gs.length : Math.max(0, gs.findIndex(g => g.includes(out.step)));
      }
      out.split = Array.isArray(x.split) ? x.split.filter(g => Number.isInteger(g) && g >= 0 && g < gs.length) : [];
    }
    return out;
  }

  function cleanFinisher(f) {
    if (!f || typeof f !== 'object') return null;
    const weights = {}, units = {};
    for (const id of FINISHER.ex) {
      if (f.weights && validWeight(f.weights[id])) weights[id] = f.weights[id];
      if (f.units && f.units[id] === 'lb' && weights[id] != null) units[id] = 'lb';
    }
    const rounds = Number.isInteger(f.rounds) && f.rounds >= 0 && f.rounds <= 10 ? f.rounds : 0;
    return { rounds, weights, units, on: !!f.on };
  }

  function bySessionOrder(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (a.finishedAt || 0) - (b.finishedAt || 0);
  }

  function findSlot(key) {
    for (const w of WORKOUTS) for (const s of w.slots) if (s.key === key) return s;
    return null;
  }

  /* The exercises planned for a workout, after permanent swaps. */
  function plannedSlots(state, wIdx) {
    return WORKOUTS[wIdx].slots.map((s, i) => ({
      key: s.key, base: s.ex, ex: state.overrides[s.key] || s.ex,
      optional: !!s.optional, priority: i === 0
    }));
  }

  /* Rep range for an exercise in a slot: isolation work always 10–15,
     the first lift follows the block, everything else 8–12. */
  function rangeFor(block, isPriority, exId) {
    if (exId && EX[exId] && EX[exId].iso) return ISO_RANGE.slice();
    return isPriority ? BLOCKS[block - 1].priority.slice() : NORMAL_RANGE.slice();
  }

  function restFor(isPriority, exId) {
    if (exId && EX[exId] && EX[exId].iso) return REST.iso;
    return isPriority ? REST.priority : REST.normal;
  }

  /* Slot groups for a workout, e.g. [[0], [1, 2], [3, 4], [5]]. */
  function groupsFor(wIdx) { return WORKOUTS[wIdx].groups; }
  function groupOf(wIdx, i) {
    const gs = groupsFor(wIdx);
    for (let g = 0; g < gs.length; g++) if (gs[g].includes(i)) return g;
    return -1;
  }

  /* Rest after logging a set on entry i of the active session.
     In a superset: a short rest while the partner exercise still needs its set for this round,
     then the full rest once both are done. Done one at a time (a.split), or with the partner
     skipped, it's the normal rest for that exercise. */
  function restAfter(a, i) {
    const g = groupOf(a.workout, i);
    const idx = g >= 0 ? groupsFor(a.workout)[g] : [i];
    const e = a.entries[i];
    const normal = restFor(i === 0, e.ex);
    if (idx.length < 2 || (a.split || []).includes(g)) return normal;
    const partners = idx.filter(j => j !== i && a.entries[j] && !a.entries[j].skipped);
    if (!partners.length) return normal;
    const round = Math.min(e.sets.length, SETS);
    return partners.some(j => a.entries[j].sets.length < round) ? REST.ssMid : REST.ssEnd;
  }

  /* ---------- Sessions ---------- */
  /* Starts the next workout in the rotation, or a chosen one (wIdx). */
  function startSession(state, now, wIdx) {
    now = now || Date.now();
    const w = Number.isInteger(wIdx) && wIdx >= 0 && wIdx < WORKOUTS.length ? wIdx : state.next;
    state.active = {
      id: uid(), type: 'gym', workout: w, block: state.block,
      date: isoDay(now), startedAt: now, finishedAt: null,
      entries: plannedSlots(state, w).map(p => ({ slot: p.key, ex: p.ex, sets: [], effort: null, skipped: false })),
      finisher: { rounds: 0, weights: {}, on: false },
      step: 0, restEnd: null, restTotal: null, split: []
    };
    return state.active;
  }

  /* Moves the active session into history and advances the rotation.
     Sessions with nothing logged are discarded without advancing. */
  function finishSession(state, now) {
    const a = state.active;
    if (!a) return null;
    now = now || Date.now();
    const done = {
      id: a.id, type: 'gym', workout: a.workout, block: a.block, date: a.date,
      startedAt: a.startedAt, finishedAt: now,
      entries: a.entries.map(e => ({ slot: e.slot, ex: e.ex, sets: e.sets.slice(), effort: e.effort, skipped: e.skipped || e.sets.length === 0 })),
      finisher: a.finisher && a.finisher.rounds > 0 ? { rounds: a.finisher.rounds, weights: Object.assign({}, a.finisher.weights), on: true } : null
    };
    state.active = null;
    const logged = done.entries.some(e => e.sets.length > 0) || (done.finisher && done.finisher.rounds > 0);
    if (!logged) return null;
    state.sessions.push(done);
    state.next = (done.workout + 1) % WORKOUTS.length;
    return done;
  }

  function addHome(state, opts, now) {
    now = now || Date.now();
    const s = {
      id: uid(), type: 'home',
      date: opts.date || isoDay(now),
      finishedAt: now,
      label: (opts.label || 'Home workout').slice(0, 60),
      minutes: Number.isInteger(opts.minutes) && opts.minutes > 0 && opts.minutes < 600 ? opts.minutes : null
    };
    state.sessions.push(s);
    state.sessions.sort(bySessionOrder);
    return s;
  }

  /* Records a strength workout done without the app (no sets, so suggestions are unchanged).
     If it was the next one in the rotation, the rotation moves on. */
  function logPast(state, wIdx, opts, now) {
    if (!Number.isInteger(wIdx) || wIdx < 0 || wIdx >= WORKOUTS.length) return null;
    opts = opts || {};
    now = now || Date.now();
    const s = {
      id: uid(), type: 'gym', workout: wIdx, block: state.block,
      date: opts.date || isoDay(now), startedAt: 0, finishedAt: now,
      entries: [], finisher: null, offApp: true,
      minutes: Number.isInteger(opts.minutes) && opts.minutes > 0 && opts.minutes < 600 ? opts.minutes : null
    };
    state.sessions.push(s);
    state.sessions.sort(bySessionOrder);
    if (state.next === wIdx) state.next = (wIdx + 1) % WORKOUTS.length;
    return s;
  }

  function deleteSession(state, id) {
    const i = state.sessions.findIndex(s => s.id === id);
    if (i >= 0) state.sessions.splice(i, 1);
    return i >= 0;
  }

  /* ---------- History & progression ---------- */
  /* All logged results for one exercise, newest first: [{date, block, sets, effort, sessionId}] */
  function history(state, exId) {
    const out = [];
    const unit = unitFor(state, exId);
    for (let i = state.sessions.length - 1; i >= 0; i--) {
      const s = state.sessions[i];
      if (s.type !== 'gym') continue;
      for (const e of s.entries) {
        if (e.ex === exId && e.sets.length) out.push({ date: s.date, block: s.block, sets: e.sets.map(st => ({ w: wIn(st, unit), r: st.r, t: st.t, u: unit })), effort: e.effort, sessionId: s.id, unit });
      }
    }
    return out;
  }

  function lastResult(state, exId) { return history(state, exId)[0] || null; }

  function nextWeight(kind, w, unit) {
    if (unit === 'lb') {
      if (kind === 'assist') return Math.max(0, round2(w - 5));
      if (kind === 'db') return round2(w + (w < 20 ? 2.5 : 5));
      return round2(w + 5);
    }
    if (kind === 'assist') return Math.max(0, round2(w - 2.5));
    if (kind === 'db') return round2(w + (w < 10 ? 1 : 2));
    if (kind === 'body') return round2(w + 2.5);
    return round2(w + 2.5);
  }

  /* Plain-language suggestion for the next attempt at an exercise.
     last: {sets:[{w,r}], effort} or null.  range: [lo, hi].
     Returns {kind, title, detail, weight} where weight is a suggested starting weight (or null). */
  function suggest(exId, last, range, setsTarget) {
    setsTarget = setsTarget || SETS;
    const ex = EX[exId];
    const lo = range[0], hi = range[1];
    if (!last || !last.sets.length) {
      return {
        kind: 'start', weight: null,
        title: 'Find your starting weight',
        detail: `Pick a weight you can lift ${lo} times with control and about two or three good reps left.`
      };
    }
    const U = last.unit || 'kg';
    const sets = last.sets.slice(0, setsTarget);
    const w = sets[0].w;
    const sameWeight = sets.every(s => s.w === w);
    const allTop = sets.length >= setsTarget && sameWeight && sets.every(s => s.r >= hi);
    const anyLow = sets.some(s => s.r < lo);
    if (anyLow) {
      return {
        kind: 'down', weight: w,
        title: 'Repeat or go a little lighter',
        detail: `Last time dropped below ${lo} reps. Stay at ${fmtKg(w)} ${U}, or go down a step if your form had to change.`
      };
    }
    if (allTop) {
      if (last.effort === 'hard') {
        return {
          kind: 'hold', weight: w,
          title: 'Stay at this weight',
          detail: `You hit ${hi} reps, but it felt hard. Repeat ${fmtKg(w)} ${U} until it feels a little easier.`
        };
      }
      const nw = nextWeight(ex.kind, w, U);
      if (ex.kind === 'body' && w === 0) {
        return {
          kind: 'up', weight: null, needsCheck: !last.effort,
          title: 'Ready to make it harder',
          detail: `All sets reached ${hi}. Add a little weight, or use the harder version.`
        };
      }
      const how = ex.kind === 'assist'
        ? `${fmtKg(nw)} ${U} of assistance`
        : ex.kind === 'db' ? `the next dumbbell up (about ${fmtKg(nw)} ${U})`
        : ex.kind === 'cable' || ex.kind === 'machine' ? `the next step up on the stack (about ${fmtKg(nw)} ${U})` : `${fmtKg(nw)} ${U}`;
      return {
        kind: 'up', weight: nw, needsCheck: !last.effort,
        title: 'Ready to try the next weight',
        detail: last.effort
          ? `All sets reached ${hi}. Try ${how}. Expect fewer reps at first; that’s normal.`
          : `All sets reached ${hi}. If that still felt like two or three good reps left, try ${how}.`
      };
    }
    return {
      kind: 'same', weight: w,
      title: 'Same weight — try one more rep',
      detail: `Stay at ${fmtKg(w)} ${U} and aim to beat ${sets.map(s => s.r).join(' and ')}.`
    };
  }

  /* New personal bests in a finished workout, compared with every earlier workout.
     Weights are compared in kg so kg and lb sets mix safely. Returns [{ex, kind, text}]. */
  function bestsIn(state, session) {
    const out = [];
    const earlier = state.sessions.filter(x => x.type === 'gym' && x.id !== session.id && bySessionOrder(x, session) < 0);
    for (const e of session.entries) {
      if (!e.sets.length) continue;
      const prev = [];
      for (const x of earlier) for (const pe of x.entries) if (pe.ex === e.ex) prev.push(...pe.sets);
      if (!prev.length) continue;                  // first time: nothing to beat yet
      const ex = EX[e.ex], unit = unitFor(state, e.ex);
      const show = st => `${fmtKg(wIn(st, unit))} ${unit}`;
      if (ex.kind === 'assist') {                   // less assistance = stronger
        const low = Math.min(...e.sets.map(setKg)), prevLow = Math.min(...prev.map(setKg));
        if (low < prevLow - 0.05) out.push({ ex: e.ex, kind: 'weight', text: `Least assistance yet: ${show(e.sets.find(st => setKg(st) === low))}` });
        continue;
      }
      const loaded = e.sets.filter(st => st.w > 0);
      if (loaded.length) {
        const top = Math.max(...loaded.map(setKg));
        const topSet = loaded.filter(st => setKg(st) >= top - 0.05).sort((x, y) => y.r - x.r)[0];
        const prevTop = Math.max(0, ...prev.map(setKg));
        if (top > prevTop + 0.05) {
          out.push({ ex: e.ex, kind: 'weight', text: `${ex.kind === 'band' ? 'Strongest band yet' : 'Heaviest yet'}: ${show(topSet)} × ${topSet.r}` });
          continue;
        }
        const prevReps = Math.max(0, ...prev.filter(st => setKg(st) >= top - 0.05).map(st => st.r));
        if (prevReps && topSet.r > prevReps) out.push({ ex: e.ex, kind: 'reps', text: `Most reps at ${show(topSet)}: ${topSet.r} (best before: ${prevReps})` });
        continue;
      }
      const best = Math.max(...e.sets.map(st => st.r));
      const prevBest = Math.max(0, ...prev.filter(st => st.w === 0).map(st => st.r));
      if (prevBest && best > prevBest) out.push({ ex: e.ex, kind: 'reps', text: `Most reps yet: ${best} (best before: ${prevBest})` });
    }
    return out;
  }

  /* How long a session took, in minutes, or null if unknown. */
  function sessionMinutes(s) {
    if (s.type === 'home' || s.offApp) return s.minutes || null;
    if (!s.startedAt || !s.finishedAt || s.finishedAt <= s.startedAt) return null;
    const m = Math.round((s.finishedAt - s.startedAt) / 60000);
    return m >= 1 && m < 360 ? m : null;
  }

  /* ---------- Block / review ---------- */
  function blockWeek(state, today) {
    today = today || isoDay();
    return Math.max(1, Math.floor(daysBetween(state.blockStart, today) / 7) + 1);
  }

  function reviewDue(state, today) {
    today = today || isoDay();
    if (blockWeek(state, today) <= BLOCK_WEEKS) return false;
    if (state.reviewSnoozeUntil && today < state.reviewSnoozeUntil) return false;
    return true;
  }

  function advanceBlock(state, today) {
    today = today || isoDay();
    if (state.block < 3) state.block += 1;
    state.blockStart = today;
    state.reviewSnoozeUntil = null;
  }

  function snoozeReview(state, days, today) {
    today = today || isoDay();
    const d = new Date(today + 'T12:00:00');
    d.setDate(d.getDate() + (days || 7));
    state.reviewSnoozeUntil = isoDay(d);
  }

  function gymVisits(state) { return state.sessions.filter(s => s.type === 'gym'); }

  function upcoming(state, count) {
    const out = [];
    for (let i = 0; i < count; i++) out.push((state.next + i) % WORKOUTS.length);
    return out;
  }

  const api = {
    STORE_KEY, SCHEMA, EX, SWAPS, WORKOUTS, FINISHER, BLOCKS, NORMAL_RANGE, ISO_RANGE, SETS, BLOCK_WEEKS, REST,
    isoDay, daysBetween, uid, parseNum, validWeight, validReps, fmtKg,
    LB, UNIT_KINDS, unitKind, unitOfKind, kindUnit, unitFor, convertW, setUnit, wIn, setKg,
    freshState, sanitizeState, plannedSlots, rangeFor, restFor, findSlot, groupsFor, groupOf, restAfter,
    startSession, finishSession, addHome, logPast, deleteSession,
    history, lastResult, suggest, nextWeight, bestsIn, sessionMinutes,
    blockWeek, reviewDue, advanceBlock, snoozeReview, gymVisits, upcoming
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PP = api;
})(typeof self !== 'undefined' ? self : this);
