// ============================================================
//  patient.js  –  Patient Portal logic (no ES module imports)
//  Depends on: firebase-config.js loaded before this file
// ============================================================

// ── Live clock ───────────────────────────────────────────────
function startClock() {
  const el = document.getElementById('live-clock');
  const tick = () => {
    el.textContent = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  };
  tick();
  setInterval(tick, 1000);
}

// ── Toast helper ─────────────────────────────────────────────
function showToast(msg, type) {
  type = type || 'success';
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  t.innerHTML = '<span>' + (icons[type] || '💬') + '</span><span>' + msg + '</span>';
  container.appendChild(t);
  setTimeout(function () { t.remove(); }, 3800);
}

// ── Escape HTML ───────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Format slot time ─────────────────────────────────────────
function fmtSlot(slotTime) {
  if (!slotTime) return '—';
  try {
    return new Date(slotTime).toLocaleString('en-IN', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  } catch (e) { return slotTime; }
}

// ── Render upcoming appointment ───────────────────────────────
function renderUpcoming(appts) {
  const container = document.getElementById('upcoming-container');
  const upcoming = appts.filter(function (a) {
    return a.status === 'Scheduled' || a.status === 'In Progress';
  });

  if (!upcoming.length) {
    container.innerHTML =
      '<div class="empty-state">' +
      '<div class="empty-state-icon">🗓️</div>' +
      '<div class="empty-state-text">No upcoming appointments.<br>Book one on the left!</div>' +
      '</div>';
    return;
  }

  const a = upcoming[0];
  const badgeClass = a.status === 'In Progress' ? 'badge-inprogress' : 'badge-scheduled';

  container.innerHTML =
    '<div class="appt-card">' +
    '  <div class="appt-card-top">' +
    '    <div>' +
    '      <div class="appt-patient-name">' + escHtml(a.patient_name) + '</div>' +
    '      <div class="appt-meta">' +
    '        <span class="appt-meta-item">🎂 Age ' + a.age + '</span>' +
    '        <span class="appt-meta-item">🕐 ' + fmtSlot(a.slot_time) + '</span>' +
    '      </div>' +
    '    </div>' +
    '    <span class="badge ' + badgeClass + '"><span class="badge-dot"></span>' + a.status + '</span>' +
    '  </div>' +
    '  <div>' +
    '    <div class="text-sm text-muted" style="margin-bottom:6px;">Chief Complaint</div>' +
    '    <span class="appt-symptoms-pill">' + escHtml(a.symptoms) + '</span>' +
    '  </div>' +
    '  <div class="appt-actions">' +
    '    <button class="btn btn-primary btn-sm" onclick="joinConsultation(\'' + a.id + '\')">' +
    '      📹 Join Consultation</button>' +
    '    <button class="btn btn-ghost btn-sm" onclick="showToast(\'Reminder set! 15 min before slot ⏰\',\'info\')">' +
    '      🔔 Set Reminder</button>' +
    '  </div>' +
    '</div>';
}

// ── Render past notes ─────────────────────────────────────────
function renderPast(appts) {
  const container = document.getElementById('past-container');
  const past = appts.filter(function (a) { return a.status === 'Completed'; });

  if (!past.length) {
    container.innerHTML =
      '<div class="empty-state">' +
      '<div class="empty-state-icon">📄</div>' +
      '<div class="empty-state-text">No past records yet.<br>Completed consultations appear here.</div>' +
      '</div>';
    return;
  }

  container.innerHTML = past.map(function (a) {
    return '<div class="past-note-item">' +
      '<div class="past-note-date">' + fmtSlot(a.slot_time) + '</div>' +
      '<div class="past-note-content">' +
      '  <strong>' + escHtml(a.patient_name) + '</strong>' +
      (a.soap_notes
        ? '<div class="text-sm text-muted">' + escHtml(a.soap_notes).substring(0, 120) + '…</div>'
        : '<div class="text-sm text-muted" style="font-style:italic;">No notes recorded.</div>') +
      '</div></div>';
  }).join('');
}

// ── Load appointments ────────────────────────────────────────
function loadPatientAppointments() {
  getAppointments().then(function (appts) {
    renderUpcoming(appts);
    renderPast(appts);
  }).catch(function (err) {
    console.error(err);
    showToast('Failed to load appointments. Check Firebase / Firestore rules.', 'error');
  });
}

// ── Join consultation placeholder ─────────────────────────────
function joinConsultation(id) {
  showToast('Google Meet link will be generated in Phase 2 🎥', 'info');
}

// ── Set min datetime ─────────────────────────────────────────
function setMinSlot() {
  var slotInput = document.getElementById('slot-time');
  var now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  slotInput.min = now.toISOString().slice(0, 16);
}

// ── Booking form submit ───────────────────────────────────────
document.getElementById('booking-form').addEventListener('submit', function (e) {
  e.preventDefault();

  var name     = document.getElementById('patient-name').value.trim();
  var age      = document.getElementById('patient-age').value;
  var symptoms = document.getElementById('symptoms').value.trim();
  var slot     = document.getElementById('slot-time').value;

  if (!name || !age || !symptoms || !slot) {
    showToast('Please fill in all required fields.', 'error');
    return;
  }

  var btn = document.getElementById('submit-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;margin:0;border-width:2px;"></div> Booking…';

  createAppointment({ patient_name: name, age: age, symptoms: symptoms, slot_time: slot })
    .then(function () {
      showToast('Appointment booked for ' + name + '! ✅');
      document.getElementById('booking-form').reset();
      loadPatientAppointments();
    })
    .catch(function (err) {
      console.error(err);
      showToast('Booking failed. Check Firestore rules.', 'error');
    })
    .finally(function () {
      btn.disabled = false;
      btn.innerHTML =
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">' +
        '<path d="M5 12h14M12 5l7 7-7 7"/></svg> Confirm Appointment';
    });
});

// ── Init ─────────────────────────────────────────────────────
startClock();
setMinSlot();
loadPatientAppointments();
