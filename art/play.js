// The welcome is self-contained. No household, session or messaging access.
(() => {
  const by = (id) => document.getElementById(id);
  const stage = by("courtyard"),
    box = by("cinema");
  if (!stage) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const hi = () => document.documentElement.lang === "hi";
  const say = (en, h) => (hi() ? h : en);
  const move = (id, s) => by(id).setAttribute("transform", s);
  const fade = (id, a) => by(id).setAttribute("opacity", String(a));
  const path = (id, d) => by(id).setAttribute("d", d);
  const place = (id, x, y, angle = 0, scale = 1) =>
    move(
      id,
      "translate(" +
        x +
        " " +
        y +
        ") rotate(" +
        angle +
        ") scale(" +
        scale +
        ")",
    );
  const limit = (x) => Math.max(0, Math.min(x, 1));
  const smooth = (x) => x * x * (3 - 2 * x);
  const mix = (a, b, k) => a + (b - a) * k;
  let t = motion.matches ? 14 : 0,
    playing = !motion.matches,
    visible = false,
    frame = 0,
    previous = 0,
    replied = false,
    pet = 2,
    flight = 2,
    lastLabel = "";
  const motes = Array.from(stage.querySelectorAll("#motes circle"));
  const flowers = Array.from(stage.querySelectorAll("#confetti path"));
  let idle = 0,
    settled = false,
    petted = false;
  const chapters = [
    [
      "Welcome home.",
      "घर में आपका स्वागत है।",
      "Tap the doors to step inside.",
      "अंदर आने के लिए दरवाज़े छुएँ।",
    ],
    [
      "Meet Mishti.",
      "मिष्टी से मिलिए।",
      "She always gets here first. Tap her to say hello.",
      "सबसे पहले मिष्टी आती है। उसे प्यार से छुएँ।",
    ],
    [
      "Ma’s quiet moment.",
      "माँ की चाय का वक़्त।",
      "Chai, the morning paper and a little company.",
      "चाय, अख़बार और मिष्टी का साथ।",
    ],
    [
      "A message from Kabir.",
      "कबीर का संदेश।",
      "Even from afar, he keeps their evening chai date.",
      "बेटा दूर है, पर शाम की चाय साथ होती है।",
    ],
    [
      "Home, a little closer.",
      "घर, थोड़ा और पास।",
      "Pick a time, share a note and look after each other.",
      "साथ समय बिताएँ, संदेश लिखें और एक-दूसरे का ध्यान रखें।",
    ],
    [
      "Chai at six, then.",
      "तो फिर छह बजे चाय।",
      "A little love, all the way back to Kabir.",
      "माँ का प्यार कबीर तक पहुँच गया।",
    ],
  ];
  function labels() {
    const step = replied
      ? 5
      : t < 1.6
        ? 0
        : t < 5.6
          ? 1
          : t < 8.9
            ? 2
            : t < 12.1
              ? 3
              : 4;
    const key = [
      step,
      hi(),
      playing,
      settled,
      petted,
      t >= 14,
      t >= 10.9,
      t >= 4,
    ].join("/");
    if (key === lastLabel) return;
    lastLabel = key;
    const words = chapters[step];
    by("headline").textContent = words[hi() ? 1 : 0];
    by("promise").textContent = words[hi() ? 3 : 2];
    by("son").textContent = say("Kabir · Son", "कबीर · बेटा");
    by("lineA").textContent = say("Ma, chai at six?", "माँ, छह बजे चाय?");
    by("lineB").textContent = say("I’ll call you.", "फ़ोन करूँगा।");
    by("play").textContent =
      t >= 14
        ? say("↻ Replay", "↻ फिर देखें")
        : playing
          ? say("Ⅱ Pause", "Ⅱ रोकें")
          : say("▷ Play", "▷ चलाएँ");
    by("advance").textContent =
      t < 1.6 ? say("Open doors", "खोलें") : say("Skip", "आगे बढ़ें");
    by("advance").hidden = t >= 10.9;
    by("ambient").hidden = t < 14 || motion.matches;
    by("ambient").textContent = settled ? "▷" : "Ⅱ";
    by("ambient").setAttribute(
      "aria-label",
      settled
        ? say("Resume courtyard", "आँगन फिर चलाएँ")
        : say("Pause courtyard", "आँगन रोकें"),
    );
    by("reply").hidden = t < 10.9 || replied;
    by("reply").textContent = say("♥ Send love", "♥ प्यार भेजें");
    by("pet").hidden = t < 4;
    by("pet").textContent = petted
      ? say("♥ Mishti", "♥ मिष्टी")
      : say("Pet Mishti", "मिष्टी को प्यार दें");
    by("result").textContent = replied ? say("♥ Love sent", "♥ प्यार भेजा") : "";
    by("chai").hidden = t < 10.9;
    by("chai").textContent = say(
      "Plan the 6 pm call",
      "शाम छह बजे की कॉल तय करें",
    );
    by("sample").textContent = say(
      "Fictional family · No sign-in needed",
      "काल्पनिक परिवार · साइन इन की ज़रूरत नहीं",
    );
    by("narration").textContent = say(
      "Doors open onto a courtyard. Mishti walks past Ma, who sips chai and reads the paper. Her son Kabir writes, ‘Ma, chai at six? I’ll call you.’",
      "आँगन में मिष्टी आती है। माँ चाय पीते हुए अख़बार पढ़ती हैं। बेटा कबीर लिखता है, ‘माँ, छह बजे चाय? फ़ोन करूँगा।’",
    );
  }
  function draw() {
    const clock = t + idle;
    const beat = (start, end) => smooth(limit((t - start) / (end - start)));
    const open = beat(1.1, 3.4),
      width = Math.cos(open * 1.56);
    for (const [id, side] of [
      ["west", 1],
      ["east", -1],
    ]) {
      const x = side > 0 ? 23 : 577;
      move(
        id,
        "matrix(" +
          side * width +
          " " +
          0.15 * open +
          " 0 1 " +
          x +
          " " +
          -20 * open +
          ")",
      );
    }
    fade("doors", 1 - beat(3.18, 3.4));
    by("doors").setAttribute("pointer-events", t >= 3.4 ? "none" : "auto");
    // Dolly slowly toward the table after the doors clear.
    const zoom = 1 + 0.105 * beat(2.1, 8.9);
    move(
      "track",
      "translate(300 320) scale(" + zoom + ") translate(-300 -320)",
    );
    const walk = limit((t - 2.2) / 4.55),
      run = 1 - beat(6.19, 6.78);
    for (const [i, light] of motes.entries()) {
      const phi = clock * (0.5 + (i % 4) * 0.09) + i * 3;
      light.setAttribute(
        "transform",
        "translate(" +
          Math.sin(phi) * 29 +
          " " +
          Math.cos(phi * 0.74) * 58 +
          ")",
      );
      light.setAttribute("opacity", String(0.42 + 0.39 * Math.sin(phi * 2)));
    }
    const burst = Math.min(1, flight);
    for (const [i, petal] of flowers.entries()) {
      const angle = i * 2.4;
      const x = 415 + Math.sin(angle) * burst * 210;
      const y =
        204 - Math.cos(angle) * burst * 167 - 84 * burst + 175 * burst * burst;
      petal.setAttribute(
        "transform",
        "translate(" +
          x +
          " " +
          y +
          ") rotate(" +
          (angle * 50 + 360 * burst) +
          ")",
      );
    }
    fade("confetti", flight < 1 ? Math.sin(burst * Math.PI) : 0);
    // Stance travels backwards by precisely the distance covered by the
    // hips, keeping each planted foot still until the swing phase.
    const progress = walk < 0.8 ? walk / 0.9 : 1 - (1 - walk) ** 2 / 0.36;
    const distance = 520 * progress,
      cx = -82 + distance;
    const jump =
      4 * limit((pet - 0.11) / 0.47) * (1 - limit((pet - 0.11) / 0.47));
    const bob =
      Math.sin((distance * Math.PI) / 22) * 1.85 * run +
      Math.sin(clock * 2) * 0.75;
    const liftBody = jump * 27;
    place("visitor", cx, 505);
    place("contact", 0, 0, 0, 1);
    place("kitten", 0, bob - liftBody, -2 * jump);
    for (let i = 0; i < 4; i++) {
      const back = i % 2 === 0,
        hip = (back ? -57 : 7) + (i < 2 ? 5 : -4);
      const phase = (distance / 89 + [0, 0.71, 0.5, 0.21][i]) % 1;
      const swing = limit((phase - 0.61) / 0.39);
      const tx =
        hip + (back ? -4 : 3) + run * 89 * (0.305 - phase + smooth(swing));
      const ty =
        40 -
        run * 15 * Math.sin(Math.PI * swing) -
        jump * (back ? 18 : 32) -
        (i < 2 ? 3 : 0);
      const y = bob - liftBody - 5,
        mid = (y + ty) * 0.5;
      const bend = back ? 12 : -5;
      const knee = hip * 0.62 + tx * 0.38 + bend;
      const hock = hip * 0.3 + tx * 0.7 - bend * 0.52;
      path(
        "paw" + i,
        "M" +
          (hip - 11) +
          " " +
          y +
          " Q" +
          (knee - 9) +
          " " +
          mid +
          " " +
          (hock - 5) +
          " " +
          (ty - 12) +
          " L" +
          (tx - 5) +
          " " +
          (ty + 3) +
          "h10L" +
          (hock + 5) +
          " " +
          (ty - 12) +
          " Q" +
          (knee + 8) +
          " " +
          mid +
          " " +
          (hip + 12) +
          " " +
          y +
          "Z",
      );
      place("toe" + i, tx, ty, -12 * Math.sin(swing * Math.PI));
    }
    const wag = Math.sin(clock * 2.7) * 22 + Math.sin(pet * 15) * jump * 18;
    path(
      "tail",
      "M-66 " +
        (bob - liftBody - 12) +
        "C-117 " +
        (bob - liftBody - 11) +
        " " +
        (-96 + wag * 0.55) +
        " -89 " +
        (-126 + wag) +
        " -74q-11 6-8 15",
    );
    const blink = (at, d = 0.15) =>
      Math.max(0.05, 1 - Math.max(0, 1 - Math.abs(t - at) / d));
    move(
      "catHead",
      "rotate(" +
        (-11 * beat(8.7, 9.3) + 9 * beat(11.5, 12.4) + jump * 13) +
        " 18 -12)",
    );
    move(
      "catEyes",
      "translate(0 -38) scale(1 " +
        Math.max(
          0.06,
          blink(7.4) *
            blink(12.8) *
            (idle ? Math.min(1, Math.abs((idle % 4) - 1) / 0.2) : 1) -
            jump,
        ) +
        ") translate(0 38)",
    );
    const sip = beat(4.72, 6.52) - beat(7.32, 8.8);
    const sipTilt = beat(6.44, 7.14) - beat(7.26, 7.9);
    const notice = beat(8.94, 9.84),
      lift = beat(9.87, 11.08),
      happy = beat(11.2, 12.8);
    const cupX = 348 - 60 * sip + 13 * Math.sin(Math.PI * sip);
    const cupY = 428 - 151 * sip - 3 * sipTilt,
      cupRot = -12 * sipTilt;
    place("cup", cupX, cupY, cupRot);
    fade("vapor", (0.58 + 0.15 * Math.sin(clock * 3)) * (1 - sip));
    move(
      "vapor",
      "translate(" +
        Math.sin(clock * 2) * 4 +
        " " +
        4 * Math.sin(clock * 1.7) +
        ")",
    );
    const buzz =
      Math.sin(clock * 54) * 1.6 * (beat(8.79, 8.93) - beat(9.24, 9.49));
    const px = 450 - 69 * lift + 10 * Math.sin(lift * Math.PI) + buzz,
      py = 403 - 98 * lift - 14 * Math.sin(lift * Math.PI),
      pr = -3 + 17 * lift + buzz;
    place("mobile", px, py, pr);
    fade("halo", beat(8.76, 8.93) * (0.58 + 0.05 * Math.sin(clock * 3)));
    fade("ping", beat(8.78, 8.97) - beat(9.38, 9.61));
    // Local contact points on the cup handle and the phone's lower edge.
    const reach = beat(9.1, 9.84);
    const rad = Math.PI / 180;
    const hx = mix(
      cupX + 48 * Math.cos(cupRot * rad),
      px + 25 * Math.cos(pr * rad) - 16 * Math.sin(pr * rad),
      reach,
    );
    const hy =
      mix(
        cupY + 48 * Math.sin(cupRot * rad),
        py + 25 * Math.sin(pr * rad) + 16 * Math.cos(pr * rad),
        reach,
      ) -
      25 * Math.sin(Math.PI * reach);
    const wristAngle = mix(-57 + sip * 89 + cupRot, pr - 32, reach);
    const wx = hx - 18 * Math.sin(wristAngle * rad),
      wy = hy + 18 * Math.cos(wristAngle * rad);
    const ex = 416 - 23 * sip + 10 * reach,
      ey = 434 - 59 * sip - 10 * lift;
    const arm =
      "M374 353Q" +
      (ex + 18) +
      " " +
      (ey - 5) +
      " " +
      ex +
      " " +
      ey +
      "L" +
      wx +
      " " +
      wy;
    path("arm", arm);
    path("forearm", arm);
    place("grip", hx, hy, wristAngle);
    const pageDown = beat(8.97, 10.3);
    const nx = -7 * pageDown - 9 * sip,
      ny =
        18 * pageDown +
        Math.sin(clock * 1.65) * 1.8 -
        5 * beat(3.3, 4.05) +
        5 * beat(4.15, 4.7);
    const nr = -3 + 2 * sip - 4 * pageDown;
    move("news", "translate(" + nx + " " + ny + ") rotate(" + nr + " 170 411)");
    path(
      "leftArm",
      "M194 353Q127 472 " +
        (nx + 95) +
        " " +
        (ny + 410 - 75 * Math.sin(nr * rad)),
    );
    const tilt =
      -4 + 4 * sip + 11 * notice - 4 * happy + 0.48 * Math.sin(clock * 1.6);
    move(
      "head",
      "translate(" +
        (-3 * sip + 6 * notice) +
        " " +
        1.2 * Math.sin(clock * 1.6) +
        ") rotate(" +
        tilt +
        " 275 279)",
    );
    const scan = (Math.sin(t * 2.4) * 1.4 - 2.4) * (1 - sip) * (1 - notice);
    for (const pupil of stage.querySelectorAll(".pupil"))
      pupil.setAttribute(
        "transform",
        "translate(" +
          (scan + 3.3 * beat(8.81, 9.08)) +
          " " +
          (2.15 - lift) +
          ")",
      );
    const eye =
      (idle ? Math.min(1, Math.abs((idle % 4.7) - 2.3) / 0.13) : 1) *
      blink(3.55) *
      blink(6.98, 0.46) *
      blink(9.52) *
      blink(12.35, 0.17);
    move("eyes", "translate(0 213) scale(1 " + eye + ") translate(0 -213)");
    fade("lids", 1 - eye);
    path(
      "smile",
      "M271 " + (253 - 3 * happy) + "q14 " + (3 + 7 * happy) + " 30 -1",
    );
    const pop = beat(10.62, 11.04);
    by("message").setAttribute("pointer-events", pop > 0.8 ? "auto" : "none");
    fade("message", pop);
    place("message", 357, 74 + 17 * (1 - pop), 0, 0.91 + 0.09 * pop);
    fade("hearts", flight < 1 ? Math.sin(flight * Math.PI) : 0);
    place(
      "hearts",
      379 + 48 * limit(flight),
      307 - 169 * limit(flight),
      -12 + 25 * limit(flight),
      0.7 + limit(flight),
    );
    fade("affection", pet < 1 ? Math.sin(pet * Math.PI) : 0);
    place(
      "affection",
      cx + 17,
      411 - 65 * limit(pet),
      0,
      0.8 + limit(pet) * 0.6,
    );
    for (const lamp of stage.querySelectorAll(".sway"))
      lamp.setAttribute(
        "transform",
        "rotate(" + Math.sin(clock * 1.8) * 2 + " 387 -78)",
      );
    for (const bulbs of stage.querySelectorAll(".bulbs"))
      bulbs.setAttribute("opacity", 0.85 + 0.15 * Math.sin(clock * 2.5));
    labels();
  }
  function moving() {
    return t >= 14 && !settled && !motion.matches;
  }
  function request() {
    if (
      !frame &&
      visible &&
      !document.hidden &&
      (playing || moving() || pet < 1 || flight < 1)
    )
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (
      moving() &&
      previous &&
      now - previous < 40 &&
      pet >= 1 &&
      flight >= 1
    ) {
      request();
      return;
    }
    const dt = previous ? Math.min(0.08, (now - previous) / 1000) : 0;
    previous = now;
    if (moving()) idle += dt;
    if (playing) t = Math.min(14, t + dt);
    if (t >= 14) playing = false;
    pet += dt;
    flight += dt;
    draw();
    request();
  }
  function change(time, run) {
    if (time === 0) {
      idle = 0;
      petted = false;
      settled = false;
    }
    t = time;
    playing = run;
    previous = 0;
    if (t < 10.9) {
      replied = false;
      flight = 2;
    }
    pet = 2;
    draw();
    request();
  }
  by("ambient").onclick = () => {
    settled = !settled;
    previous = 0;
    draw();
    request();
  };
  by("play").onclick = () => (t >= 14 ? change(0, true) : change(t, !playing));
  by("advance").onclick = () =>
    t < 1.6 ? change(1.62, true) : change(14, false);
  function strokeCat() {
    if (t < 4) return;
    petted = true;
    pet = motion.matches ? 2 : 0;
    previous = 0;
    draw();
    request();
  }
  by("pet").onclick = strokeCat;
  by("visitor").addEventListener("click", strokeCat);
  by("doors").addEventListener("click", () => {
    if (t < 3.3) change(Math.max(1.62, t), true);
  });
  function love() {
    if (t < 10.9 || replied) return;
    replied = true;
    flight = motion.matches ? 2 : 0;
    previous = 0;
    draw();
    request();
  }
  by("reply").onclick = love;
  by("message").addEventListener("click", love);
  new MutationObserver(() => {
    lastLabel = "";
    labels();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previous = 0;
    request();
  }).observe(box);
  document.addEventListener("visibilitychange", () => {
    previous = 0;
    request();
  });
  motion.addEventListener("change", () => change(14, false));
  draw();
})();
