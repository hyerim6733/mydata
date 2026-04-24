const express = require('express');
const supabase = require('../db/supabase');

const router = express.Router();

function pad(n) { return n < 10 ? '0' + n : '' + n; }

function defaultDatetimeLocal(dateStr) {
  const d = dateStr ? new Date(dateStr + 'T09:00:00') : new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatKST(isoString) {
  const d = new Date(isoString);
  const weekday = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} (${weekday}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

router.get('/new', (req, res) => {
  res.render('event_new', {
    title: '일정 추가',
    active: 'calendar',
    defaultDatetime: defaultDatetimeLocal(req.query.date),
  });
});

router.post('/', async (req, res) => {
  const { title, content, event_time } = req.body;

  if (!title || !event_time) {
    return res.status(400).render('event_new', {
      title: '일정 추가',
      active: 'calendar',
      defaultDatetime: defaultDatetimeLocal(),
      form: { title, content, event_time },
      error: '제목과 시간은 필수입니다.',
    });
  }

  const { error } = await supabase
    .from('events')
    .insert({
      title: title.trim(),
      content: (content || '').trim() || null,
      event_time: new Date(event_time).toISOString(),
    });

  if (error) {
    return res.status(500).render('event_new', {
      title: '일정 추가',
      active: 'calendar',
      defaultDatetime: defaultDatetimeLocal(),
      form: { title, content, event_time },
      error: '저장 실패: ' + error.message,
    });
  }

  const d = new Date(event_time);
  res.redirect(`/?year=${d.getFullYear()}&month=${d.getMonth() + 1}`);
});

router.get('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('events')
    .select('id, title, content, event_time')
    .eq('id', req.params.id)
    .single();

  if (error || !data) {
    return res.status(404).send('일정을 찾을 수 없습니다.');
  }

  res.render('event_detail', {
    title: data.title,
    active: 'calendar',
    event: data,
    formattedTime: formatKST(data.event_time),
  });
});

router.post('/:id/delete', async (req, res) => {
  const { error } = await supabase
    .from('events')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(500).send('삭제 실패: ' + error.message);
  }
  res.redirect('/');
});

module.exports = router;
