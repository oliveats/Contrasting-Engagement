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



let bgColor = `hsl(${hue}, ${saturation}%, ${brightness}%)`
