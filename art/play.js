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
    const walk = limit((t - 2.35) / 3.95),
      stride = walk * Math.PI * 14,
      run = 1 - beat(5.99, 6.3);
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
    const jump = Math.sin(Math.PI * limit(pet / 0.65));
    const cx = -82 + 512 * (1 - (1 - walk) ** 1.1);
    place("visitor", cx, 504 - jump * 42, -jump * 6);
    move(
      "kitten",
      "translate(0 " + -3 * Math.abs(Math.sin(stride)) * run + ")",
    );
    for (let i = 0; i < 4; i++) {
      const phase = stride + [Math.PI, 0.55, 0, Math.PI + 0.55][i];
      const swing = Math.sin(phase) * 24 * run;
      move(
        "paw" + i,
        "translate(0 " +
          -Math.max(0, Math.cos(phase)) * 9 * run +
          ") rotate(" +
          swing +
          ")",
      );
    }
    const wag = Math.sin(clock * 3.2) * 21 + Math.sin(pet * 18) * jump * 20;
    path(
      "tail",
      "M-68 3C-120 7 " +
        (-94 + wag) +
        " -99 " +
        (-127 + wag) +
        " -81q-20 11-1 23",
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
    const sip = beat(5.05, 6.56) - beat(7.38, 8.6),
      notice = beat(8.85, 9.6),
      lift = beat(9.68, 10.97),
      happy = beat(11, 12.15);
    const cupX = 348 - 64 * sip,
      cupY = 428 - 143 * sip,
      cupRot = -13 * (beat(6.47, 7.05) - beat(7.3, 7.77));
    place("cup", cupX, cupY, cupRot);
    fade("vapor", (0.57 + 0.23 * Math.sin(clock * 3)) * (1 - sip));
    move(
      "vapor",
      "translate(" + Math.sin(clock * 3) * 3 + " " + ((-clock * 13) % 17) + ")",
    );
    const buzz =
      Math.sin(clock * 55) * 3 * (beat(8.65, 8.8) - beat(9.46, 9.64));
    const px = 447 - 67 * lift + buzz,
      py = 449 - 139 * lift;
    place("mobile", px, py, 80 - 66 * lift + buzz);
    fade("halo", beat(8.65, 8.8) * (0.75 + 0.18 * Math.sin(clock * 6)));
    fade("ping", beat(8.7, 8.86) - beat(9.4, 9.7));
    const reach = beat(8.85, 9.65);
    const hx = mix(cupX + 46, px + 12, reach),
      hy =
        mix(cupY + 1 + cupRot * 0.55, py + 24 * lift, reach) -
        14 * Math.sin(reach * Math.PI);
    const ex = 405 - 9 * sip + 16 * reach,
      ey = 413 - 32 * sip;
    const arm =
      "M377 359Q" +
      ex +
      " " +
      (ey + 8) +
      " " +
      ex +
      " " +
      ey +
      "L" +
      hx +
      " " +
      hy;
    path("arm", arm);
    path("forearm", arm);
    place("grip", hx, hy, 20 * sip - 16 * lift);
    move(
      "news",
      "translate(" +
        -21 * notice +
        " " +
        (33 * notice +
          2 * Math.sin(clock * 2) -
          6 * beat(3.6, 4.1) +
          6 * beat(4.26, 4.8)) +
        ") rotate(" +
        (-5 + 3 * sip - 9 * notice) +
        " 170 411)",
    );
    move(
      "head",
      "rotate(" +
        (-6 + 7 * sip + 14 * notice - 5 * happy + Math.sin(clock * 1.8) * 0.9) +
        " 275 279)",
    );
    move(
      "gaze",
      "translate(" +
        (-4 + 4 * sip + 9 * notice + Math.sin(clock * 5) * (1 - notice)) +
        " " +
        (3 - 2 * lift) +
        ")",
    );
    const eye =
      (idle ? Math.min(1, Math.abs((idle % 4.7) - 2.3) / 0.18) : 1) *
      blink(3.55) *
      blink(6.98, 0.5) *
      blink(9.52) *
      blink(12.35, 0.21);
    move("eyes", "translate(0 223) scale(1 " + eye + ") translate(0 -223)");
    path("smile", "M271 261q14 " + (4 + 11 * happy) + " 27 -1");
    const pop = beat(10.62, 11.04);
    by("message").setAttribute("pointer-events", pop > 0.8 ? "auto" : "none");
    fade("message", pop);
    place("message", 348, 96 + 17 * (1 - pop), 0, 0.91 + 0.09 * pop);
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
