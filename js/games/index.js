// Koppelt een speltype aan de module die het op het scherm zet.
// Elke module exporteert mount(element, puzzel, api).
// api: { loadState, saveState, tryKey(oplossing) → Promise<boolean>, solvedReward, showReward }

const loaders = {
  murdoku: () => import('./murdoku.js'),
  rebus: () => import('./rebus.js'),
  morse: () => import('./morse.js'),
  quiz: () => import('./quiz.js'),
};

export async function loadGame(type) {
  const load = loaders[type];
  if (!load) throw new Error(`Onbekend speltype: ${type}`);
  return load();
}
