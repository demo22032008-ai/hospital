// ============================================================
//  firebase-config.js  –  Firebase Compat SDK (no ES modules)
//  Works with file:// — no local server needed
// ============================================================

const firebaseConfig = {
  apiKey:            "AIzaSyCyF2y8RWbN-o0UD7gCei-EFiVUcfA-1MU",
  authDomain:        "demohospital-24b25.firebaseapp.com",
  projectId:         "demohospital-24b25",
  storageBucket:     "demohospital-24b25.firebasestorage.app",
  messagingSenderId: "943302058428",
  appId:             "1:943302058428:web:e5002d0f6f1e4d2a2d8bb9"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// ── Firestore helpers (global, used by patient.js & doctor.js) ──

/**
 * Create appointment → maps to POST /api/create_appointment.php
 */
async function createAppointment(data) {
  const ref = await db.collection("appointments").add({
    patient_name: data.patient_name,
    age:          Number(data.age),
    symptoms:     data.symptoms,
    slot_time:    data.slot_time,
    meet_link:    "",
    transcript:   "",
    soap_notes:   "",
    status:       "Scheduled",
    created_at:   firebase.firestore.FieldValue.serverTimestamp()
  });
  return ref.id;
}

/**
 * Fetch all appointments, ordered by slot_time
 * Optional statusFilter: "Scheduled" | "In Progress" | "Completed"
 * Maps to GET /api/get_appointments.php
 */
async function getAppointments(statusFilter) {
  let query = db.collection("appointments").orderBy("slot_time");
  if (statusFilter) {
    query = db.collection("appointments")
              .where("status", "==", statusFilter)
              .orderBy("slot_time");
  }
  const snap = await query.get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/**
 * Update any fields on an appointment document
 */
async function updateAppointment(id, fields) {
  await db.collection("appointments").doc(id).update(fields);
}
