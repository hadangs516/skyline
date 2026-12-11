/* 하늘선 English layer: ?lang=en or the EN button. Korean stays the default for teachers. */
(function (root) {
  'use strict';
  var ACT = { indoor: 'Indoor lesson', window: 'Window-side activity', outdoor: 'Outdoor activity', hard: 'Hard exercise (PE)' };
  var BAND = { good: 'Good to go', ok: 'Fine', caution: 'Short only', avoid: 'Avoid' };
  var GRADE = ['Good', 'Moderate', 'Unhealthy', 'Very unhealthy'];
  var POLL = { pm25: 'PM-2.5 (fine dust)', pm10: 'PM-10 (dust)', o3: 'Ozone (O3)' };
  var GUIDE = {
    pm25: ['Ventilate as usual and keep outdoor lessons.',
      'Keep hard exercise under 20 minutes for sensitive students and have them wash hands and face afterwards.',
      'Cut outdoor activity to 15 minutes at a time and move PE indoors.',
      'No outdoor activity. Close every window; keep any trip outside short and masked.'],
    pm10: ['Outdoor activity is fine.',
      'Keep cleaning and assemblies on the field short and have students drink water often.',
      'Keep outdoor time short and in the shade; ventilate for 5 minutes at the cleanest hour only.',
      'Close the windows and cancel outdoor activity. Run the air purifier.'],
    o3: ['Ozone is not a concern today.',
      'Avoid hard exercise between 2 and 5 p.m.',
      'Move breathless activity to the morning.',
      'Cancel all afternoon outdoor activity.']
  };
  function hh(h) { return (h % 12 || 12) + (h < 12 ? 'am' : 'pm'); }
  // Default period names; names a teacher types stay as typed.
  function label(l) {
    return String(l).replace('창체(야외)', 'Outdoor club').replace('점심·야외', 'Lunch outdoors').replace(/(\d+)교시/, 'Period $1').replace('체육', 'PE');
  }
  function slotNote(s) {
    if (!s.activity.outdoor) return 'Indoor, stays as it is.';
    if (s.action === 'cancel') return 'No readings for this hour.';
    if (s.action === 'indoor') return 'No hour within 2 hours is suitable for this activity. Switch to an indoor sport and keep the windows shut.';
    if (s.action === 'move') {
      var n = Math.abs(s.recommendedHour - s.slot.hour);
      return (s.recommendedHour < s.slot.hour ? 'Bring forward ' : 'Push back ') + n + (n === 1 ? ' hour' : ' hours') +
        ': ' + s.current + ' → ' + s.score + ' points' + (s.swapWith ? ' (swap with ' + label(s.swapWith) + ')' : '') + '.';
    }
    return s.current >= 60 ? 'Fine at this hour.' : 'Moving would barely help, so it stays.';
  }
  function notification(plan) {
    var lines = ['[Outdoor plan for today]'];
    var moves = plan.slots.filter(function (s) { return s.action !== 'keep'; });
    var vent = plan.ventilation.map(function (v) { return hh(v.hour); }).join(' and ');
    if (!moves.length) lines.push('Keep the timetable as it is. Open the windows for 5 minutes at ' + vent + '.');
    else {
      moves.forEach(function (s) {
        if (s.action === 'move') lines.push(label(s.slot.label) + ': ' + hh(s.slot.hour) + ' → ' + hh(s.recommendedHour) + (s.swapWith ? ' (swap with ' + label(s.swapWith) + ')' : ''));
        else if (s.action === 'indoor') lines.push(label(s.slot.label) + ': indoor instead of outdoor');
        else lines.push(label(s.slot.label) + ': cancelled');
      });
      lines.push('Ventilate at ' + vent + '.');
    }
    if (plan.worst) lines.push('Based on ' + POLL[plan.worst.key] + ': ' + GRADE[plan.worst.grade - 1] + '.');
    return lines.join('\n');
  }
  function applyStatic(on) {
    document.documentElement.lang = on ? 'en' : 'ko';
    document.title = on ? 'Skyline — the school timetable, moved by the day\'s air quality'
                        : '하늘선 — 대기질로 시간표를 고치는 학교 도구';
    Array.prototype.forEach.call(document.querySelectorAll('[data-en]'), function (el) {
      if (!el.hasAttribute('data-ko')) el.setAttribute('data-ko', el.innerHTML);
      el.innerHTML = on ? el.getAttribute('data-en') : el.getAttribute('data-ko');
    });
  }
  root.SkyEN = {
    act: function (k) { return ACT[k]; }, band: function (k) { return BAND[k]; },
    grade: function (g) { return GRADE[g - 1]; }, pollutant: function (k) { return POLL[k]; },
    guidance: function (k, g) { return (GUIDE[k] || [])[Math.max(1, Math.min(4, g)) - 1] || ''; },
    hour: hh, label: label, slotNote: slotNote, notification: notification, applyStatic: applyStatic
  };
})(typeof self !== 'undefined' ? self : this);
