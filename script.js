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

function calcPenalty(r, isCorrect) {
  return isCorrect ? r : r + CONFIG.PENALTY;
}




let bgColor = `hsl(${hue}, ${saturation}%, ${brightness}%)`;

let cardL = brightness + (mode === "light" ? CONFIG.CARDOFF.light : CONFIG.CARDOFF.dark);
let cardColor = `hsl(${hue}, ${saturation}%, ${cardL}%)`;

let textL = findTextLightness(hue, saturation, cardL, hue, 10, contrast, mode);
let textColor = `hsl(${hue}, 10%, ${textL}%)`;

let accentH = (hue + 35) % 360;
let accentL = mode === "light" ? 44 : 62;
let accentColor = `hsl(${accentH}, 72%, ${accentL}%)`;
