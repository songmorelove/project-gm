// Date/number locale for presentation only. The language switch sets it; tests and
// server code keep the English default. Thai uses the Gregorian calendar so dates
// match the season labels (2026/27) and the official English documents.
let current='en-GB';
/** @param {'en'|'th'} lang */
export const setDisplayLocale=lang=>{current=lang==='th'?'th-TH-u-ca-gregory':'en-GB';};
export const displayLocale=()=>current;
