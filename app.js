
const db = supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_PUBLISHABLE_KEY
);

const $ = id => document.getElementById(id);

const loginView = $("login-view");
const dashboardView = $("dashboard-view");
const loginForm = $("login-form");
const loginButton = $("login-button");
const loginMessage = $("message");
const logoutButton = $("logout-button");

const exchangeForm = $("exchange-form");
const exchangeMessage = $("exchange-message");
const exchangeList = $("exchange-list");
const createButton = $("create-button");

const participantForm = $("participant-form");
const participantExchange = $("participant-exchange");
const participantName = $("participant-name");
const participantWhatsapp = $("participant-whatsapp");
const participantButton = $("participant-button");
const participantMessage = $("participant-message");
const participantList = $("participant-list");

const restrictionExchange = $("restriction-exchange");
const restrictionForm = $("restriction-form");
const restrictionPersonOne = $("restriction-person-one");
const restrictionPersonTwo = $("restriction-person-two");
const restrictionButton = $("restriction-button");
const restrictionMessage = $("restriction-message");
const restrictionList = $("restriction-list");

let currentUser = null;
let exchanges = [];
let participants = [];

function message(element, text, error = false) {
  element.textContent = text;
  element.style.color = error ? "#b42318" : "#26734d";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showDashboard(user) {
  currentUser = user;
  loginView.hidden = true;
  dashboardView.hidden = false;
  dashboardView.classList.remove("hidden");

  const intro = document.querySelector(".intro");
  if (intro) intro.hidden = true;

  loadExchanges();
}

function showLogin() {
  currentUser = null;
  dashboardView.hidden = true;
  loginView.hidden = false;

  const intro = document.querySelector(".intro");
  if (intro) intro.hidden = false;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  loginButton.disabled = true;
  message(loginMessage, "Verificando acceso...");

  const { data, error } = await db.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });

  loginButton.disabled = false;

  if (error) {
    message(loginMessage, "No fue posible iniciar sesión. Verifica tus datos.", true);
    return;
  }

  message(loginMessage, "");
  showDashboard(data.user);
});

$("reset-button").addEventListener("click", async () => {
  const email = $("email").value.trim();

  if (!email) {
    message(loginMessage, "Escribe tu correo electrónico primero.", true);
    return;
  }

  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });

  message(
    loginMessage,
    error ? error.message : "Si el correo está registrado, recibirás instrucciones.",
    !!error
  );
});

logoutButton.addEventListener("click", async () => {
  const { error } = await db.auth.signOut();

  if (error) {
    message(exchangeMessage, "No se pudo cerrar la sesión.", true);
    return;
  }

  showLogin();
});

exchangeForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) return;

  const nombre = $("exchange-name").value.trim();

  if (!nombre) {
    message(exchangeMessage, "Escribe el nombre del intercambio.", true);
    return;
  }

  createButton.disabled = true;
  message(exchangeMessage, "Creando intercambio...");

  const presupuesto = $("exchange-budget").value.trim();

  const { error } = await db.from("intercambios").insert({
    organizador_id: currentUser.id,
    nombre,
    descripcion: $("exchange-description").value.trim(),
    fecha_evento: $("exchange-date").value || null,
    presupuesto: presupuesto ? Number(presupuesto) : null,
    moneda: $("exchange-currency").value
  });

  createButton.disabled = false;

  if (error) {
    console.error(error);
    message(exchangeMessage, "No se pudo crear el intercambio: " + error.message, true);
    return;
  }

  exchangeForm.reset();
  message(exchangeMessage, "¡Intercambio creado correctamente!");
  await loadExchanges();
});

async function loadExchanges() {
  if (!currentUser) return;

  exchangeList.innerHTML = "<p>Cargando intercambios...</p>";

  const { data, error } = await db
    .from("intercambios")
    .select("*")
    .eq("organizador_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    exchangeList.innerHTML = "<p>No se pudieron cargar los intercambios.</p>";
    return;
  }

  exchanges = data || [];

  if (!exchanges.length) {
    exchangeList.innerHTML = "<p>Aún no tienes intercambios.</p>";

    participantExchange.innerHTML =
      '<option value="">Primero crea un intercambio</option>';

    restrictionExchange.innerHTML =
      '<option value="">Primero crea un intercambio</option>';

    participantList.innerHTML = "";
    restrictionList.innerHTML = "";
    return;
  }

  exchangeList.innerHTML = exchanges.map(exchange => {
    const fecha = exchange.fecha_evento
      ? new Date(exchange.fecha_evento + "T00:00:00").toLocaleDateString("es-MX")
      : "Sin fecha definida";

    const presupuesto = exchange.presupuesto !== null
      ? `${escapeHTML(exchange.moneda)} ${escapeHTML(exchange.presupuesto)}`
      : "Sin presupuesto definido";

    return `
      <article class="exchange-card">
        <h3>${escapeHTML(exchange.nombre)}</h3>
        <p>${escapeHTML(exchange.descripcion || "Sin descripción")}</p>
        <p><strong>Fecha:</strong> ${fecha}</p>
        <p><strong>Presupuesto:</strong> ${presupuesto}</p>
      </article>
    `;
  }).join("");

  const selectedParticipant = participantExchange.value;
  const selectedRestriction = restrictionExchange.value;

  const options =
    '<option value="">Selecciona un intercambio</option>' +
    exchanges.map(exchange =>
      `<option value="${escapeHTML(exchange.id)}">${escapeHTML(exchange.nombre)}</option>`
    ).join("");

  participantExchange.innerHTML = options;
  restrictionExchange.innerHTML = options;

  if (selectedParticipant && exchanges.some(e => e.id === selectedParticipant)) {
    participantExchange.value = selectedParticipant;
  }

  if (selectedRestriction && exchanges.some(e => e.id === selectedRestriction)) {
    restrictionExchange.value = selectedRestriction;
  }

  await loadParticipants();

  if (restrictionExchange.value) {
    await loadRestrictions();
  }
}

participantExchange.addEventListener("change", async () => {
  await loadParticipants();
});

participantForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) return;

  const intercambioId = participantExchange.value;
  const nombre = participantName.value.trim();
  const whatsapp = participantWhatsapp.value.trim();

  if (!intercambioId) {
    message(participantMessage, "Selecciona un intercambio.", true);
    return;
  }

  if (!nombre) {
    message(participantMessage, "Escribe el nombre del participante.", true);
    return;
  }

  participantButton.disabled = true;
  message(participantMessage, "Registrando participante...");

  const { error } = await db.from("participantes").insert({
    intercambio_id: intercambioId,
    nombre,
    whatsapp: whatsapp || null
  });

  participantButton.disabled = false;

  if (error) {
    console.error(error);
    message(participantMessage, "No se pudo registrar: " + error.message, true);
    return;
  }

  participantForm.reset();
  message(participantMessage, "¡Participante agregado correctamente!");

  await loadParticipants();

  if (restrictionExchange.value === intercambioId) {
    await loadRestrictionParticipants();
  }
});

async function loadParticipants() {
  const intercambioId = participantExchange.value;

  if (!intercambioId) {
    participantList.innerHTML =
      "<p class='muted'>Selecciona un intercambio para ver sus participantes.</p>";
    return;
  }

  participantList.innerHTML = "<p>Cargando participantes...</p>";

  const { data, error } = await db
    .from("participantes")
    .select("id, nombre, whatsapp, created_at")
    .eq("intercambio_id", intercambioId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error(error);
    participantList.innerHTML =
      "<p>No se pudieron cargar los participantes: " +
      escapeHTML(error.message) + "</p>";
    return;
  }

  if (!data || data.length === 0) {
    participantList.innerHTML =
      "<p class='muted'>Todavía no hay participantes registrados.</p>";
    return;
  }

  participantList.innerHTML = data.map(person => `
    <article class="exchange-card participant-card">
      <h3>${escapeHTML(person.nombre)}</h3>
      <p><strong>WhatsApp:</strong> ${escapeHTML(person.whatsapp || "No registrado")}</p>
    </article>
  `).join("");
}

// ===============================
// MÓDULO DE RESTRICCIONES
// ===============================

restrictionExchange.addEventListener("change", async () => {
  restrictionPersonOne.innerHTML =
    '<option value="">Selecciona un participante</option>';

  restrictionPersonTwo.innerHTML =
    '<option value="">Selecciona un participante</option>';

  await loadRestrictionParticipants();
  await loadRestrictions();
});

async function loadRestrictionParticipants() {
  const intercambioId = restrictionExchange.value;

  if (!intercambioId) {
    participants = [];
    return;
  }

  const { data, error } = await db
    .from("participantes")
    .select("id, nombre")
    .eq("intercambio_id", intercambioId)
    .order("nombre", { ascending: true });

  if (error) {
    console.error(error);
    message(restrictionMessage, "No se pudieron cargar los participantes.", true);
    return;
  }

  participants = data || [];

  const options =
    '<option value="">Selecciona un participante</option>' +
    participants.map(person =>
      `<option value="${escapeHTML(person.id)}">${escapeHTML(person.nombre)}</option>`
    ).join("");

  restrictionPersonOne.innerHTML = options;
  restrictionPersonTwo.innerHTML = options;
}

restrictionForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) return;

  const intercambioId = restrictionExchange.value;
  const personaUno = restrictionPersonOne.value;
  const personaDos = restrictionPersonTwo.value;

  if (!intercambioId) {
    message(restrictionMessage, "Selecciona un intercambio.", true);
    return;
  }

  if (!personaUno || !personaDos) {
    message(restrictionMessage, "Selecciona a los dos participantes.", true);
    return;
  }

  if (personaUno === personaDos) {
    message(restrictionMessage, "Debes seleccionar dos personas diferentes.", true);
    return;
  }

  restrictionButton.disabled = true;
  message(restrictionMessage, "Guardando restricción...");

  const { data: existing, error: searchError } = await db
    .from("restricciones")
    .select("participante_id, no_asignar_id")
    .eq("intercambio_id", intercambioId)
    .or(
      `and(participante_id.eq.${personaUno},no_asignar_id.eq.${personaDos}),and(participante_id.eq.${personaDos},no_asignar_id.eq.${personaUno})`
    );

  if (searchError) {
    console.error(searchError);
    restrictionButton.disabled = false;
    message(restrictionMessage, "No se pudo verificar la restricción: " + searchError.message, true);
    return;
  }

  if (existing && existing.length > 0) {
    restrictionButton.disabled = false;
    message(restrictionMessage, "Esta restricción ya está registrada.", true);
    return;
  }

  const { error } = await db.from("restricciones").insert([
    {
      intercambio_id: intercambioId,
      participante_id: personaUno,
      no_asignar_id: personaDos
    },
    {
      intercambio_id: intercambioId,
      participante_id: personaDos,
      no_asignar_id: personaUno
    }
  ]);

  restrictionButton.disabled = false;

  if (error) {
    console.error(error);
    message(restrictionMessage, "No se pudo guardar: " + error.message, true);
    return;
  }

  restrictionForm.reset();
  message(restrictionMessage, "¡Restricción guardada en ambos sentidos!");
  await loadRestrictions();
});

async function loadRestrictions() {
  const intercambioId = restrictionExchange.value;

  if (!intercambioId) {
    restrictionList.innerHTML =
      "<p class='muted'>Selecciona un intercambio para ver sus restricciones.</p>";
    return;
  }

  restrictionList.innerHTML = "<p>Cargando restricciones...</p>";

  const { data, error } = await db
    .from("restricciones")
    .select("participante_id, no_asignar_id")
    .eq("intercambio_id", intercambioId);

  if (error) {
    console.error(error);
    restrictionList.innerHTML =
      "<p>No se pudieron cargar las restricciones: " +
      escapeHTML(error.message) + "</p>";
    return;
  }

  if (!data || data.length === 0) {
    restrictionList.innerHTML =
      "<p class='muted'>Todavía no hay restricciones registradas.</p>";
    return;
  }

  const shown = new Set();
  const rows = [];

  data.forEach(item => {
    const pair = [item.participante_id, item.no_asignar_id].sort().join("|");

    if (shown.has(pair)) return;
    shown.add(pair);

    const personOne = participants.find(p => p.id === item.participante_id);
    const personTwo = participants.find(p => p.id === item.no_asignar_id);

    if (personOne && personTwo) {
      rows.push(`
        <article class="exchange-card">
          <p><strong>${escapeHTML(personOne.nombre)}</strong> y
          <strong>${escapeHTML(personTwo.nombre)}</strong></p>
          <p class="muted">No pueden asignarse entre sí.</p>
        </article>
      `);
    }
  });

  restrictionList.innerHTML = rows.length
    ? rows.join("")
    : "<p class='muted'>No hay restricciones para mostrar.</p>";
}

async function initializeApp() {
  const { data, error } = await db.auth.getSession();

  if (error || !data.session) {
    showLogin();
    return;
  }

  showDashboard(data.session.user);
}

db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_IN" && session) {
    showDashboard(session.user);
  }

  if (event === "SIGNED_OUT") {
    showLogin();
  }
});

initializeApp();
