const CONFIG = {
  HUES: {amber: 35, sage: 145, slate: 210, violet: 240},
  MODE: {light: 78, dark: 12},
  CARDOFF: {light: 4, dark: 6},
  PENALTY: 1500,
  SPEEDX: 1.15,
  CONTRASTMAX: 21,
  CONTRASTSTART: 9.5,
  CONTRASTMIN: 4.5,
};

const state = {
  startTime: 0,
  scutoff: null,
  winningmode: null,
  winninghue: null,
  winningcontrast: 9.5,
  winningsaturation: null,
  stepDown: 2.0,
  stepUp: 1.0,
  streak: 0,
  results: [],
};

let questionNumber = 1

function calcPenalty(r, isCorrect) {
  return isCorrect ? r : r + CONFIG.PENALTY;
}


function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r = 0, g = 0, b = 0;

  if (h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  return [
    Math.round((r + m) * 255) || 0,
    Math.round((g + m) * 255) || 0,
    Math.round((b + m) * 255) || 0,
  ];
}

function getRelativeLuminance(h, s, l) {
  const [r, g, b] = hslToRgb(h, s, l).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;

  function getContrastRatio(hsl1, hsl2) {
  const lum1 = getRelativeLuminance(...hsl1);
  const lum2 = getRelativeLuminance(...hsl2);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
  }}

let bgColor = `hsl(${hue}, ${saturation}%, ${brightness}%)`;

let cardL = brightness + (mode === "light" ? CONFIG.CARDOFF.light : CONFIG.CARDOFF.dark);

let cardColor = `hsl(${hue}, ${saturation}%, ${cardL}%)`;

let textL = findTextLightness(hue, saturation, cardL, hue, 10, contrast, mode);

let textColor = `hsl(${hue}, 10%, ${textL}%)`;

let accentH = (hue + 35) % 360;
let accentL = mode === "light" ? 44 : 62;
let accentColor = `hsl(${accentH}, 72%, ${accentL}%)`;

var button = $('.input-radio');
button.on('click', questionAnswered);

function questionAnswered() {
  updateqQuestionNumber();
  updateColors();
  startStopwatch();
}

function updateqQuestionNumber() {
  questionNumber = questionNumber + 1;
  newQuestion(questionNumber);
}

function updateColors() {
  $('.question-typed').css('background-color', cardColor);
  $('body').css('background-color', bgColor);
  $('body').css('color', textColor);
  $('input[type="radio"] + label').css('background-color', cardColor);
  $('input[type="radio"] + label').css('border', '2px solid ' 
  + cardColor)
  $('input[type="radio"]:checked + label').css('background-color', accentColor)
  $('fieldset').css('background-color', cardColor)
}
