/* Keep date math independent of browser timezone and reserve half-open intervals [arrival, departure). */
window.DemoBooking = (() => {
  const day = 86400000;
  const dateParts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const part = type => dateParts.find(entry => entry.type === type).value;
  const today = [part('year'), part('month'), part('day')].join('-');
  const timestamp = date => Date.parse(date + 'T00:00:00Z');
  const addDays = (date, count) => new Date(timestamp(date) + count * day).toISOString().slice(0, 10);
  const nights = ({ arrival, departure }) => (timestamp(departure) - timestamp(arrival)) / day;
  const initial = { arrival: addDays(today, 1), departure: addDays(today, 3), guests: 2 };
  const error = stay => {
    if (!stay.arrival || !stay.departure) return 'Укажите обе даты.';
    if (stay.arrival < today) return 'Выберите заезд на сегодня или позже.';
    if (nights(stay) < 1) return 'Дата выезда должна быть позже даты заезда.';
    return '';
  };
  const isOccupied = (room, stay) => room.occupied.some(([start, end]) =>
    stay.arrival < addDays(today, end) && stay.departure > addDays(today, start)
  );
  const status = (room, stay) => {
    if (error(stay)) return 'unset';
    if (isOccupied(room, stay)) return 'booked';
    if (stay.guests > room.capacity) return 'capacity';
    return 'free';
  };
  const nextDates = (room, stay) => {
    const length = Math.max(1, nights(stay) || nights(initial));
    for (let offset = 0; offset <= 60; offset++) {
      const arrival = addDays(stay.arrival || initial.arrival, offset);
      const candidate = { ...stay, arrival, departure: addDays(arrival, length) };
      if (status(room, candidate) === 'free') return candidate;
    }
    return null;
  };
  const total = (room, stay) => room.rate * nights(stay);

  return { today, addDays, initial, nights, error, status, nextDates, total };
})();
