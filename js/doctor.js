// ============================================================
//  doctor.js  –  Doctor Dashboard logic (no ES module imports)
//  Depends on: firebase-config.js loaded before this file
// ============================================================

// ── State ────────────────────────────────────────────────────
var allAppointments = [];
var activeAppt      = null;
var timerInterval   = null;
var timerSeconds    = 0;

// ── Live clock ───────────────────────────────────────────────
function startClock() {
  var el = document.getElementById('live-clock');
  var tick = function () {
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
  var container = document.getElementById('toast-container');
  var t = document.createElement('div');
  t.className = 'toast ' + type;
  var icons = { success: '✅', error: '❌', info: 'ℹ️' };
  t.innerHTML = '<span>' + (icons[type] || '💬') + '</span><span>' + msg + '</span>';
  container.appendChild(t);
  setTimeout(function () { t.remove(); }, 3800);
}

// ── Helpers ───────────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '—';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtSlot(slotTime) {
  if (!slotTime) return '—';
  try {
    return new Date(slotTime).toLocaleString('en-IN', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  } catch (e) { return slotTime; }
}

function badgeFor(status) {
  var map = {
    'Scheduled':   'badge-scheduled',
    'In Progress': 'badge-inprogress',
    'Completed':   'badge-completed'
  };
  var cls = map[status] || 'badge-scheduled';
  return '<span class="badge ' + cls + '"><span class="badge-dot"></span>' + status + '</span>';
}

function pad(n) { return String(n).padStart(2, '0'); }

// ── Stats ─────────────────────────────────────────────────────
function updateStats(appts) {
  document.getElementById('stat-total').textContent =
    appts.length;
  document.getElementById('stat-scheduled').textContent =
    appts.filter(function (a) { return a.status === 'Scheduled'; }).length;
  document.getElementById('stat-inprogress').textContent =
    appts.filter(function (a) { return a.status === 'In Progress'; }).length;
  document.getElementById('stat-completed').textContent =
    appts.filter(function (a) { return a.status === 'Completed'; }).length;
}

// ── Render queue ──────────────────────────────────────────────
function renderQueue(appts) {
  var container = document.getElementById('queue-container');

  if (!appts.length) {
    container.innerHTML =
      '<div class="empty-state">' +
      '<div class="empty-state-icon">🗂️</div>' +
      '<div class="empty-state-text">No appointments in queue yet.</div>' +
      '</div>';
    return;
  }

  container.innerHTML = appts.map(function (a) {
    var initials = a.patient_name
      ? a.patient_name.split(' ').map(function (w) { return w[0]; }).join('').substring(0, 2).toUpperCase()
      : '??';
    var isInProgress = a.status === 'In Progress';
    var isCompleted  = a.status === 'Completed';
    var symptomText  = escHtml(a.symptoms || '').substring(0, 60) +
      ((a.symptoms || '').length > 60 ? '…' : '');

    return '<div class="queue-card ' + (isInProgress ? 'inprogress-card' : '') + '" id="card-' + a.id + '">' +
      '<div class="queue-card-body">' +
      '  <div class="queue-avatar">' + initials + '</div>' +
      '  <div class="queue-info">' +
      '    <div class="queue-name">' + escHtml(a.patient_name) + '</div>' +
      '    <div class="queue-slot">🎂 ' + a.age + ' yrs &nbsp;·&nbsp; 🕐 ' + fmtSlot(a.slot_time) + '</div>' +
      '    <div style="margin-top:5px;"><span class="appt-symptoms-pill" style="font-size:.74rem;">' + symptomText + '</span></div>' +
      '  </div>' +
      '  <div class="queue-actions">' +
      '    ' + badgeFor(a.status) +
      (isCompleted
        ? '    <button class="btn btn-ghost btn-sm" onclick="showToast(\'Consultation already completed ✅\',\'info\')">📋 View</button>'
        : '    <button class="btn btn-primary btn-sm" onclick="startConsultation(\'' + a.id + '\')">' +
            (isInProgress ? '🩺 Resume' : '▶ Start') + '</button>') +
      '  </div>' +
      '</div></div>';
  }).join('');
}

// ── Load queue ────────────────────────────────────────────────
function loadDoctorQueue() {
  document.getElementById('queue-container').innerHTML =
    '<div class="loading-state"><div class="spinner"></div>Loading patient queue…</div>';

  getAppointments().then(function (appts) {
    allAppointments = appts;
    updateStats(allAppointments);
    filterQueue();
  }).catch(function (err) {
    console.error(err);
    document.getElementById('queue-container').innerHTML =
      '<div class="empty-state" style="color:var(--clr-danger);">' +
      '<div class="empty-state-icon">⚠️</div>' +
      '<div class="empty-state-text">Failed to load queue.<br>Check Firestore rules.</div></div>';
    showToast('Failed to load queue', 'error');
  });
}

// ── Filter queue ──────────────────────────────────────────────
function filterQueue() {
  var filter = document.getElementById('filter-status').value;
  var filtered = filter
    ? allAppointments.filter(function (a) { return a.status === filter; })
    : allAppointments;
  renderQueue(filtered);
}

// ── Start / Resume consultation ───────────────────────────────
function startConsultation(id) {
  var appt = allAppointments.find(function (a) { return a.id === id; });
  if (!appt) return;

  if (appt.status === 'Scheduled') {
    updateAppointment(id, { status: 'In Progress' }).then(function () {
      appt.status = 'In Progress';
      updateStats(allAppointments);
      filterQueue();
      activeAppt = appt;
      openWorkspace(appt);
      startTimer();
      showToast('Consultation started for ' + appt.patient_name + ' 🩺');
    }).catch(function () {
      showToast('Failed to update status', 'error');
    });
  } else {
    activeAppt = appt;
    openWorkspace(appt);
    startTimer();
  }
}

// ── Open workspace panel ──────────────────────────────────────
function openWorkspace(appt) {
  var panel = document.getElementById('workspace-panel');
  panel.classList.add('open');
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  document.getElementById('ws-patient-name').textContent   = appt.patient_name;
  document.getElementById('ws-patient-subline').textContent = 'Age ' + appt.age + ' · ' + fmtSlot(appt.slot_time);
  document.getElementById('ws-name').textContent     = appt.patient_name;
  document.getElementById('ws-age').textContent      = appt.age + ' years';
  document.getElementById('ws-symptoms').textContent = appt.symptoms || '—';
  document.getElementById('ws-slot').textContent     = fmtSlot(appt.slot_time);
  document.getElementById('ws-status-cell').innerHTML = badgeFor(appt.status);

  var meetAnchor = document.getElementById('meet-link-anchor');
  if (appt.meet_link) {
    meetAnchor.href = appt.meet_link;
    meetAnchor.textContent = appt.meet_link;
  } else {
    meetAnchor.href = '#';
    meetAnchor.textContent = 'Google Meet link will be generated in Phase 2 🔗';
  }

  document.getElementById('clinical-notes').value = appt.soap_notes || '';
}

// ── Close workspace ───────────────────────────────────────────
function closeWorkspace() {
  document.getElementById('workspace-panel').classList.remove('open');
  stopTimer();
  activeAppt = null;
}

// ── Timer ─────────────────────────────────────────────────────
function startTimer() {
  stopTimer();
  timerSeconds = 0;
  updateTimerDisplay();
  timerInterval = setInterval(function () {
    timerSeconds++;
    updateTimerDisplay();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}

function updateTimerDisplay() {
  var h = Math.floor(timerSeconds / 3600);
  var m = Math.floor((timerSeconds % 3600) / 60);
  var s = timerSeconds % 60;
  var el = document.getElementById('consult-timer');
  el.textContent = pad(h) + ':' + pad(m) + ':' + pad(s);
  el.className = 'timer-digits' + (timerSeconds >= 1800 ? ' warning' : '');
}

// ── Join Meet ─────────────────────────────────────────────────
function joinMeet() {
  var link = activeAppt && activeAppt.meet_link;
  if (link && link.startsWith('http')) {
    window.open(link, '_blank');
  } else {
    showToast('Google Meet integration coming in Phase 2 🎥', 'info');
  }
}

// ── Save clinical notes ───────────────────────────────────────
function saveNotes() {
  if (!activeAppt) return;
  var notes = document.getElementById('clinical-notes').value;
  updateAppointment(activeAppt.id, { soap_notes: notes }).then(function () {
    activeAppt.soap_notes = notes;
    showToast('Clinical notes saved ✅');
  }).catch(function () { showToast('Failed to save notes', 'error'); });
}

// ── Save SOAP notes ───────────────────────────────────────────
function saveSOAP() {
  if (!activeAppt) return;
  var soap = [
    'S: ' + document.getElementById('soap-s').value,
    'O: ' + document.getElementById('soap-o').value,
    'A: ' + document.getElementById('soap-a').value,
    'P: ' + document.getElementById('soap-p').value
  ].join('\n\n');
  updateAppointment(activeAppt.id, { soap_notes: soap }).then(function () {
    activeAppt.soap_notes = soap;
    showToast('SOAP notes saved ✅');
  }).catch(function () { showToast('Failed to save SOAP notes', 'error'); });
}

// ── Finish consultation ───────────────────────────────────────
function finishConsultation() {
  if (!activeAppt) return;
  if (!confirm('Mark consultation with ' + activeAppt.patient_name + ' as Complete?')) return;

  updateAppointment(activeAppt.id, { status: 'Completed' }).then(function () {
    activeAppt.status = 'Completed';
    var idx = allAppointments.findIndex(function (a) { return a.id === activeAppt.id; });
    if (idx !== -1) allAppointments[idx].status = 'Completed';
    updateStats(allAppointments);
    filterQueue();
    closeWorkspace();
    showToast('Consultation marked Complete ✅');
  }).catch(function () { showToast('Failed to complete consultation', 'error'); });
}

// ── Copy transcript ───────────────────────────────────────────
function copyTranscript() {
  var txt = document.getElementById('transcript-viewer').innerText;
  navigator.clipboard.writeText(txt).then(function () {
    showToast('Transcript copied 📋');
  });
}

// ── Tab switcher ──────────────────────────────────────────────
function switchTab(btn, panelId) {
  document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
  document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
  btn.classList.add('active');
  document.getElementById(panelId).classList.add('active');
}

// ── Init ──────────────────────────────────────────────────────
startClock();
loadDoctorQueue();
