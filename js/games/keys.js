// Per speltype: hoe een oplossing wordt genormaliseerd (voor de sleutel) en
// gecontroleerd. Geen pagina-code hier, zodat tools/build.mjs dit ook kan laden.
// Nieuw speltype? Voeg hier een regel toe én in js/games/index.js.

import * as murdoku from './murdoku-logic.js';
import * as rebus from './rebus-logic.js';
import * as morse from './morse-logic.js';
import * as quiz from './quiz-logic.js';

export const games = {
  murdoku: { normalize: murdoku.normalize, validate: murdoku.validate, valueOf: murdoku.valueOf, summary: murdoku.summary },
  rebus: { normalize: rebus.normalize, validate: rebus.validate, valueOf: rebus.valueOf, summary: rebus.summary },
  morse: { normalize: morse.normalize, validate: morse.validate, valueOf: morse.valueOf, summary: morse.summary },
  quiz: { normalize: quiz.normalize, validate: quiz.validate, valueOf: quiz.valueOf, summary: quiz.summary },
};
