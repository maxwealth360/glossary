/** MAXWEALTH360 lead tracker. Paste into Extensions > Apps Script of a new Google Sheet, then run setup(). */
const ALERT_EMAIL = 'maxwealth360@gmail.com';
const SITE_URL = '';   // e.g. https://maxwealth360-glossary.yourname.workers.dev  (for the word-queue reminder)
const HEAD = ['Lead ID','Received','Name','Mobile','Goal','Timeline','Current cover','Asked about','Words viewed','Tools used','Source','Score','Priority','Status','Next follow-up','Last contacted','Notes','WhatsApp','Consent given'];
const STATUS = ['New','Contacted','Meeting booked','Proposal shared','Converted','Not interested'];
const FOLLOW_DAYS = { 'Contacted': 2, 'Meeting booked': 1, 'Proposal shared': 3 };
const col = n => HEAD.indexOf(n) + 1;

function setup() {
  if (!['Asia/Kolkata', 'Asia/Calcutta'].includes(Session.getScriptTimeZone())) throw new Error('Open Project Settings (gear icon), set the time zone to India (Kolkata), then run setup again.');
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone('Asia/Kolkata');
  const s = ss.getSheetByName('Leads') || ss.insertSheet('Leads', 0);
  s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#0b1f3f').setFontColor('#ffffff');
  s.setFrozenRows(1); s.setFrozenColumns(3);
  const rng = n => s.getRange(2, col(n), s.getMaxRows() - 1, 1);
  rng('Status').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).build());
  rng('Received').setNumberFormat('dd-mmm-yyyy hh:mm');
  rng('Consent given').setNumberFormat('dd-mmm-yyyy hh:mm');
  rng('Mobile').setNumberFormat('@');
  ['Next follow-up', 'Last contacted'].forEach(n => rng(n).setNumberFormat('dd-mmm-yyyy'));
  const rule = (t, c) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(t).setBackground(c).setRanges([rng('Priority')]).build();
  s.setConditionalFormatRules([rule('Hot', '#f4c7c3'), rule('Warm', '#fce8b2'), rule('Cold', '#d9e7fd')]);

  const d = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 1);
  d.clear();
  d.getRange('A1:B1').setValues([['Measure', 'Value']]).setFontWeight('bold');
  const L = n => { const a = s.getRange(1, col(n)).getA1Notation().replace(/\d/g, ''); return 'Leads!' + a + '2:' + a; };
  const rows = [
    ['Total leads', '=COUNTA(' + L('Lead ID') + ')'],
    ['New this month', '=COUNTIF(' + L('Received') + ',">="&EOMONTH(TODAY(),-1)+1)'],
    ['Hot leads still open', '=COUNTIFS(' + L('Priority') + ',"Hot",' + L('Status') + ',"<>Converted",' + L('Status') + ',"<>Not interested")'],
    ['Follow-ups due', '=COUNTIFS(' + L('Next follow-up') + ',"<="&TODAY(),' + L('Next follow-up') + ',">0",' + L('Status') + ',"<>Converted",' + L('Status') + ',"<>Not interested")']
  ].concat(STATUS.map(x => ['Status: ' + x, '=COUNTIF(' + L('Status') + ',"' + x + '")']));
  rows.push(['Conversion rate', '=IFERROR(COUNTIF(' + L('Status') + ',"Converted")/COUNTA(' + L('Lead ID') + '),0)']);
  d.getRange(2, 1, rows.length, 2).setValues(rows);
  d.getRange(rows.length + 1, 2).setNumberFormat('0.0%');
  d.setColumnWidth(1, 220);

  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'dailyDigest').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dailyDigest').timeBased().atHour(8).everyDays(1).inTimezone('Asia/Kolkata').create();
}

function scoreLead(d) {
  let n = { 'This month': 40, 'Within 3 months': 25, 'Just learning': 5 }[d.timeline] || 0;
  n += { 'No cover': 25, 'Some cover, not sure it is enough': 20, 'Well covered': 5 }[d.cover] || 0;
  n += Math.min(20, (Array.isArray(d.viewed) ? d.viewed.length : 0) * 5);
  n += Array.isArray(d.used) && d.used.length ? 15 : 0;
  return n;   // maximum 100
}
const priorityOf = n => n >= 70 ? 'Hot' : n >= 40 ? 'Warm' : 'Cold';
// Trims text and stops visitors from planting spreadsheet formulas.
const clean = (v, max) => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().replace(/^[=+\-@]+/, '').slice(0, max || 100);
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const plusDays = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.extra) return reply({ ok: true });             // spam bot filled the hidden box
    const mobile = String(d.mobile || '');
    if (!/^[6-9]\d{9}$/.test(mobile) || !clean(d.name) || d.consent !== true) return reply({ ok: false });
    lock.waitLock(20000);
    const s = SpreadsheetApp.getActive().getSheetByName('Leads'), now = new Date();
    const score = scoreLead(d), priority = priorityOf(score);
    const list = a => clean((Array.isArray(a) ? a : []).slice(0, 15).join(', '), 500);
    const last = s.getRange(s.getMaxRows(), 1).getNextDataCell(SpreadsheetApp.Direction.UP).getRow();
    const mobiles = last > 1 ? s.getRange(2, col('Mobile'), last - 1, 1).getDisplayValues().map(r => r[0]) : [];
    const at = mobiles.indexOf(mobile);
    if (at >= 0) {                                          // same person again: add a note, do not duplicate
      const row = at + 2, note = s.getRange(row, col('Notes'));
      note.setValue([note.getValue(), Utilities.formatDate(now, 'Asia/Kolkata', 'dd MMM') + ': asked again about ' + (clean(d.term) || 'general') + ', goal ' + clean(d.goal) + ', ' + clean(d.timeline)].filter(String).join('\n'));
      if (score > Number(s.getRange(row, col('Score')).getValue())) { s.getRange(row, col('Score')).setValue(score); s.getRange(row, col('Priority')).setValue(priority); }
      s.getRange(row, col('Next follow-up')).setValue(plusDays(0));
      s.getRange(row, col('Consent given')).setValue(now);
    } else {
      const id = 'MW-' + Utilities.formatDate(now, 'Asia/Kolkata', 'yyMMdd-HHmmss');
      s.getRange(last + 1, 1, 1, HEAD.length).setValues([[id, now, clean(d.name, 80), mobile, clean(d.goal), clean(d.timeline), clean(d.cover), clean(d.term), list(d.viewed), list(d.used), clean(d.source), score, priority, 'New', plusDays(priority === 'Cold' ? 3 : 0), '', '', 'https://wa.me/91' + mobile, now]]);
    }
    SpreadsheetApp.flush();
    if (priority === 'Hot') try {
      MailApp.sendEmail(ALERT_EMAIL, 'Hot lead: ' + clean(d.name, 80), clean(d.name, 80) + '\n' + mobile + '\nGoal: ' + clean(d.goal) + '\nTiming: ' + clean(d.timeline) + '\nAsked about: ' + clean(d.term) + '\nScore: ' + score + '\nhttps://wa.me/91' + mobile);
    } catch (err) { console.error(err); }                   // the lead is already saved
    return reply({ ok: true });
  } catch (err) { console.error(err); return reply({ ok: false }); }
  finally { lock.releaseLock(); }
}

// Changing Status sets "Last contacted" and the next follow-up date for you.
function onEdit(e) {
  const r = e.range, s = r.getSheet();
  if (s.getName() !== 'Leads' || r.getRow() < 2 || r.getColumn() !== col('Status') || r.getNumRows() > 1) return;
  const v = r.getValue();
  if (v === 'New' || !v) return;
  s.getRange(r.getRow(), col('Last contacted')).setValue(plusDays(0));
  const next = s.getRange(r.getRow(), col('Next follow-up'));
  FOLLOW_DAYS[v] ? next.setValue(plusDays(FOLLOW_DAYS[v])) : next.clearContent();
}

function dailyDigest() {
  const s = SpreadsheetApp.getActive().getSheetByName('Leads'), end = plusDays(1);
  const due = s.getDataRange().getValues().slice(1).filter(r => r[0] && r[col('Next follow-up') - 1] instanceof Date && r[col('Next follow-up') - 1] < end && !['Converted', 'Not interested'].includes(r[col('Status') - 1]))
    .sort((a, b) => b[col('Score') - 1] - a[col('Score') - 1]);
  let body = due.length ? 'Follow up today:\n\n' + due.map(r => r[col('Priority') - 1] + ' | ' + r[col('Name') - 1] + ' | ' + r[col('Goal') - 1] + ' | ' + r[col('Status') - 1] + '\n' + r[col('WhatsApp') - 1]).join('\n\n') : 'No follow-ups due today.';
  if (SITE_URL) try {
    const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
    const left = JSON.parse(UrlFetchApp.fetch(SITE_URL.replace(/\/$/, '') + '/terms.json').getContentText()).filter(t => t.publish > today).length;
    body += '\n\nGlossary words waiting in the queue: ' + left + (left < 4 ? '. Add more this week.' : '.');
  } catch (err) { console.error(err); }
  MailApp.sendEmail(ALERT_EMAIL, 'Today: ' + due.length + ' follow-up(s)', body);
}
