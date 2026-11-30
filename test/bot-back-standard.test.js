import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// BOT-BACK-STANDARD (owner order 2026-11-30; inventories: رائد 26 + رشيد 20):
// every bot screen ends with the unified navigation row — «‹ رجوع» one step
// back (input preserved) + «🏠 القائمة الرئيسية» — and no third phrasing.
const root = new URL('../', import.meta.url);
const bot = readFileSync(new URL('server/bot.js', root), 'utf8');
const texts = readFileSync(new URL('server/bot-texts.js', root), 'utf8');
const monitor = readFileSync(new URL('server/news-monitor.js', root), 'utf8');
const store = readFileSync(new URL('server/store.js', root), 'utf8');
const jobs = readFileSync(new URL('server/jobs.js', root), 'utf8');
const services = readFileSync(new URL('server/services.js', root), 'utf8');
const weather = readFileSync(new URL('server/weather.js', root), 'utf8');
const borders = readFileSync(new URL('server/borders.js', root), 'utf8');
const roads = readFileSync(new URL('server/road-monitor.js', root), 'utf8');

test('the shared labels are exactly the standard ones', () => {
  assert.match(texts, /btnBack: '‹ رجوع'/);
  assert.match(texts, /btnHome: '🏠 القائمة الرئيسية'/);
  assert.match(texts, /btnBack: '‹ Back'/);
  assert.match(texts, /btnHome: '🏠 Main menu'/);
  assert.doesNotMatch(texts, /btnBack: '↩️|btnHome: '🏠 القائمة'/);
});

test('the nav-row helper exists and appends back + home as the last row', () => {
  assert.match(bot, /function navRow\(kb, ctx, back\)/);
  assert.match(bot, /if \(back\) kb\.text\(l\.btnBack, back\);\s*\n\s*kb\.text\(l\.btnHome, 'home'\)/);
});

test('wizard question screens carry the standard nav row with their natural back target', () => {
  assert.match(bot, /navRow\(kb, ctx, 'ag:aerial'\)/, 'aerial mode + helicopter intensity return to the aerial group');
  assert.match(bot, /navRow\(kb, ctx, 'ag:strikes'\)/, 'airstrike form returns to the strikes group');
  assert.match(bot, /navRow\(kb, ctx, 'cv'\)/, 'civil icon returns to the civil group');
  assert.match(bot, /navRow\(kb, ctx, 'back:kind'\)/, 'vehicle count returns to the incursion-kind screen');
  assert.match(bot, /navRow\(kb, ctx, 'vehc:back'\)/, 'vehicle count input returns to the preset counts');
  assert.match(bot, /navRow\(kb, ctx, null\)/, 'first-step screens carry the home-only row');
});

test('location ladder screens end with the nav row (pagination stays above it)', () => {
  assert.match(bot, /return navRow\(kb, ctx, d\.stepBack \? 'back:step' : null\)/, 'governorate screen derives its back from the stamped step');
  assert.match(bot, /return navRow\(kb, ctx, 'back:gov'\)/);
  assert.match(bot, /return navRow\(kb, ctx, 'back:dist'\)/);
  assert.match(bot, /navRow\(kb, ctx, letter \? `lt:/, 'place list nav row is last, after pagination');
});

test('governorate entry stamps the previous step for the back row', () => {
  assert.match(bot, /if \(d\.step && d\.step !== 'gov'\) d\.stepBack = d\.step;/);
  assert.match(bot, /bot\.callbackQuery\('back:step', needDraft/);
});

test('preview, edit-details and media screens return without losing input', () => {
  assert.match(bot, /const navBack = \(d\.mode === 'report' \|\| d\.mode === 'publish'\) \? 'back:details' : null;/, 'preview back goes to the details step');
  assert.match(bot, /bot\.callbackQuery\('back:details', needDraft/);
  assert.match(bot, /if \(d\.details\) d\.detailsBackup = d\.details;/, 'edit-details snapshots before clearing');
  assert.match(bot, /if \(!d\.details && d\.detailsBackup\) \{ d\.details = d\.detailsBackup; delete d\.detailsBackup; \}/, 'back to preview restores the snapshot');
  assert.match(bot, /navRow\(kb, ctx, 'preview'\)/, 'edit-details + media screens carry back to the preview');
});

test('decision cards end with the standard home row', () => {
  assert.match(monitor, /'⏸ حجز للمراجعة', '⏸ Hold for review'/, 'monitor card carries the manual hold');
  assert.match(monitor, /kb\.row\(\)\.text\(tr\(lang, '🏠 القائمة الرئيسية', '🏠 Main menu'\), 'home'\);\n  return kb;/, 'monitor card home row is last');
  assert.match(bot, /\.text\(l\.btnReject, 'rrj:' \+ rid\)\.text\(l\.btnBan, 'rbn:' \+ rid\)\.row\(\)\s*\n\s*\.text\(l\.btnHome, 'home'\)/, 'report review card home row is last');
  assert.match(services, /\.text\('🏠 القائمة الرئيسية', 'home'\)/, 'power card home row');
  assert.match(weather, /'🏠 القائمة الرئيسية', 'home'\)\)/, 'weather card home row');
  assert.match(borders, /'🏠 القائمة الرئيسية', 'home'\)/, 'border suggestion card home row');
  assert.match(roads, /kb\.text\('🏠 القائمة الرئيسية', 'home'\);/, 'road review card home row');
  assert.match(roads, /url\('🗺 الخريطة', url\)\.row\(\)\.text\('🏠 القائمة الرئيسية', 'home'\)/, 'road result screen home row');
});

test('the channel-check result returns to the draft card', () => {
  assert.match(monitor, /'nw:b:' \+ d\.id\)\.text\(tr\(lang, '🏠 القائمة الرئيسية', '🏠 Main menu'\), 'home'\)/, 'back re-renders the card via the existing b action');
});

test('manual hold on the monitor card is non-destructive and sweep-proof', () => {
  assert.match(monitor, /nw:\(p\|x\|t\|b\|e\|l\|h\):/, 'the router accepts the hold action');
  assert.match(monitor, /d\.editorialHoldReason = 'manual-hold';/, 'the hold carries its own reason');
  assert.doesNotMatch(monitor, /reevaluateHybridBacklog[\s\S]{0,400}manual-hold/, 'the backlog sweep never lifts a manual hold');
});

test('the monitor main screen opens the pending drafts list', () => {
  assert.match(monitor, /'nws:pend'\)\.row\(\)/, 'the opener button sits on the monitor main screen');
  assert.match(monitor, /bot\.callbackQuery\('nws:pend'/);
  assert.match(monitor, /'nhd:' \+ d\.id/, 'each entry opens its real monitor card');
});

test('store gains unban and an honestly-labelled reporter withdrawal', () => {
  assert.match(store, /unban\(id\) \{/);
  assert.match(store, /reportWithdraw\(rid\) \{/);
  assert.match(store, /result: 'withdrawn-by-reporter'/);
});

test('reporter-facing functions: my reports, approval link, receipt summary, media and duplicate notices', () => {
  assert.match(bot, /'myrep'\)\.row\(\)/, 'the public menu carries «بلاغاتي»');
  assert.match(bot, /bot\.callbackQuery\('myrep'/);
  assert.match(bot, /bot\.callbackQuery\(\/\^mywd:/, 'each pending report can be withdrawn by its owner');
  assert.match(bot, /const notifyReportApproved = async/, 'one approval-notice helper');
  assert.match(bot, /https:\/\/t\.me\/\$\{ch\}\/\$\{alert\.channel_message_id\}/, 'the notice carries the live post link');
  assert.match(bot, /reportSent\}\\n\\n\$\{draftSummary\(d, langOf\(ctx\)\)\}/, 'the receipt includes the sent summary');
  assert.match(bot, /Media with no live draft used to drop SILENTLY/, 'out-of-context media is answered, not swallowed');
  assert.match(bot, /Receipt-time duplicate notice/, 'the duplicate check runs after the receipt');
});

test('banned reporters screen with unban buttons (owner only)', () => {
  assert.match(bot, /'banned'\)\.row\(\)/, 'the owner menu carries the banned screen');
  assert.match(bot, /bot\.callbackQuery\(\/\^unban:\(\\d\+\)\$\//);
  assert.match(bot, /store\.unban\(Number\(ctx\.match\[1\]\)\)/);
});

test('jobs wizard: every step has an exit and the details step returns to the place step', () => {
  assert.match(jobs, /if \(prefix === 'j:loc'\) kb\.text\(en \? '✖️ Cancel' : '✖️ إلغاء', 'j:cancel'\)/, 'the governorate step gains its missing exit row');
  assert.match(jobs, /'j:loc:back:place'\)\.text\(en \? '🏠 Main menu' : '🏠 القائمة الرئيسية', 'home'\)/, 'the details prompt carries the standard nav row');
  assert.match(jobs, /if \(op === 'back' && a === 'place'\) \{/, 'the back-to-place handler exists in the public router');
  assert.doesNotMatch(jobs, /intake\.step = 'details'; delete intake\.pickerGov/, 'picker state survives into details so back can re-render');
});

test('home preserves the draft, cancel wipes it, and the menu offers resume', () => {
  assert.match(bot, /bot\.callbackQuery\('home', async \(ctx\) => \{[^}]*await home\(ctx, true\)/, 'home navigation keeps the session');
  assert.match(bot, /bot\.callbackQuery\('cancel', async \(ctx\) => \{[^}]*await home\(ctx\);/, 'cancel still wipes via home()');
  assert.match(bot, /if \(!keepSession\) sessions\.delete\(sk\(ctx\)\);/);
  assert.match(bot, /'resume'\)\.row\(\)/, 'the main menu shows the resume entry while a draft lives');
  assert.match(bot, /bot\.callbackQuery\('resume', needDraft/);
});
