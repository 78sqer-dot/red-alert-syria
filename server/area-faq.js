// Short, data-backed FAQ for one governorate page. Every number and time comes from the same statistics the page
// already shows (store log + active alerts); nothing is written by hand and nothing is estimated. If a window has no
// events, the answer says so instead of inventing one.
import { ALERT_TYPES } from '../shared/types.js';

const label = (k, lang) => { const t = ALERT_TYPES[k]; return t ? (lang === 'en' ? t.en : t.ar) : k; };
const digits = (x, lang) => (lang === 'ar' ? String(x).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) : String(x));

// Arabic counts: 1 and 2 have their own form, 3–10 take the plural, 11+ go back to the singular.
const arAlerts = (n) => {
  if (n === 1) return 'تنبيه واحد';
  if (n === 2) return 'تنبيهان';
  if (n >= 3 && n <= 10) return `${digits(n, 'ar')} تنبيهات`;
  return `${digits(n, 'ar')} تنبيه`;
};
const enAlerts = (n) => `${n} alert${n === 1 ? '' : 's'}`;
// after "من أصل" the noun is genitive: تنبيهين, not تنبيهان
const arAlertsGen = (n) => {
  if (n === 1) return 'تنبيه واحد';
  if (n === 2) return 'تنبيهين';
  if (n >= 3 && n <= 10) return `${digits(n, 'ar')} تنبيهات`;
  return `${digits(n, 'ar')} تنبيه`;
};const arActive = (n) => {
  if (n === 1) return 'تنبيه واحد نشط';
  if (n === 2) return 'تنبيهان نشطان';
  return `${digits(n, 'ar')} تنبيهات نشطة`;
};

/**
 * @param {{area:object,name:string,govName:string,s:object,lang:'ar'|'en',when:(ms:number)=>string,channel:string}} ctx
 * @returns {{q:string,a:string}[]}
 */
export function areaFaq({ area, name, govName, s, lang, when, channel }) {
  const en = lang === 'en';
  const place = en
    ? (area.kind === 'city' ? `${name}, ${govName} governorate` : `${name} governorate`)
    : (area.kind === 'city' ? `${name} بمحافظة ${govName}` : name);
  const at = en ? `in ${place}` : `ب${place}`;
  const out = [];

  // 1. active right now
  const act = s.active.length;
  out.push({
    q: en ? `Are there any active alerts ${at} right now?` : `هل في تنبيه نشط ${at} هلق؟`,
    a: act
      ? (en ? `Yes — ${enAlerts(act)} active on the live map right now.` : `إي، ${arActive(act)} على الخريطة المباشرة هلق.`)
      : (en ? 'No alert is active there at this moment. The map shows one the second something is reported.' : 'لا، ما في تنبيه نشط بهاد اللحظة. أول ما ينبلّغ عن شي بيظهر عالخريطة.'),
  });

  // 2. how many in the last 24 hours
  out.push({
    q: en ? `How many alerts were recorded ${at} in the last 24 hours?` : `كم تنبيه انسجّل ${at} بآخر ٢٤ ساعة؟`,
    a: s.d1
      ? (en ? `${enAlerts(s.d1)} in the last 24 hours.` : `${arAlerts(s.d1)} بآخر ٢٤ ساعة.`)
      : (en ? 'None in the last 24 hours.' : 'ولا تنبيه بآخر ٢٤ ساعة.'),
  });

  // 3. the most repeated type in the last 7 days
  const top = Object.entries(s.byType || {}).sort((x, y) => y[1] - x[1])[0];
  out.push({
    q: en ? `Which kind of alert repeated most ${at} in the last 7 days?` : `شو أكتر نوع تنبيه تكرّر ${at} بآخر ٧ أيام؟`,
    a: top
      ? (en ? `"${label(top[0], lang)}" — ${top[1]} of ${enAlerts(s.d7)} that week.` : `«${label(top[0], lang)}» — ${arAlerts(top[1])} من أصل ${arAlertsGen(s.d7)} بهالأسبوع.`)
      : (en ? 'No alerts in the last 7 days.' : 'ما في تنبيهات بآخر ٧ أيام.'),
  });

  // 4. when the last one was
  const lastEv = s.ev[0];
  out.push({
    q: en ? `When was the last alert ${at}?` : `إيمتى كان آخر تنبيه ${at}؟`,
    a: lastEv
      ? (en ? `${when(Date.parse(lastEv.ts))} (Damascus time) — ${label(lastEv.ty, lang)}.` : `${when(Date.parse(lastEv.ts))} بتوقيت دمشق — ${label(lastEv.ty, lang)}.`)
      : (en ? 'No alert in the last 30 days.' : 'ما في تنبيه بآخر ٣٠ يوم.'),
  });

  // 5. how to get them fast (no numbers, no claims)
  out.push({
    q: en ? `How do I get ${place} alerts the moment they happen?` : `كيف بتوصلني تنبيهات ${place} أول بأول؟`,
    a: en
      ? `Follow the channel ${channel} or keep this page open — it updates by itself, no app needed.`
      : `اشترك بقناة ${channel} أو خلّي هالصفحة مفتوحة — بتتحدّث لحالها بلا تطبيق.`,
  });

  // 6. where the alerts come from (the wording the site already uses)
  out.push({
    q: en ? 'Where do these alerts come from?' : 'من وين بتجي هالتنبيهات؟',
    a: en
      ? 'From the Red Alert Syria channel monitoring and from Syrian news reports. Every alert page carries a source line saying where it came from.'
      : 'من رصد قناة الإنذار الأحمر سوريا وتقارير إخبارية سورية. كل صفحة تنبيه بتحمل سطر «المصدر» بيبيّن من وين إجا التنبيه.',
  });

  return out;
}
