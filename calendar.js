// Cox Landing Hidden Gem — Public Availability Calendar
// Data served from static /data/calendar.json (updated by Tasklet on every change)
// Hold requests sent to Tasklet webhook

const CLHG_WEBHOOK = 'WEBHOOK_URL_PLACEHOLDER';

let calState = { blockedDates: [], heldDates: [], confirmedDates: [] };
let publicCal = null;
let selectedHoldDate = null;

// Convert flat dates array from static JSON → legacy calState format
function parseCalendarData(data) {
  const state = { blockedDates: [], heldDates: [], confirmedDates: [] };
  (data.dates || []).forEach(d => {
    if (d.status === 'blocked') {
      state.blockedDates.push(d.date);
    } else if (d.status === 'held') {
      state.heldDates.push({ date: d.date, name: d.holdName || '', email: d.holdEmail || '' });
    } else if (d.status === 'confirmed') {
      state.confirmedDates.push({ date: d.date, name: d.holdName || '', email: d.holdEmail || '' });
    }
  });
  return state;
}

async function loadCalendarState() {
  try {
    const res = await fetch('/data/calendar.json?_=' + Date.now());
    if (res.ok) {
      const data = await res.json();
      calState = parseCalendarData(data);
    }
  } catch (e) {
    // Graceful fallback — show all available
  }
  if (publicCal) publicCal.refetchEvents();
}

function getDateStatus(dateStr) {
  if (calState.blockedDates.includes(dateStr)) return 'blocked';
  if (calState.confirmedDates.some(d => d.date === dateStr)) return 'confirmed';
  if (calState.heldDates.some(d => d.date === dateStr)) return 'held';
  return 'available';
}

function getCalEvents() {
  const events = [];
  calState.blockedDates.forEach(d => {
    events.push({ title: 'Unavailable', start: d, allDay: true, classNames: ['cal-blocked'], display: 'background' });
  });
  calState.heldDates.forEach(item => {
    events.push({ title: 'Hold Requested', start: item.date, allDay: true, classNames: ['cal-held'], display: 'background' });
  });
  calState.confirmedDates.forEach(item => {
    events.push({ title: 'Confirmed', start: item.date, allDay: true, classNames: ['cal-confirmed'], display: 'background' });
  });
  return events;
}

function initPublicCalendar() {
  const el = document.getElementById('public-calendar');
  if (!el || typeof FullCalendar === 'undefined') return;

  const today = new Date().toISOString().split('T')[0];

  publicCal = new FullCalendar.Calendar(el, {
    initialView: 'dayGridMonth',
    headerToolbar: { left: 'prev', center: 'title', right: 'next' },
    height: 'auto',
    validRange: { start: today },
    events: getCalEvents,
    dayCellDidMount: (info) => {
      const dateStr = info.date.toISOString().split('T')[0];
      if (dateStr < today) return;
      const status = getDateStatus(dateStr);
      info.el.dataset.status = status;
      if (status === 'available') {
        info.el.title = 'Click to request this date';
      }
    },
    dateClick: (info) => {
      const dateStr = info.dateStr;
      if (dateStr < today) return;
      const status = getDateStatus(dateStr);
      if (status === 'available') openHoldModal(dateStr);
    }
  });

  publicCal.render();
  loadCalendarState();
}

// ─── Hold Request Modal ───
function openHoldModal(dateStr) {
  selectedHoldDate = dateStr;
  const d = new Date(dateStr + 'T12:00:00');
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById('holdDateDisplay').textContent = d.toLocaleDateString('en-US', opts);
  document.getElementById('holdDateInput').value = dateStr;
  document.getElementById('holdModal').classList.add('open');
  document.getElementById('holdForm').style.display = 'block';
  document.getElementById('holdSuccess').style.display = 'none';
}

function closeHoldModal() {
  document.getElementById('holdModal').classList.remove('open');
  selectedHoldDate = null;
}

function handleHoldSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);

  const payload = {
    type: 'hold-request',
    name: fd.get('name') || '',
    email: fd.get('email') || '',
    phone: fd.get('phone') || '',
    eventType: fd.get('event-type') || '',
    date: fd.get('date') || selectedHoldDate,
    message: fd.get('message') || ''
  };

  // Fire-and-forget to Tasklet webhook (no-cors: request goes through, response ignored)
  if (CLHG_WEBHOOK && CLHG_WEBHOOK !== 'WEBHOOK_URL_PLACEHOLDER') {
    fetch(CLHG_WEBHOOK, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  // Show success immediately — webhook handles the rest async
  form.style.display = 'none';
  document.getElementById('holdSuccess').style.display = 'block';

  // Optimistically mark as held in local state
  calState.heldDates.push({
    date: payload.date,
    name: payload.name,
    email: payload.email
  });
  if (publicCal) publicCal.refetchEvents();
}

// Close modal on overlay click / Escape
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('holdModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'holdModal') closeHoldModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeHoldModal();
  });
  initPublicCalendar();
});
