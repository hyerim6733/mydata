const express = require('express');
const supabase = require('../db/supabase');

const router = express.Router();

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function toDateKey(d) {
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

  const rangeStart = toDateKey(firstOfMonth);
  const rangeEnd = toDateKey(new Date(year, month, 1));

  const [itemsRes, checksRes] = await Promise.all([
    supabase
      .from('health_items')
      .select('id, name, icon, sort_order')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('health_checks')
      .select('item_id, log_date')
      .gte('log_date', rangeStart)
      .lt('log_date', rangeEnd),
  ]);

  const error = itemsRes.error?.message || checksRes.error?.message || null;
  const items = itemsRes.data || [];
  const checks = checksRes.data || [];

  const checksByDate = {};
  checks.forEach((c) => {
    if (!checksByDate[c.log_date]) checksByDate[c.log_date] = {};
    checksByDate[c.log_date][c.item_id] = true;
  });

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ date: null });
  const todayKey = toDateKey(new Date());
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${pad(month)}-${pad(day)}`;
    cells.push({
      date: key,
      day,
      isToday: key === todayKey,
      checks: checksByDate[key] || {},
    });
  }

  const prevDate = new Date(year, month - 2, 1);
  const nextDate = new Date(year, month, 1);

  res.render('health', {
    title: '건강 기록',
    active: 'health',
    year,
    month,
    items,
    cells,
    prev: { year: prevDate.getFullYear(), month: prevDate.getMonth() + 1 },
    next: { year: nextDate.getFullYear(), month: nextDate.getMonth() + 1 },
    error,
  });
});

router.post('/items', async (req, res) => {
  const { name, icon } = req.body;
  if (!name || !name.trim()) {
    return res.redirect('/health');
  }

  const { data: maxRow } = await supabase
    .from('health_items')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (maxRow?.sort_order || 0) + 1;

  const { error } = await supabase
    .from('health_items')
    .insert({
      name: name.trim(),
      icon: (icon || '').trim() || null,
      sort_order: nextOrder,
    });

  if (error) return res.status(500).send('추가 실패: ' + error.message);
  res.redirect('/health');
});

router.post('/items/:id/delete', async (req, res) => {
  const { error } = await supabase
    .from('health_items')
    .delete()
    .eq('id', req.params.id);
  if (error) return res.status(500).send('삭제 실패: ' + error.message);
  res.redirect('/health');
});

router.post('/toggle', async (req, res) => {
  const { date, item_id } = req.body || {};
  if (!date || !item_id) {
    return res.status(400).json({ error: 'date and item_id required' });
  }

  const { data: existing, error: findErr } = await supabase
    .from('health_checks')
    .select('id')
    .eq('log_date', date)
    .eq('item_id', item_id)
    .maybeSingle();

  if (findErr) return res.status(500).json({ error: findErr.message });

  if (existing) {
    const { error: delErr } = await supabase
      .from('health_checks')
      .delete()
      .eq('id', existing.id);
    if (delErr) return res.status(500).json({ error: delErr.message });
    return res.json({ checked: false });
  }

  const { error: insErr } = await supabase
    .from('health_checks')
    .insert({ log_date: date, item_id });
  if (insErr) return res.status(500).json({ error: insErr.message });
  return res.json({ checked: true });
});

module.exports = router;
