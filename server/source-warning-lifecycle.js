// Source-precision model only. No store writes, publication, retention, or map UI.
// A date/part-of-day is never converted to an invented exact timestamp.
const dateRx = /^\d{4}-\d{2}-\d{2}$/;
function validBoundary(b) {
  if (!b || !dateRx.test(b.date || '')) throw new Error('source date required');
  const d = new Date(b.date + 'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10) !== b.date) throw new Error('invalid source date');
  if (b.instant) {
    const t = Date.parse(b.instant);
    if (!Number.isFinite(t) || !/(Z|[+-]\d\d:\d\d)$/.test(b.instant)) throw new Error('exact instant needs offset');
  }
  return b;
}
export function sourcePeriodState(period, { now = Date.now(), timezone = 'Asia/Damascus' } = {}) {
  const start = validBoundary(period.start), end = validBoundary(period.end);
  if (start.date > end.date || (start.instant && end.instant && Date.parse(start.instant) >= Date.parse(end.instant))) throw new Error('source period reversed');
  const day = new Intl.DateTimeFormat('en-CA', {timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  for (const b of [start,end]) if (b.instant && new Intl.DateTimeFormat('en-CA', {timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.parse(b.instant)) !== b.date) throw new Error('source date and instant conflict');
  // Exact boundaries are compared only when actually supplied by the source.
  if (start.instant && now < Date.parse(start.instant)) return 'upcoming';
  if (end.instant && now >= Date.parse(end.instant)) return 'ended-exact';
  if (day < start.date) return 'upcoming';
  if (day > end.date) return 'elapsed-by-date';
  if ((!start.instant && day === start.date) || (!end.instant && day === end.date)) return 'boundary-time-unspecified';
  return 'within-source-period';
}
export function assessSourceWarning(warning, options = {}) {
  if (!warning.sourceUrl || !Array.isArray(warning.periods) || !warning.periods.length) throw new Error('source and periods required');
  return {sourceUrl:warning.sourceUrl, periods:warning.periods.map(p=>({...p,state:sourcePeriodState(p,options)})), retentionIndependent:true, exactEndKnown:warning.periods.every(p=>!!p.end.instant)};
}
export const WEATHER1675_SOURCE_PERIODS = {
  sourceUrl:'https://t.me/ZAMANALWSLnews/17557',
  attribution:'media-report-of-official-warning',
  periods:[
    {hazard:'rain-flood-wind',start:{date:'2026-12-01',part:'morning'},end:{date:'2026-12-02',part:'dawn'}},
    {hazard:'rough-sea',start:{date:'2026-12-01',part:'evening'},end:{date:'2026-12-03',part:'afternoon'}}
  ]
};

export function warningLifecycleForAlert(alert, options = {}) {
  const source = alert?.meta?.sourceWarningPeriods;
  if (!source) return null;
  const state = assessSourceWarning(source, options);
  return {...state, retentionExpiresAt: alert.expires_at || null, sourceWithdrawn: alert.meta?.sourceWarningWithdrawn === true};
}
export function sourceWarningCanBeCalledEnded(alert, options = {}) {
  const s = warningLifecycleForAlert(alert, options);
  return !s || s.sourceWithdrawn || s.periods.every(p => ['ended-exact','elapsed-by-date'].includes(p.state));
}

// Exact source-bound metadata migration. Never changes retention, activity, geometry or copy.
export function bind1675SourcePeriods(state){
 const a=state.alerts?.find(a=>a.id==='3c716163-d1a0-49c9-a2a5-92da37c089fb');
 if(!a||a.type!=='weather'||a.channel_message_id!==1675||a.timestamp!=='2026-11-29T03:49:20.152Z'||!a.meta?.newsSources?.some(s=>s.url===WEATHER1675_SOURCE_PERIODS.sourceUrl)||!a.description?.includes('1 كانون الأول')||!a.description?.includes('3 كانون الأول'))return false;
 a.meta={...a.meta,sourceWarningPeriods:structuredClone(WEATHER1675_SOURCE_PERIODS)};return true;
}
