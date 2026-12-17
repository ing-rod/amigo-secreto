
const { createClient } = supabase;

const db = createClient(
  window.SUPABASE_URL,
  window.SUPABASE_PUBLISHABLE_KEY
);

// Elementos de la página
const loginView = document.getElementById("login-view");
const dashboardView = document.getElementById("dashboard-view");

const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-button");
const resetButton = document.getElementById("reset-button");
const loginMessage = document.getElementById("message");

const logoutButton = document.getElementById("logout-button");

const exchangeName = document.getElementById("exchange-name");
const exchangeDescription = document.getElementById("exchange-description");
const exchangeDate = document.getElementById("exchange-date");
const exchangeBudget = document.getElementById("exchange-budget");
const exchangeCurrency = document.getElementById("exchange-currency");
const createButton = document.getElementById("create-button");
const exchangeMessage = document.getElementById("exchange-message");
const exchangeList = document.getElementById("exchange-list");

let currentUser = null;

// Mostrar mensajes
function showMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.style.color = isError ? "#b42318" : "#26734d";
}

// Evitar insertar texto HTML procedente de la base de datos
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// Cambiar entre inicio de sesión y panel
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

// Iniciar sesión
loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  loginButton.disabled = true;
  showMessage(loginMessage, "Verificando acceso...");

  const { data, error } = await db.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: passwordInput.value
  });

  loginButton.disabled = false;

  if (error) {
    showMessage(loginMessage, "No fue posible iniciar sesión. Verifica tus datos.", true);
    return;
  }

  showMessage(loginMessage, "");
  showDashboard(data.user);
});

// Recuperar contraseña
resetButton.addEventListener("click", async () => {
  const email = emailInput.value.trim();

  if (!email) {
    showMessage(loginMessage, "Escribe tu correo electrónico primero.", true);
    return;
  }

  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });

  if (error) {
    showMessage(loginMessage, error.message, true);
  } else {
    showMessage(loginMessage, "Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.");
  }
});

// Cerrar sesión
logoutButton.addEventListener("click", async () => {
  const { error } = await db.auth.signOut();

  if (error) {
    showMessage(exchangeMessage, "No se pudo cerrar la sesión.", true);
    return;
  }

  showLogin();
});

// Crear intercambio
createButton.addEventListener("click", async event => {
  event.preventDefault();

  if (!currentUser) {
    showMessage(exchangeMessage, "Tu sesión ha terminado. Inicia sesión nuevamente.", true);
    return;
  }

  const nombre = exchangeName.value.trim();

  if (!nombre) {
    showMessage(exchangeMessage, "Escribe el nombre del intercambio.", true);
    return;
  }

  createButton.disabled = true;
  showMessage(exchangeMessage, "Creando intercambio...");

  const presupuesto = exchangeBudget.value.trim();

  const nuevoIntercambio = {
    organizador_id: currentUser.id,
    nombre,
    descripcion: exchangeDescription.value.trim(),
    fecha_evento: exchangeDate.value || null,
    presupuesto: presupuesto ? Number(presupuesto) : null,
    moneda: exchangeCurrency.value
  };

  const { error } = await db
    .from("intercambios")
    .insert(nuevoIntercambio);

  createButton.disabled = false;

  if (error) {
    console.error("Error al crear intercambio:", error);
    showMessage(exchangeMessage, "No se pudo crear el intercambio. Intenta nuevamente.", true);
    return;
  }

  showMessage(exchangeMessage, "¡Intercambio creado correctamente!");

  exchangeName.value = "";
  exchangeDescription.value = "";
  exchangeDate.value = "";
  exchangeBudget.value = "";

  await loadExchanges();
});

// Consultar intercambios
async function loadExchanges() {
  if (!currentUser) return;

  exchangeList.innerHTML = "<p>Cargando intercambios...</p>";

  const { data, error } = await db
    .from("intercambios")
    .select("*")
    .eq("organizador_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error al consultar intercambios:", error);
    exchangeList.innerHTML = "<p>No se pudieron cargar los intercambios.</p>";
    return;
  }

  if (!data || data.length === 0) {
    exchangeList.innerHTML = "<p>Aún no tienes intercambios. ¡Crea el primero!</p>";
    return;
  }

  exchangeList.innerHTML = data.map(exchange => {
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
}

// Recuperar sesión al abrir la página
async function initializeApp() {
  const { data, error } = await db.auth.getSession();

  if (error) {
    showLogin();
    return;
  }

  if (data.session) {
    showDashboard(data.session.user);
  } else {
    showLogin();
  }
}

// Detectar cambios de sesión
db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_IN" && session) {
    showDashboard(session.user);
  }

  if (event === "SIGNED_OUT") {
    showLogin();
  }
});

initializeApp();
