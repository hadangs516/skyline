/* 하늘선(Skyline) engine — air-quality aware school activity planner.
 * Pure, dependency-free logic shared by the browser UI and the Node tests.
 * Grades follow the Korean AirKorea 4-step scale (1 좋음 … 4 매우나쁨).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SkyEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Korean air-quality breakpoints (환경부 기준, 2026). Values in ㎍/㎥ except O3 in ppm.
  var BREAKPOINTS = {
    pm10: [30, 80, 150],
    pm25: [15, 35, 75],
    o3: [0.030, 0.090, 0.150]
  };

  var GRADE_LABEL = ['좋음', '보통', '나쁨', '매우나쁨'];
  var POLLUTANTS = [
    { key: 'pm25', label: '초미세먼지(PM-2.5)', weight: 0.45 },
    { key: 'pm10', label: '미세먼지(PM-10)', weight: 0.35 },
    { key: 'o3', label: '오존(O₃)', weight: 0.20 }
  ];

  // Activity intensity: how much of the outdoor air a student actually takes in.
  var ACTIVITY = {
    indoor: { key: 'indoor', label: '실내 수업', intensity: 0.25, outdoor: false },
    window: { key: 'window', label: '창가 활동', intensity: 0.55, outdoor: false },
    outdoor: { key: 'outdoor', label: '야외 활동', intensity: 1.0, outdoor: true },
    hard: { key: 'hard', label: '격한 운동(체육)', intensity: 1.45, outdoor: true }
  };

  /** Convert a measured concentration to the 4-step grade. */
  function gradeOf(pollutant, value) {
    var b = BREAKPOINTS[pollutant];
    if (!b) throw new Error('unknown pollutant: ' + pollutant);
    var v = Number(value);
    if (!isFinite(v) || v < 0) return null;
    if (v <= b[0]) return 1;
    if (v <= b[1]) return 2;
    if (v <= b[2]) return 3;
    return 4;
  }

  // Health weight of a reading, 0..1, rising slowly through 보통 and steeply through 나쁨.
  // Anchors sit on the official breakpoints; the 매우나쁨 end (2x the 나쁨 limit) is a design choice.
  var LEVEL_CURVE = {
    pm10: [[0, 0], [30, 0.05], [80, 0.2], [150, 0.6], [300, 1]],
    pm25: [[0, 0], [15, 0.05], [35, 0.2], [75, 0.6], [150, 1]],
    o3: [[0, 0], [0.030, 0.05], [0.090, 0.2], [0.150, 0.6], [0.300, 1]]
  };
  // Used when only a grade is known (no concentration).
  var GRADE_LEVEL = { 1: 0, 2: 0.125, 3: 0.4, 4: 1 };

  function levelOf(pollutant, value) {
    var c = LEVEL_CURVE[pollutant], v = Number(value);
    if (!c || !isFinite(v) || v < 0) return null;
    for (var i = 1; i < c.length; i++) {
      if (v <= c[i][0]) {
        var a = c[i - 1], b = c[i];
        return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
      }
    }
    return 1;
  }

  /** Weighted exposure 0..1 for one hour and one activity. */
  function hourlyExposure(hourGrades, activityKey) {
    var act = ACTIVITY[activityKey];
    if (!act) throw new Error('unknown activity: ' + activityKey);
    var sum = 0;
    var levels = hourGrades.levels || {};
    for (var i = 0; i < POLLUTANTS.length; i++) {
      var p = POLLUTANTS[i];
      var g = hourGrades[p.key];
      if (g === null || g === undefined) continue;
      if (g < 1 || g > 4) throw new Error('grade out of range');
      var lv = levels[p.key];
      sum += p.weight * (lv === undefined || lv === null ? GRADE_LEVEL[g] : lv);
    }
    return Math.round(sum * act.intensity * 1000) / 1000;
  }

  /** 0..100 suitability score; higher is better. */
  function suitability(hourGrades, activityKey) {
    return Math.max(0, Math.min(100, Math.round((1 - hourlyExposure(hourGrades, activityKey)) * 100)));
  }

  function band(score) {
    if (score >= 80) return { key: 'good', label: '하기 좋음' };
    if (score >= 60) return { key: 'ok', label: '무난함' };
    if (score >= 40) return { key: 'caution', label: '짧게만' };
    return { key: 'avoid', label: '피하는 게 좋음' };
  }

  /**
   * Pick the best hour for an outdoor slot.
   * @param {Array} hours [{hour, pm10, pm25, o3, grades?}]
   * @param {number} targetHour preferred hour
   * @param {number} window how many hours either side may be shifted
   */
  function bestHourFor(hours, targetHour, window, activityKey) {
    var w = window === undefined ? 2 : window;
    var act = activityKey || 'outdoor';
    var best = null;
    for (var i = 0; i < hours.length; i++) {
      var h = hours[i];
      if (h.hour < targetHour - w || h.hour > targetHour + w) continue;
      // Score with the slot's own activity: a PE class breathes more than a walk.
      var s = suitability(gradesOf(h), act);
      // Prefer the requested hour when scores tie.
      var penalty = Math.abs(h.hour - targetHour) * 0.5;
      var rank = s - penalty;
      if (!best || rank > best.rank) best = { hour: h.hour, score: s, rank: rank, shift: h.hour - targetHour };
    }
    return best;
  }

  function gradesOf(hourRow) {
    if (hourRow.grades) return hourRow.grades;
    function pick(k) {
      var g = hourRow[k];
      return g === undefined || g === null ? gradeOf(k, hourRow[k + 'v']) : g;
    }
    var out = { pm10: pick('pm10'), pm25: pick('pm25'), o3: pick('o3'), levels: {} };
    ['pm10', 'pm25', 'o3'].forEach(function (k) {
      var lv = levelOf(k, hourRow[k + 'v']);
      if (lv !== null) out.levels[k] = lv;
    });
    return out;
  }

  /** Worst pollutant of the day drives the headline guidance. */
  function worstPollutant(hours) {
    var worst = null;
    hours.forEach(function (h) {
      var g = gradesOf(h);
      POLLUTANTS.forEach(function (p) {
        var v = g[p.key];
        if (v === null || v === undefined) return;
        if (!worst || v > worst.grade || (v === worst.grade && p.weight > worst.weight)) {
          worst = { key: p.key, label: p.label, grade: v, weight: p.weight };
        }
      });
    });
    return worst;
  }

  var GUIDANCE = {
    pm25: {
      1: '환기는 평소처럼, 야외 수업도 그대로 진행해도 됩니다.',
      2: '민감한 학생은 격한 운동을 20분 이내로 줄이고, 수업 뒤 손·얼굴을 씻도록 안내하세요.',
      3: '야외 활동은 1회 15분 이내로 끊고, 체육은 실내 종목으로 바꾸는 편이 좋습니다.',
      4: '야외 활동을 하지 말고 모든 창문을 닫으세요. 불가피한 이동은 마스크를 쓰고 짧게 끝내세요.'
    },
    pm10: {
      1: '먼지 걱정 없이 야외 활동을 진행해도 됩니다.',
      2: '운동장 먼지가 일 수 있으니 청소·조회는 짧게 하고, 물을 자주 마시게 하세요.',
      3: '야외 활동은 그늘에서 짧게, 교실 환기는 미세먼지가 낮은 시간에 5분씩만 하세요.',
      4: '창문을 닫고 야외 활동을 취소하세요. 실내 공기청정기를 켜고 외부 이동을 줄이세요.'
    },
    o3: {
      1: '오존 걱정 없이 평소대로 활동해도 됩니다.',
      2: '오후 2~5시 격한 운동은 피하고, 실내에서 물을 자주 마시게 하세요.',
      3: '오후에는 야외 운동을 줄이고, 숨이 차는 활동은 오전으로 옮기세요.',
      4: '오후 야외 활동을 모두 취소하고, 호흡기 질환 학생은 실내에서도 활동량을 낮추세요.'
    }
  };

  function guidanceFor(pollutantKey, grade) {
    var table = GUIDANCE[pollutantKey];
    if (!table) return '';
    return table[Math.max(1, Math.min(4, grade))] || '';
  }

  /** Whole-day plan: verdict + per-slot recommendation + ventilation windows. */
  function buildPlan(hours, timetable, options) {
    var opts = options || {};
    var windowSize = opts.window === undefined ? 2 : opts.window;
    var dayScores = hours.map(function (h) {
      return { hour: h.hour, score: suitability(gradesOf(h), 'outdoor'), grades: gradesOf(h) };
    });

    var MIN_GAIN = 8; // a move has to earn at least this many points, or change the band
    var first = Infinity, last = -Infinity;
    (timetable || []).forEach(function (t) { first = Math.min(first, t.hour); last = Math.max(last, t.hour); });
    // Only search hours when students are at school.
    var schoolHours = hours.filter(function (h) { return h.hour >= first && h.hour <= last; });
    // Hours already used by an outdoor period cannot take a second one.
    var taken = {};
    (timetable || []).forEach(function (t) { if ((ACTIVITY[t.activity] || ACTIVITY.outdoor).outdoor) taken[t.hour] = true; });
    var slots = (timetable || []).map(function (slot) {
      var act = ACTIVITY[slot.activity] || ACTIVITY.outdoor;
      var atHour = hours.filter(function (h) { return h.hour === slot.hour; })[0];
      var current = atHour ? suitability(gradesOf(atHour), slot.activity) : null;
      if (!act.outdoor) {
        return { slot: slot, activity: act, current: current, action: 'keep', recommendedHour: slot.hour, note: '실내 활동은 그대로 진행합니다.' };
      }
      var free = schoolHours.filter(function (h) { return h.hour === slot.hour || !taken[h.hour]; });
      var best = bestHourFor(free, slot.hour, windowSize, slot.activity);
      if (!best) return { slot: slot, activity: act, current: current, action: 'cancel', recommendedHour: null, note: '시간대 데이터가 없습니다.' };
      if (best.score >= 60) {
        var worthIt = current === null ||
          best.score - current >= MIN_GAIN || band(best.score).key !== band(current).key;
        if (best.shift === 0 || !worthIt) {
          return { slot: slot, activity: act, current: current, action: 'keep', recommendedHour: slot.hour, score: current,
            note: current >= 60 ? '이 시간 그대로 진행해도 좋습니다.' : '옮겨도 나아지는 폭이 작아 그대로 둡니다.' };
        }
        taken[best.hour] = true;
        var other = (timetable || []).filter(function (t) { return t !== slot && t.hour === best.hour; })[0];
        var dir = best.shift < 0 ? Math.abs(best.shift) + '시간 앞당기면' : best.shift + '시간 늦추면';
        return {
          slot: slot, activity: act, current: current, action: 'move',
          recommendedHour: best.hour, score: best.score, swapWith: other ? other.label : null,
          note: dir + ' ' + current + '점 → ' + best.score + '점' + (other ? ' (' + other.label + '와 맞바꾸기)' : '') + '.'
        };
      }
      return {
        slot: slot, activity: act, current: current, action: 'indoor', recommendedHour: best.hour, score: best.score,
        note: '앞뒤 2시간 안에 ' + act.label + '에 알맞은 시간이 없습니다. 실내 종목으로 바꾸고 창문은 닫아 두세요.'
      };
    });

    // Ventilation: two hours inside the school day, at least 2 hours apart.
    var open = dayScores.filter(function (d) { return d.hour >= first && d.hour <= last; });
    if (!open.length) open = dayScores;
    var ranked = open.slice().sort(function (a, b) { return b.score - a.score || a.hour - b.hour; });
    var vent = ranked.slice(0, 1);
    for (var k = 1; k < ranked.length && vent.length < 2; k++) {
      if (Math.abs(ranked[k].hour - vent[0].hour) >= 2) vent.push(ranked[k]);
    }
    vent.sort(function (a, b) { return a.hour - b.hour; });

    var worst = worstPollutant(hours);
    var avg = Math.round(dayScores.reduce(function (s, d) { return s + d.score; }, 0) / (dayScores.length || 1));

    return {
      averageScore: avg,
      worst: worst,
      headline: worst ? guidanceFor(worst.key, worst.grade) : '',
      slots: slots,
      ventilation: vent,
      dayScores: dayScores
    };
  }

  /** Parse pasted CSV: hour,pm10,pm25,o3 (concentrations). Tolerates spaces and a header. */
  function parseCsv(text) {
    var rows = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var t = line.trim();
      if (!t) return;
      if (/^[^\d]/.test(t)) return; // header
      var parts = t.split(/[,\t]/).map(function (p) { return p.trim(); });
      if (parts.length < 4) return;
      // Accept "9", "09:00" and "2026-12-11 09:00" (the hour is the last H or HH before :mm).
      var m = parts[0].match(/(?:^|\s)(\d{1,2})(?::\d{2})?$/);
      var hour = m ? Number(m[1]) : NaN;
      if (!isFinite(hour) || hour > 24) return;
      rows.push({
        hour: hour,
        pm10v: Number(parts[1]),
        pm25v: Number(parts[2]),
        o3v: Number(parts[3]),
        pm10: gradeOf('pm10', Number(parts[1])),
        pm25: gradeOf('pm25', Number(parts[2])),
        o3: gradeOf('o3', Number(parts[3]))
      });
    });
    return rows.sort(function (a, b) { return a.hour - b.hour; });
  }

  function notificationText(plan, dateLabel) {
    var lines = [];
    lines.push('[' + (dateLabel || '오늘') + ' 야외활동 안내]');
    var moves = plan.slots.filter(function (s) { return s.action !== 'keep'; });
    if (!moves.length) {
      lines.push('오늘은 시간표 그대로 진행해도 괜찮습니다. 환기는 ' + plan.ventilation.map(function (v) { return v.hour + '시'; }).join(', ') + '에 5분씩 하세요.');
    } else {
      moves.forEach(function (s) {
        if (s.action === 'move') lines.push(s.slot.label + ': ' + s.slot.hour + '시 → ' + s.recommendedHour + '시' + (s.swapWith ? ' (' + s.swapWith + '와 교환)' : ''));
        else if (s.action === 'indoor') lines.push(s.slot.label + ': 야외 대신 실내 종목');
        else lines.push(s.slot.label + ': 취소');
      });
      lines.push('환기: ' + plan.ventilation.map(function (v) { return v.hour + '시'; }).join(', '));
    }
    if (plan.worst) lines.push(plan.worst.label + ' ' + GRADE_LABEL[plan.worst.grade - 1] + ' 기준입니다.');
    return lines.join('\n');
  }

  /** Sample data: an afternoon build-up of fine dust, illustrative only (not measured). */
  var SAMPLE = {
    label: '예시 데이터 · 오후에 초미세먼지가 쌓이는 날 (측정값 아님)',
    hours: [
      { hour: 8, pm10v: 45, pm25v: 22, o3v: 0.012 },
      { hour: 9, pm10v: 52, pm25v: 28, o3v: 0.018 },
      { hour: 10, pm10v: 66, pm25v: 38, o3v: 0.024 },
      { hour: 11, pm10v: 78, pm25v: 45, o3v: 0.030 },
      { hour: 12, pm10v: 84, pm25v: 52, o3v: 0.036 },
      { hour: 13, pm10v: 90, pm25v: 58, o3v: 0.042 },
      { hour: 14, pm10v: 95, pm25v: 61, o3v: 0.050 },
      { hour: 15, pm10v: 88, pm25v: 55, o3v: 0.044 },
      { hour: 16, pm10v: 74, pm25v: 43, o3v: 0.031 }
    ]
  };

  var DEFAULT_TIMETABLE = [
    { id: 'p1', label: '1교시', hour: 8, activity: 'indoor' },
    { id: 'p2', label: '2교시', hour: 9, activity: 'indoor' },
    { id: 'p3', label: '3교시', hour: 10, activity: 'window' },
    { id: 'p4', label: '4교시', hour: 11, activity: 'indoor' },
    { id: 'p5', label: '창체(야외)', hour: 12, activity: 'outdoor' },
    { id: 'p6', label: '5교시', hour: 13, activity: 'indoor' },
    { id: 'p7', label: '6교시 체육', hour: 14, activity: 'hard' },
    { id: 'p8', label: '7교시', hour: 15, activity: 'indoor' }
  ];

  return {
    BREAKPOINTS: BREAKPOINTS,
    GRADE_LABEL: GRADE_LABEL,
    POLLUTANTS: POLLUTANTS,
    ACTIVITY: ACTIVITY,
    SAMPLE: SAMPLE,
    DEFAULT_TIMETABLE: DEFAULT_TIMETABLE,
    gradeOf: gradeOf,
    gradesOf: gradesOf,
    hourlyExposure: hourlyExposure,
    suitability: suitability,
    band: band,
    bestHourFor: bestHourFor,
    worstPollutant: worstPollutant,
    guidanceFor: guidanceFor,
    buildPlan: buildPlan,
    parseCsv: parseCsv,
    notificationText: notificationText
  };
});
