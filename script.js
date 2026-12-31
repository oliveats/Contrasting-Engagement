const CONFIG = {
  SHEET_URL: "https://script.google.com/macros/s/AKfycbyDF4qQ3dJQ9q6CCocQifUKW2E-yw-I0cnKnP2sS83EkCl9bKiFYyilFISVpSW-HUlF/exec",
  HUES: { amber: 35, sage: 145, slate: 210, violet: 240 },
  MODE: { light: 78, neutral: 45, dark: 12, start: 91 },
  CARDOFF: { light: 4, neutral: 5, dark: 6, start: 3 },
  PENALTY: 1500,
  SPEEDX: 1.15,
  BASE_CONTRAST: 11,
  BASE_SATURATION: 50,       // used during hue testing
  SATURATIONS: [25, 50, 75],
  MODE_REPEATS: 3,           // trials each for light and dark
  HUE_REPEATS: 3,            // trials per color in the first hue round
  CONTRAST_TRIALS: 9,
  SATURATION_REPEATS: 3,     // trials per saturation level
  CONTRASTMAX: 21,
  CONTRASTSTART: 11,
  CONTRASTMIN: 7,
  SHIFTEDOFF: 120,
  VALIDATION_REPEATS: 3,
  RECHECK_TRIALS: 4          // contrast recheck after saturation
};

const state = {
  scutoff: null,
  winningmode: null,
  winninghue: null,
  winningcontrast: CONFIG.CONTRASTSTART,
  winningsaturation: null,
  stepDown: 1.0,
  stepUp: 0.5,
  lastDir: null,
  streak: 0,
  results: [],
};

/* ---------- helpers ---------- */

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

function mean(values) {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function shuffle(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const colorPosition = new Map();

function nextPosition ({ phase, mode, hue, saturation, contrast, condition }) {
  const colorKey = phase === "contrast" || phase === "recheck"
    ? `${mode}|${hue}|${saturation}|contrast`
    : phase === "validation"
      ? `validation|${condition}`
      : `${phase}|${mode}|${hue}|${saturation}|contrast`;
  let entry = colorPosition.get(colorKey);

  if (!entry) {
    entry = { queue: [], nextMajorityRow: shuffle([0, 3])[0] };
    colorPosition.set(colorKey, entry);
  }

  if (entry.queue.length === 0) {
    const cols = shuffle([0, 1, 2]);
    const majority = entry.nextMajorityRow;
    const minority = majority === 0 ? 3 : 0;
    const rowOffsets = shuffle([majority, majority, minority]);

    entry.queue = cols.map((col, idx) => col + rowOffsets[idx]);
    entry.nextMajorityRow = minority;
  }

  return entry.queue.shift();
}


function repeat(items, times) {
  return shuffle(items.flatMap((item) => Array(times).fill(item)));
}

function calcPenalty(r, isCorrect) {
  return isCorrect ? r : r + CONFIG.PENALTY;
}

// Returns the key whose trials have the lowest median p
function bestBy(trials, key) {
  const groups = new Map();
  trials.forEach((t) => {
    if (!groups.has(t[key])) groups.set(t[key], []);
    groups.get(t[key]).push(t.p);
  });
    return shuffle([...groups])
    .sort((a, b) => median(a[1]) - median(b[1]) || mean(a[1]) - mean(b[1]))[0][0];
}

/* ---------- color ---------- */

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const table = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
  return table[Math.floor(h / 60)].map((v) => Math.round((v + m) * 255));
}

function getRelativeLuminance(h, s, l) {
  const [r, g, b] = hslToRgb(h, s, l).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(hsl1, hsl2) {
  const a = getRelativeLuminance(...hsl1);
  const b = getRelativeLuminance(...hsl2);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Binary search for the text lightness closest to the target ratio.
// If the target is impossible, returns pure black (light) or white (dark).
function findTextLightness(hue, sat, cardL, target, mode) {
  const textS = sat === 0 ? 0 : 10;
  let near = cardL;
  const darkText = mode === "light" || mode === "start";
  let far = darkText ? 0 : 100;
  for (let i = 0; i < 20; i++) {
    const mid = (near + far) / 2;
    if (getContrastRatio([hue, sat, cardL], [hue, textS, mid]) >= target) far = mid;
    else near = mid;
  }
  return far;
}

function buildPalette({ mode, hue, saturation, contrast }) {
  const bgL = CONFIG.MODE[mode];
  const cardL = bgL + CONFIG.CARDOFF[mode];
  // Round away from the card color so the ratio never drops below the target
  const darkText = mode === "light" || mode === "start";
  const round = darkText ? Math.floor : Math.ceil;
  const textL = round(findTextLightness(hue, saturation, cardL, contrast, mode) * 100) / 100;
  const borderL = mode === "light" ? 58 : mode === "neutral" || mode === "start" ? 65 : 35;
  return {
    bg: `hsl(${hue}, ${saturation}%, ${bgL}%)`,
    card: `hsl(${hue}, ${saturation}%, ${cardL}%)`,
    text: `hsl(${hue}, ${saturation === 0 ? 0 : 10}%, ${textL}%)`,
    panel: `hsl(${hue}, ${saturation}%, ${cardL + 5}%)`,
    border: `hsl(${hue}, ${Math.min(saturation, 20)}%, ${borderL}%)`,
    accent: `hsl(${(hue + 35) % 360}, 72%, ${darkText ? 44 : 62}%)`,
    actualContrast: getContrastRatio([hue, saturation, cardL], [hue, saturation === 0 ? 0 : 10, textL]),
  };
}


function colorName(hue) {
  hue = ((hue % 360) + 360) % 360;
  const names = [[25, "Red-Orange"], [45, "Amber"], [65, "Gold"], [135, "Green"],
    [160, "Sage"], [185, "Teal"], [200, "Cyan"], [225, "Slate Blue"],
    [250, "Indigo"], [360, "Violet"]];
  return (names.find(([limit]) => hue < limit) ?? [360, "Violet"])[1];
}

// "hsl(210, 50%, 12%)" -> "#0f1f2e"
function toHex(hsl) {
  const [h, s, l] = hsl.match(/[\d.eE+-]+/g).map(Number);
  return "#" + hslToRgb(h, s, l).map((v) => v.toString(16).padStart(2, "0")).join("");
}

/* ---------- contrast staircase ---------- */

function updateStaircase(isCorrect, r) {
  if (isCorrect && r <= state.scutoff) {
    state.streak++;
    if (state.streak === 2) {
      if (state.lastDir === "up") {
        state.stepUp *= 0.75;
        state.stepDown *= 0.75;
      }
      state.winningcontrast -= state.stepDown;
      state.lastDir = "down";
      state.streak = 0;
    }
  } else {
    if (state.lastDir === "down") {
      state.stepUp *= 0.75;
      state.stepDown *= 0.75;
    }
    state.streak = 0;
    state.winningcontrast += state.stepUp;
    state.lastDir = "up";
  }
  state.winningcontrast = Math.min(CONFIG.CONTRASTMAX,
    Math.max(CONFIG.CONTRASTMIN, state.winningcontrast));
}


/* ---------- the test, in order ---------- */

// Each "yield" is one question: it hands out the colors and receives the result.
function* calibration() {
  const base = () => ({
    mode: state.winningmode,
    hue: state.winninghue,
    saturation: CONFIG.BASE_SATURATION,
    contrast: CONFIG.BASE_CONTRAST,
  });

  function* block(phase, settingsList) {
    const trials = [];
    for (const settings of settingsList) {
      trials.push(yield { phase, ...settings });
    }
    return trials;
  }

  // Warm-up (Q1-3), unscored, neutral background
  yield* block("warmup", Array(9).fill(
    { mode: "start", hue: 220, saturation: 13, contrast: 7 }));  // background #E5E7EB


  // Light/Dark (Q4-13): same number of trials each, in random order
  const modeTrials = yield* block("mode",
    repeat(["light", "dark"], CONFIG.MODE_REPEATS).map((mode) =>
      ({ mode, hue: 0, saturation: 0, contrast: CONFIG.BASE_CONTRAST })));
  state.winningmode = bestBy(modeTrials, "mode");
  state.scutoff = CONFIG.SPEEDX * median(modeTrials.map((t) => t.r));

  // Quadrant (Q14-33)
  const quadrant = yield* block("quadrant",
    repeat(Object.values(CONFIG.HUES), CONFIG.HUE_REPEATS).map((hue) => ({ ...base(), hue })));
  state.winninghue = bestBy(quadrant, "hue");

  // Tuning I (Q34-39) and II (Q40-45): winner's earlier trials stay in the comparison
  let previous = quadrant.filter((t) => t.hue === state.winninghue);
  for (const [phase, offset] of [["tuning1", 15], ["tuning2", 7.5]]) {
    const center = state.winninghue;
    const hues = [-offset, offset].map((d) => (center + d + 360) % 360);
    const trials = yield* block(phase,
      repeat(hues, 3).map((hue) => ({ ...base(), hue })));
    const pool = [...previous, ...trials];
    state.winninghue = bestBy(pool, "hue");
    previous = pool.filter((t) => t.hue === state.winninghue);
  }

  // Contrast (Q46-53): adaptive, so settings are read fresh every trial
  for (let i = 0; i < CONFIG.CONTRAST_TRIALS; i++) {
    const t = yield { phase: "contrast", ...base(), contrast: state.winningcontrast };
    updateStaircase(t.correct, t.r);
  }

  // Saturation (Q54-59)
  const satTrials = yield* block("saturation",
    repeat(CONFIG.SATURATIONS, CONFIG.SATURATION_REPEATS).map((saturation) =>
      ({ ...base(), saturation, contrast: state.winningcontrast })));
  state.winningsaturation = bestBy(satTrials, "saturation");

  // Recheck contrast using the winning saturation
  const final = () => ({ ...base(), saturation: state.winningsaturation,
    contrast: state.winningcontrast });
  Object.assign(state, { stepDown: 1.0, stepUp: 0.5, lastDir: null, streak: 0 });
  for (let i = 0; i < CONFIG.RECHECK_TRIALS; i++) {
    // Start from a ratio this color can actually show
    state.winningcontrast = Math.max(CONFIG.CONTRASTMIN,
      Math.min(state.winningcontrast, buildPalette(final()).actualContrast));
    const t = yield { phase: "recheck", ...final() };
    updateStaircase(t.correct, t.r);
  }

    // Validation: light, dark, final palette, and shifted, 3 each, random order with neutral buffer between sets
  const gray = { hue: 0, saturation: 0, contrast: CONFIG.BASE_CONTRAST };
  const bufferPalette = { mode: "neutral", hue: 220, saturation: 10, contrast: 7 };
  const shiftedHue = (state.winninghue + CONFIG.SHIFTEDOFF) % 360;
  const conditions = {
    light: { mode: "light", ...gray },
    dark: { mode: "dark", ...gray },
    palette: { ...base(), saturation: state.winningsaturation, contrast: state.winningcontrast },
    shifted: { ...base(), hue: shiftedHue, saturation: state.winningsaturation, contrast: state.winningcontrast },
  };

  // Use a ratio both colors can show, so only the hue differs
  const matched = Math.min(buildPalette(conditions.palette).actualContrast,
    buildPalette(conditions.shifted).actualContrast);
  conditions.palette.contrast = conditions.shifted.contrast = matched;

  const order = shuffle(["light", "dark", "palette", "shifted"]);

  const validationTrials = order.flatMap((condition, idx) => {
    const blockTrials = Array(CONFIG.VALIDATION_REPEATS).fill(null).map(() => ({
      condition,
      ...conditions[condition],
    }));
    if (idx < order.length - 1) {
      blockTrials.push({ condition: "buffer", ...bufferPalette });
    }
    return blockTrials;
  });
  
  yield* block("validation", validationTrials);
}

/* ---------- saving ---------- */

// DATE-random number, e.g. 20261222-483920
function makeId() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `${date}-${Math.floor(100000 + Math.random() * 900000)}`;
}

function saveResults(summary) {
  const average = (trials) => trials.reduce((sum, t) => sum + t.p, 0) / trials.length;
  summary.avgBlackWhite = Math.round(average(
    state.results.filter((t) => t.phase === "mode")));
  summary.avgPreferred = Math.round(average(state.results.filter(
    (t) => !["warmup", "mode", "validation"].includes(t.phase) && t.hue === summary.hue)));
  ["light", "dark", "palette", "shifted"].forEach((condition) => {
    const times = state.results.filter((t) => t.condition === condition).map((t) => t.p);
    summary[`val_${condition}`] = Math.round(median(times));
  });
  const data = { id: makeId(), trials: state.results, summary };
  $(".question").append(`<p id="status">Saving...</p>
    <p id="keep-open"><small>Please don't close this page while your results are saving.</small></p>`);

  // "no-cors" sends the data, but the page cannot read Google's reply
  fetch(CONFIG.SHEET_URL, { method: "POST", mode: "no-cors", body: JSON.stringify(data), keepalive: true })
    .then(() => {
      $("#keep-open").remove();
      $("#status").text("Results sent. Thank you! Help us reach as many people as possible by sharing our link: tinyurl.com/colorpalette27")
    })
    .catch(() => {
      $("#status").text("Results could not be sent. Check the internet, then tap Retry.");
      $('<button type="button">Retry</button>').insertAfter("#status").on("click", function () {
        $(this).remove();
        $("#status").text("Saving...");
        fetch(CONFIG.SHEET_URL, { method: "POST", mode: "no-cors", body: JSON.stringify(data), keepalive: true })
          .then(() => {
            $("#keep-open").remove();
            $("#status").text("Results sent. Thank you!");
          })
          .catch(() => {
            $("#status").text("Still not sent. Please tell the researcher before closing this page.");
          });
      });
    });
}

/* ---------- page ---------- */

$(function () {
  const test = calibration();
  let current = test.next().value;
  let questionNumber = 1;
  let correctPosition;
  let startTime = null; // null = not accepting answers

  function applyColors(palette) {
    const root = document.documentElement.style;
    ["bg", "card", "panel", "border", "text", "accent"].forEach((k) => root.setProperty(`--${k}`, palette[k]));
  }

    function showQuestion() {
    startTime = null;
    const palette = buildPalette(current);
    current.actualContrast = palette.actualContrast;
    applyColors(palette);

    correctPosition = nextPosition(current);
    const chars = Array(6).fill("0");
    chars[correctPosition] = "O";
    $(".question-typed").html(chars.map((c) => `<span>${c}</span>`).join(""));
    $('input[name="answer"]').prop("checked", false).blur();


    // Start timing only once the new screen has actually been drawn
    requestAnimationFrame(() => requestAnimationFrame(() => {
      startTime = performance.now();
    }));
  }

  // "change" fires once per answer ("click" on the wrapper fired twice)
  $('input[name="answer"]').on("change", function () {
    if (startTime === null) {
      this.checked = false;
      return;
    }
    const r = performance.now() - startTime;
    startTime = null;

    const correct = Number(this.value) === correctPosition;
    const result = {
      question: questionNumber,
      ...current,
      correctPosition: correctPosition + 1,
      selectedPosition: Number(this.value) + 1,
      correct,
      r,
      p: calcPenalty(r, correct),
    };
    state.results.push(result);

    const next = test.next(result);
    if (next.done) return finish();
    current = next.value;
    questionNumber++;

    setTimeout(showQuestion, 300); // brief pause between questions
  });

  function finish() {
    const palette = buildPalette({
      mode: state.winningmode,
      hue: state.winninghue,
      saturation: state.winningsaturation ?? CONFIG.BASE_SATURATION,
      contrast: state.winningcontrast,
    });
    applyColors(palette);
    const saturation = state.winningsaturation ?? CONFIG.BASE_SATURATION;
    const themeLabel = state.winningmode[0].toUpperCase() + state.winningmode.slice(1);
    $("form").html(`
      <fieldset>
        <div class="question">
          <div class="question-typed">Your Color</div>
          <p>This is your generated color palette.</p>
          <p>Theme: ${themeLabel}<br>
             Color: ${colorName(state.winninghue)}<br>
             Card Color: ${toHex(palette.card)}<br>
             Saturation: ${saturation}%<br>
             Contrast Ratio: ${palette.actualContrast.toFixed(1)}:1</p>
          <p><small>Note: This is a short test, so the result may not be fully accurate.</small></p>
          <div id="feedback">
            <label class="field" for="satisfaction">Overall, how satisfied are you with the testing process?
              <select id="satisfaction">
                <option value="">Choose One</option>
                <option value="5">5 - Very Satisfied</option>
                <option value="4">4 - Satisfied</option>
                <option value="3">3 - Neutral</option>
                <option value="2">2 - Dissatisfied</option>
                <option value="1">1 - Very Dissatisfied</option>
              </select>
            </label>
            <fieldset class="vision">
              <legend>Vision Profile (check the box(es) that apply):</legend>
              <label><input type="checkbox" name="vision" value="lenses"> Glasses/Contacts</label>
              <label><input type="checkbox" name="vision" value="astigmatism"> Astigmatism</label>
              <label><input type="checkbox" name="vision" value="colorb"> Color Blindness</label>
              <label><input type="checkbox" name="vision" value="glare"> Light/Glare Sensitivity</label>
              <label><input type="checkbox" name="vision" value="na"> None/Prefer not to say</label>
              <label><input type="checkbox" name="vision" value="other"> Other, state in Comments</label>
            </fieldset>
            <label class="field" for="comments">Comments (optional, please don't include any personal information):
              <textarea id="comments" rows="4" maxlength="500"></textarea>
            </label>
            <button type="button" id="send">Send Results</button>
          </div>
        </div>
      </fieldset>`);
        // inside finish()
    $('input[name="vision"]').on("change", function () {
      if (this.value === "na" && this.checked) {
        $('input[name="vision"]').not(this).prop("checked", false);
      } else if (this.checked) {
        $('input[name="vision"][value="na"]').prop("checked", false);
      }
    });

    const summary = {
      mode: state.winningmode,
      hue: state.winninghue,
      color: colorName(state.winninghue),
      cardHex: toHex(palette.card),
      saturation,
      actualContrast: palette.actualContrast,
      ageRange: state.ageRange,
      isTouch: navigator.maxTouchPoints > 0,
      screenWidth: window.innerWidth,
      screenHeight: window.innerHeight,
  };
    
    // Results are saved only after the feedback is filled in
    $("#send").on("click", function () {
      summary.satisfaction = Number($("#satisfaction").val());
      if (!summary.satisfaction) {
        $("#send-error").remove();
        $('<p id="send-error" role="alert">Choose a satisfaction rating.</p>').insertBefore(this);
        return;
      }
     
    const visionChecked = $('input[name="vision"]:checked')
      .map(function () { return this.value; })
      .get();
    if (visionChecked.length === 0) {
      $("#send-error").remove();
      $('<p id="send-error" role="alert">Check at least one vision option.</p>').insertBefore(this);
        return;
      }
      
    summary.comments = $("#comments").val().trim();
    summary.vision = visionChecked.join(", ");
    $("#feedback").remove();
    saveResults(summary);
    });
  }

  // Neutral colors for the start screen (same as the warm-up)
  applyColors(buildPalette(current));

  $("#start").on("click", function () {
    state.ageRange = $("#age-range").val();
    if (!state.ageRange) {
      $("#intro-error").text("Choose your age range to start.");
      return;
    }
    $("#intro").remove();
    $("form").prop("hidden", false);
    showQuestion();
  });
});
