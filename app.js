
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

let currentUser = null;
let exchanges = [];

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
    error ? error.message : "Si el correo está registrado, recibirás instrucciones."
    , !!error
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
    participantList.innerHTML = "";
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

  const selected = participantExchange.value;

  participantExchange.innerHTML =
    '<option value="">Selecciona un intercambio</option>' +
    exchanges.map(exchange =>
      `<option value="${escapeHTML(exchange.id)}">${escapeHTML(exchange.nombre)}</option>`
    ).join("");

  if (selected && exchanges.some(exchange => exchange.id === selected)) {
    participantExchange.value = selected;
  }

  if (participantExchange.value) {
    await loadParticipants();
  } else {
    participantList.innerHTML =
      "<p class='muted'>Selecciona un intercambio para ver sus participantes.</p>";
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
    message(
      participantMessage,
      "No se pudo registrar: " + error.message,
      true
    );
    return;
  }

  participantForm.reset();
  message(participantMessage, "¡Participante agregado correctamente!");
  await loadParticipants();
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
