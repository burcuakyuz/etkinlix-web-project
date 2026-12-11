const istanbulDateTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});
function getIstanbulDateTime(now = new Date()) {
  return istanbulDateTime.format(now).split(' ');
}
function hasReachedEventTime(event, time, now = new Date()) {
  const [today, currentTime] = getIstanbulDateTime(now);
  if (event.event_date !== today) {
    return event.event_date < today;
  }

  return time != null &&
    currentTime >= (time.length === 5 ? `${time}:00` : time);
}

module.exports = { getIstanbulDateTime, hasReachedEventTime };