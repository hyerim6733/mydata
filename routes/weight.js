const express = require('express');
const supabase = require('../db/supabase');

const router = express.Router();

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function toDateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

router.get('/', async (req, res) => {
  const today = new Date();
  const rangeStart = new Date(today);
  rangeStart.setDate(rangeStart.getDate() - 90);

  const { data: chartRows, error: chartErr } = await supabase
    .from('weights')
    .select('recorded_date, weight')
    .gte('recorded_date', toDateKey(rangeStart))
    .order('recorded_date', { ascending: true });

  const { data: allRows, error: allErr } = await supabase
    .from('weights')
    .select('id, recorded_date, weight, memo')
    .order('recorded_date', { ascending: false });

  res.render('weight', {
    title: '몸무게 관리',
    active: 'weight',
    todayDate: toDateKey(today),
    chartData: (chartRows || []).map((r) => ({ date: r.recorded_date, weight: Number(r.weight) })),
    records: allRows || [],
    error: chartErr?.message || allErr?.message || null,
  });
});

router.post('/', async (req, res) => {
  const { recorded_date, weight, memo } = req.body;

  if (!recorded_date || !weight) {
    return res.redirect('/weight');
  }

  const { error } = await supabase
    .from('weights')
    .upsert(
      {
        recorded_date,
        weight: Number(weight),
        memo: (memo || '').trim() || null,
      },
      { onConflict: 'recorded_date' }
    );

  if (error) {
    console.error(error);
    return res.status(500).send('저장 실패: ' + error.message);
  }
  res.redirect('/weight');
});

router.post('/:id/delete', async (req, res) => {
  const { error } = await supabase
    .from('weights')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(500).send('삭제 실패: ' + error.message);
  }
  res.redirect('/weight');
});

module.exports = router;
