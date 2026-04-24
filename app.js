require('dotenv').config();

const path = require('path');
const express = require('express');
const ejs = require('ejs');

const calendarRouter = require('./routes/calendar');
const eventsRouter = require('./routes/events');
const weightRouter = require('./routes/weight');
const healthRouter = require('./routes/health');

const app = express();

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use((req, res, next) => {
  const originalRender = res.render.bind(res);
  res.render = (view, options = {}, callback) => {
    const viewPath = path.join(app.get('views'), view + '.ejs');
    ejs.renderFile(viewPath, options, (err, body) => {
      if (err) return next(err);
      originalRender('layout', { ...options, body }, callback);
    });
  };
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', calendarRouter);
app.use('/events', eventsRouter);
app.use('/weight', weightRouter);
app.use('/health', healthRouter);

app.use((req, res) => {
  res.status(404).send('Not Found');
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Server Error: ' + err.message);
});

module.exports = app;
