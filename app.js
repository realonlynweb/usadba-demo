(() => {
  const rooms = window.ROOM_DATA;
  const booking = window.DemoBooking;
  const $ = id => document.getElementById(id);
  const searchForm = $('search-form');
  const detailForm = $('detail-form');
  const roomDialog = $('room-dialog');
  const lightbox = $('lightbox');
  const confirmation = $('confirmation');
  const price = new Intl.NumberFormat('ru-RU');
  const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const plurals = new Intl.PluralRules('ru');
  const stateText = { free: 'Свободен', booked: 'Забронирован', capacity: 'Мало мест', unset: 'Выберите даты' };
  const amenityIcons = {
    'Wi-Fi': 'wifi', 'Кухня': 'grill', 'Душ': 'shower', 'Кондиционер': 'air',
    'Стиральная машина': 'washer', 'Холодильник': 'fridge', 'Телевизор': 'tv',
    'Фен': 'air', 'Микроволновая печь': 'tv', 'Чайник': 'grill'
  };

  let search = { ...booking.initial };
  let filter = 'all';
  let activeRoom = null;
  let roomTrigger = null;
  let slide = 0;
  let galleryTrigger = null;
  let confirmationTrigger = null;

  const money = value => price.format(value) + ' ₽';
  const dateLabel = value => dateFormat.format(new Date(value + 'T00:00:00Z')).replace('.', '');
  const calendarFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const rangeLabel = stay => dateLabel(stay.arrival) + ' – ' + dateLabel(stay.departure);
  const quantity = (n, labels) => n + ' ' + (labels[plurals.select(n)] || labels.many);
  const guestsLabel = n => quantity(n, { one: 'гость', few: 'гостя', many: 'гостей' });
  const nightsLabel = n => quantity(n, { one: 'ночь', few: 'ночи', many: 'ночей' });
  const roomCount = n => quantity(n, { one: 'номер', few: 'номера', many: 'номеров' });
  const statusMarkup = (value, label = stateText[value]) => '<span class="status ' + value + '">' + label + '</span>';
  const arrow = '<svg class="icon arrow" aria-hidden="true"><use href="assets/icons.svg#up-right"></use></svg>';
  const photo = (room, index) => 'assets/room-' + room.photo + '-' + index + '.webp';

  function readStay(form) {
    return {
      arrival: form.elements.arrival.value,
      departure: form.elements.departure.value,
      guests: Number(form.elements.guests.value)
    };
  }

  function showDateLabels() {
    searchForm.querySelectorAll('.date-control').forEach(control => {
      const value = control.querySelector('input').value;
      control.querySelector('.date-display').textContent = value ?
        calendarFormat.format(new Date(value + 'T00:00:00Z')) : 'Выберите дату';
    });
  }

  function writeStay(form, stay) {
    form.elements.arrival.min = booking.today;
    form.elements.arrival.value = stay.arrival;
    form.elements.departure.min = stay.arrival ? booking.addDays(stay.arrival, 1) : booking.addDays(booking.today, 1);
    form.elements.departure.value = stay.departure;
    form.elements.guests.value = stay.guests;
    if (form === searchForm) showDateLabels();
  }

  function updateDeparture(form, target) {
    if (target.name !== 'arrival' || !target.value) return;
    const departure = form.elements.departure;
    departure.min = booking.addDays(target.value, 1);
    if (!departure.value || departure.value < departure.min) departure.value = departure.min;
  }

  function updateFieldError(id, message) {
    const error = $(id);
    error.textContent = message;
    error.hidden = !message;
  }

  function filterRooms(nextFilter) {
    filter = nextFilter;
    document.querySelectorAll('[data-filter]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    });
    renderRooms();
  }

  function renderRooms() {
    const visible = rooms.filter(room => filter === 'all' || booking.status(room, search) === filter);
    $('results').textContent = rangeLabel(search) + ' · ' + guestsLabel(search.guests) + ' · ' + roomCount(visible.length);
    $('room-grid').innerHTML = visible.map(room => {
      const status = booking.status(room, search);
      return '<article class="room-card">' +
        '<button type="button" class="frame room-image" data-room="' + room.id + '" aria-label="Подробнее: ' + room.name + ', ' + room.area + ' м²">' +
        '<img src="assets/room-' + room.photo + '-card.webp" width="580" height="370" loading="lazy" alt="Интерьер номера «' + room.name + '»"></button>' +
        '<div class="room-card-row"><h3>' + room.name + '</h3></div>' +
        '<p class="room-meta">' + room.area + ' м² <span aria-hidden="true">·</span> ' + guestsLabel(room.capacity) + '</p>' +
        statusMarkup(status) +
        '<p class="meta-amenities">' + room.amenities.slice(0, 3).join(' · ') + '</p>' +
        '<div class="room-card-bottom"><p><strong>' + money(room.rate) + '</strong> <small>/ ночь</small></p>' +
        '<button type="button" data-room="' + room.id + '" aria-label="Подробнее: ' + room.name + ', ' + room.area + ' м²">Подробнее ' + arrow + '</button></div></article>';
    }).join('');
    if (!visible.length) {
      $('room-grid').innerHTML = '<div class="empty"><p>По этому фильтру на выбранные даты ничего не найдено.</p><button class="button" type="button" data-reset>Показать все номера</button></div>';
    }
  }

  function openRoom(room, trigger) {
    activeRoom = room;
    roomTrigger = trigger;
    $('room-title').textContent = room.name;
    $('room-description').textContent = room.description;
    $('room-amenities').innerHTML = room.amenities.map(name =>
      '<li><svg class="icon" aria-hidden="true"><use href="assets/icons.svg#' + amenityIcons[name] + '"></use></svg>' + name + '</li>'
    ).join('');
    $('room-gallery').innerHTML = [1, 2, 3].map(index =>
      '<button class="frame" type="button" data-slide="' + (index - 1) + '" aria-label="Увеличить фото ' + index + ' из 3">' +
      '<img src="' + photo(room, index) + '" alt="' + room.name + ' · фото ' + index + '">' +
      '<span class="enlarge" aria-hidden="true">' + arrow + '</span></button>'
    ).join('');
    $('room-rate').innerHTML = '<strong>' + money(room.rate) + '</strong> / ночь';
    writeStay(detailForm, search);
    updateDetail();
    roomDialog.showModal();
    roomDialog.querySelector('.dialog-body').scrollTop = 0;
  }

  function updateDetail() {
    const stay = readStay(detailForm);
    const status = booking.status(activeRoom, stay);
    const label = status === 'capacity' ? 'До ' + activeRoom.capacity + ' гостей' : stateText[status];
    const action = { free: 'Забронировать', booked: 'Подобрать другие даты', capacity: 'Изменить число гостей', unset: 'Указать даты' }[status];
    const total = status === 'unset' ? '—' : money(booking.total(activeRoom, stay));
    $('room-meta').innerHTML = '<span>' + activeRoom.area + ' м²</span><span aria-hidden="true">·</span><span>' +
      guestsLabel(activeRoom.capacity) + '</span><span aria-hidden="true">·</span>' + statusMarkup(status, label);
    $('detail-status').innerHTML = statusMarkup(status, label);
    $('night-count').textContent = status === 'unset' ? 'Итого' : nightsLabel(booking.nights(stay));
    $('grand-total').textContent = total;
    $('mobile-total').textContent = total;
    $('book-detail').innerHTML = action + ' ' + arrow;
    $('book-mobile').innerHTML = action + ' ' + arrow;
    updateFieldError('detail-error', booking.error(stay));
  }

  function handleBooking(trigger) {
    const stay = readStay(detailForm);
    const status = booking.status(activeRoom, stay);
    if (status === 'unset') {
      detailForm.reportValidity();
      detailForm.elements.arrival.focus();
      return;
    }
    if (status === 'capacity') {
      detailForm.elements.guests.focus();
      return;
    }
    if (status === 'booked') {
      const next = booking.nextDates(activeRoom, { ...stay, guests: Math.min(stay.guests, activeRoom.capacity) });
      if (next) {
        writeStay(detailForm, { ...next, guests: stay.guests });
        updateDetail();
        updateFieldError('detail-error', 'Предложены ближайшие свободные даты. Проверьте обновлённый расчёт.');
      }
      detailForm.elements.arrival.focus();
      return;
    }
    confirmationTrigger = trigger;
    $('confirmation-summary').textContent = activeRoom.name + ' · ' + rangeLabel(stay) + ' · ' +
      nightsLabel(booking.nights(stay)) + ' · ' + guestsLabel(stay.guests) + ' · ' + money(booking.total(activeRoom, stay));
    confirmation.showModal();
  }

  function showSlide(index) {
    slide = (index + 3) % 3;
    $('gallery-image').src = photo(activeRoom, slide + 1);
    $('gallery-image').alt = activeRoom.name + ' · фото ' + (slide + 1);
    $('gallery-count').textContent = (slide + 1) + ' / 3';
  }

  searchForm.addEventListener('change', event => {
    updateDeparture(searchForm, event.target);
    showDateLabels();
    updateFieldError('search-error', '');
  });
  searchForm.addEventListener('submit', event => {
    event.preventDefault();
    const stay = readStay(searchForm);
    const message = booking.error(stay);
    updateFieldError('search-error', message);
    if (message) return;
    search = stay;
    filterRooms('free');
    $('rooms-title').focus({ preventScroll: true });
    $('rooms').scrollIntoView();
  });
  document.querySelector('.filters').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (button) filterRooms(button.dataset.filter);
  });
  $('room-grid').addEventListener('click', event => {
    const button = event.target.closest('[data-room]');
    if (button) openRoom(rooms.find(room => room.id === button.dataset.room), button);
    if (event.target.closest('[data-reset]')) {
      filterRooms('all');
      document.querySelector('[data-filter="all"]').focus();
    }
  });

  roomDialog.querySelectorAll('[data-close-room]').forEach(button => {
    button.addEventListener('click', () => roomDialog.close());
  });
  roomDialog.addEventListener('close', () => {
    roomTrigger?.focus({ preventScroll: true });
    activeRoom = null;
  });
  detailForm.addEventListener('change', event => {
    updateDeparture(detailForm, event.target);
    updateDetail();
  });
  detailForm.addEventListener('submit', event => {
    event.preventDefault();
    handleBooking($('book-detail'));
  });
  $('book-mobile').addEventListener('click', () => handleBooking($('book-mobile')));
  confirmation.addEventListener('close', () => confirmationTrigger?.focus({ preventScroll: true }));
  $('room-gallery').addEventListener('click', event => {
    const button = event.target.closest('[data-slide]');
    if (!button) return;
    galleryTrigger = button;
    showSlide(Number(button.dataset.slide));
    lightbox.showModal();
    $('gallery-close').focus();
  });
  $('gallery-close').addEventListener('click', () => lightbox.close());
  $('gallery-prev').addEventListener('click', () => showSlide(slide - 1));
  $('gallery-next').addEventListener('click', () => showSlide(slide + 1));
  lightbox.addEventListener('close', () => galleryTrigger?.focus({ preventScroll: true }));
  lightbox.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showSlide(slide - 1);
    if (event.key === 'ArrowRight') showSlide(slide + 1);
  });

  const menuToggle = document.querySelector('.menu-toggle');
  const nav = $('site-nav');
  function toggleMenu(open) {
    nav.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  menuToggle.addEventListener('click', () => toggleMenu(menuToggle.getAttribute('aria-expanded') === 'false'));
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      toggleMenu(false);
      menuToggle.focus();
    }
  });

  writeStay(searchForm, search);
  renderRooms();
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('reveal-ready');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      });
    }, { threshold: .12 });
    document.querySelectorAll('[data-reveal]').forEach(element => observer.observe(element));
  }
})();
