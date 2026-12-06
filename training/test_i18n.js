// Checks that every interface string exists in English, Hindi and Hinglish with the same {placeholders}.
// Run:  node training/test_i18n.js
global.self = global; require('../js/i18n.js'); const I = NS.i18n; let bad = 0;
const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
for (const k of I.keys) {
  const v = ['en', 'hi', 'hg'].map(l => { I.lang = l; return I.t(k); });
  if (v.some(x => !x || !x.trim())) { bad++; console.log('MISSING', k); }
  else if (new Set(v.map(ph)).size !== 1) { bad++; console.log('PLACEHOLDERS DIFFER', k); }
}
const hindiWithDevanagari = I.keys.filter(k => { I.lang = 'hi'; return /[ऀ-ॿ]/.test(I.t(k)); }).length;
console.log(`i18n: ${I.keys.length} strings x 3 languages, ${bad} problems, ${hindiWithDevanagari} Hindi strings in Devanagari`); process.exit(bad ? 1 : 0);
