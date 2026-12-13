const CONFIG = {
  HUES: {amber: 35, sage: 145, slate: 210, violet: 240},
  MODE: {light: 95, dark: 12},
  CARDOFF: {light: 4, dark: 6},
  PENALTY: 1500,
  SPEEDX: 1.15,
  CONTRASTMAX: 21,
  CONTRASTSTART: 9.5,
  CONTRASTMIN: 4.5,
};

// I added Jquery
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

var generalColor = $('body')

function lightAmber() {
  $('.amber').css('background-color', 'hsl(35, 100%, 95%)');
  $('.amber').css('color', 'hsl(35, 100%, 8.64%)')
}

function darkAmber() {
  $('.amber').css('background-color', 'hsl(35, 100%, 12%)');
  $('.amber').css('color', 'hsl(35, 100%, 100%)');
}

