const express = require('express');
const supabase = require('../db/supabase');

const router = express.Router();

function pad(n) { return n < 10 ? '0' + n : '' + n; }

function toLocalDateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

router.get('/', async (req, res) => {
  const now = new Date();
  const year = parseInt(req.query.year, 10) || now.getFullYear();
  const month = parseInt(req.query.month, 10) || (now.getMonth() + 1);

  const firstOfMonth = new Date(year, month - 1, 1);
  const lastOfMonth = new Date(year, month, 0);
  const firstWeekday = firstOfMonth.getDay();
  const daysInMonth = lastOfMonth.getDate();

  const rangeStart = new Date(year, month - 1, 1, 0, 0, 0).toISOString();
  const rangeEnd = new Date(year, month, 1, 0, 0, 0).toISOString();

  let events = [];
  let error = null;
  const { data, error: dbError } = await supabase
    .from('events')
    .select('id, title, event_time')
    .gte('event_time', rangeStart)
    .lt('event_time', rangeEnd)
    .order('event_time', { ascending: true });

  if (dbError) {
    error = 'DB 조회 실패: ' + dbError.message;
  } else {
    events = data || [];
  }

  const eventsByDay = {};
  events.forEach((ev) => {
    const key = toLocalDateKey(new Date(ev.event_time));
    if (!eventsByDay[key]) eventsByDay[key] = [];
    eventsByDay[key].push(ev);
  });

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ date: null });
  const todayKey = toLocalDateKey(new Date());
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${pad(month)}-${pad(day)}`;
    cells.push({
      date: key,
      day,
      isToday: key === todayKey,
      events: eventsByDay[key] || [],
    });
  }

  const prevDate = new Date(year, month - 2, 1);
  const nextDate = new Date(year, month, 1);

  res.render('calendar', {
    title: '캘린더',
    active: 'calendar',
    year,
    month,
    cells,
    todayISO: todayKey,
    prev: { year: prevDate.getFullYear(), month: prevDate.getMonth() + 1 },
    next: { year: nextDate.getFullYear(), month: nextDate.getMonth() + 1 },
    error,
  });
});

module.exports = router;
