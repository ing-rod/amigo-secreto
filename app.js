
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
const restrictionMessage = $("restriction-message");
const restrictionList = $("restriction-list");

const drawExchange = $("draw-exchange");
const drawButton = $("draw-button");
const drawMessage = $("draw-message");

let currentUser = null;
let exchanges = [];
let participants = [];
let restrictions = [];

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

// INTERCAMBIOS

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
    participantExchange.innerHTML = '<option value="">Primero crea un intercambio</option>';
    restrictionExchange.innerHTML = '<option value="">Primero crea un intercambio</option>';
    drawExchange.innerHTML = '<option value="">Primero crea un intercambio</option>';
    participantList.innerHTML = "";
    restrictionList.innerHTML = "";
    drawButton.disabled = true;
    message(drawMessage, "Primero crea un intercambio.");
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
  const selectedDraw = drawExchange.value;

  const options =
    '<option value="">Selecciona un intercambio</option>' +
    exchanges.map(exchange =>
      `<option value="${escapeHTML(exchange.id)}">${escapeHTML(exchange.nombre)}</option>`
    ).join("");

  participantExchange.innerHTML = options;
  restrictionExchange.innerHTML = options;
  drawExchange.innerHTML = options;

  if (selectedParticipant && exchanges.some(e => e.id === selectedParticipant)) {
    participantExchange.value = selectedParticipant;
  }

  if (selectedRestriction && exchanges.some(e => e.id === selectedRestriction)) {
    restrictionExchange.value = selectedRestriction;
  }

  if (selectedDraw && exchanges.some(e => e.id === selectedDraw)) {
    drawExchange.value = selectedDraw;
  }

  await loadParticipants();
  await refreshDrawStatus();

  if (restrictionExchange.value) {
    await loadRestrictions();
  } else {
    restrictionList.innerHTML =
      "<p class='muted'>Selecciona un intercambio para ver sus participantes.</p>";
  }
}

// PARTICIPANTES

participantExchange.addEventListener("change", loadParticipants);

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
    await loadRestrictions();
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

  participantList.innerHTML = !data || data.length === 0
    ? "<p class='muted'>Todavía no hay participantes registrados.</p>"
    : data.map(person => `
        <article class="exchange-card participant-card">
          <h3>${escapeHTML(person.nombre)}</h3>
          <p><strong>WhatsApp:</strong> ${escapeHTML(person.whatsapp || "No registrado")}</p>
        </article>
      `).join("");
}

// RESTRICCIONES

restrictionExchange.addEventListener("change", () => loadRestrictions());

async function loadRestrictions() {
  const intercambioId = restrictionExchange.value;

  if (!intercambioId) {
    participants = [];
    restrictions = [];
    restrictionList.innerHTML =
      "<p class='muted'>Selecciona un intercambio para ver sus participantes.</p>";
    return;
  }

  restrictionList.innerHTML = "<p>Cargando participantes...</p>";

  const [peopleResult, restrictionsResult] = await Promise.all([
    db.from("participantes")
      .select("id, nombre")
      .eq("intercambio_id", intercambioId)
      .order("nombre", { ascending: true }),

    db.from("restricciones")
      .select("participante_id, no_asignar_id")
      .eq("intercambio_id", intercambioId)
  ]);

  if (peopleResult.error) {
    console.error(peopleResult.error);
    restrictionList.innerHTML = "<p>No se pudieron cargar los participantes.</p>";
    return;
  }

  if (restrictionsResult.error) {
    console.error(restrictionsResult.error);
    restrictionList.innerHTML = "<p>No se pudieron cargar las restricciones.</p>";
    return;
  }

  participants = peopleResult.data || [];
  restrictions = restrictionsResult.data || [];

  renderRestrictions();
}

function isRestricted(personId, otherId) {
  return restrictions.some(item =>
    (item.participante_id === personId && item.no_asignar_id === otherId) ||
    (item.participante_id === otherId && item.no_asignar_id === personId)
  );
}

function renderRestrictions() {
  if (participants.length < 2) {
    restrictionList.innerHTML =
      "<p class='muted'>Necesitas al menos dos participantes para establecer restricciones.</p>";
    return;
  }

  restrictionList.innerHTML = participants.map((person, index) => {
    const choices = participants
      .filter(other => other.id !== person.id)
      .map(other => {
        const checked = isRestricted(person.id, other.id);

        return `
          <label class="restriction-option">
            <input
              type="checkbox"
              data-person="${escapeHTML(person.id)}"
              data-other="${escapeHTML(other.id)}"
              ${checked ? "checked" : ""}
            >
            <span>${escapeHTML(other.nombre)}</span>
          </label>
        `;
      }).join("");

    const count = participants.filter(other =>
      other.id !== person.id && isRestricted(person.id, other.id)
    ).length;

    return `
      <details class="restriction-person" data-person-row="${escapeHTML(person.id)}">
        <summary>
          <span class="restriction-number">${index + 1}</span>
          <span class="restriction-name">${escapeHTML(person.nombre)}</span>
          <span class="restriction-count">${count ? count + " seleccionada(s)" : ""}</span>
        </summary>
        <div class="restriction-options">
          ${choices}
        </div>
      </details>
    `;
  }).join("");
}

// Actualiza solamente los controles relacionados con una pareja.
function updateRestrictionDisplay(personId, otherId) {
  const checked = isRestricted(personId, otherId);

  const relatedCheckboxes = restrictionList.querySelectorAll(
    'input[type="checkbox"][data-person][data-other]'
  );

  relatedCheckboxes.forEach(input => {
    const samePair =
      (input.dataset.person === personId && input.dataset.other === otherId) ||
      (input.dataset.person === otherId && input.dataset.other === personId);

    if (samePair) {
      input.checked = checked;
      input.disabled = false;
    }
  });

  participants.forEach(person => {
    const count = participants.filter(other =>
      other.id !== person.id && isRestricted(person.id, other.id)
    ).length;

    const row = restrictionList.querySelector(
      `details[data-person-row="${CSS.escape(person.id)}"]`
    );

    const counter = row?.querySelector(".restriction-count");

    if (counter) {
      counter.textContent = count ? `${count} seleccionada(s)` : "";
    }
  });
}

restrictionList.addEventListener("change", async event => {
  const checkbox = event.target.closest(
    'input[type="checkbox"][data-person][data-other]'
  );

  if (!checkbox) return;

  const intercambioId = restrictionExchange.value;
  const personId = checkbox.dataset.person;
  const otherId = checkbox.dataset.other;
  const checked = checkbox.checked;
  const previousState = !checked;

  const firstExists = restrictions.some(item =>
    item.participante_id === personId &&
    item.no_asignar_id === otherId
  );

  const secondExists = restrictions.some(item =>
    item.participante_id === otherId &&
    item.no_asignar_id === personId
  );

  checkbox.disabled = true;

  restrictionList.querySelectorAll('input[type="checkbox"]').forEach(input => {
    if (
      (input.dataset.person === personId && input.dataset.other === otherId) ||
      (input.dataset.person === otherId && input.dataset.other === personId)
    ) {
      input.disabled = true;
    }
  });

  message(
    restrictionMessage,
    checked ? "Guardando restricción..." : "Actualizando restricción..."
  );

  let error = null;

  if (checked) {
    const rowsToInsert = [];

    if (!firstExists) {
      rowsToInsert.push({
        intercambio_id: intercambioId,
        participante_id: personId,
        no_asignar_id: otherId
      });
    }

    if (!secondExists) {
      rowsToInsert.push({
        intercambio_id: intercambioId,
        participante_id: otherId,
        no_asignar_id: personId
      });
    }

    if (rowsToInsert.length) {
      const result = await db.from("restricciones").insert(rowsToInsert);
      error = result.error;
    }
  } else {
    const first = await db.from("restricciones")
      .delete()
      .eq("intercambio_id", intercambioId)
      .eq("participante_id", personId)
      .eq("no_asignar_id", otherId);

    const second = await db.from("restricciones")
      .delete()
      .eq("intercambio_id", intercambioId)
      .eq("participante_id", otherId)
      .eq("no_asignar_id", personId);

    error = first.error || second.error;
  }

  if (error) {
    console.error(error);

    checkbox.checked = previousState;

    restrictionList.querySelectorAll('input[type="checkbox"]').forEach(input => {
      if (
        (input.dataset.person === personId && input.dataset.other === otherId) ||
        (input.dataset.person === otherId && input.dataset.other === personId)
      ) {
        input.checked = previousState;
        input.disabled = false;
      }
    });

    message(
      restrictionMessage,
      "No se pudo guardar el cambio: " + error.message,
      true
    );

    return;
  }

  // Actualizar los datos locales sin reconstruir la lista.
  if (checked) {
    if (!firstExists) {
      restrictions.push({
        participante_id: personId,
        no_asignar_id: otherId
      });
    }

    if (!secondExists) {
      restrictions.push({
        participante_id: otherId,
        no_asignar_id: personId
      });
    }
  } else {
    restrictions = restrictions.filter(item =>
      !(
        (item.participante_id === personId && item.no_asignar_id === otherId) ||
        (item.participante_id === otherId && item.no_asignar_id === personId)
      )
    );
  }

  updateRestrictionDisplay(personId, otherId);

  message(restrictionMessage, "Restricción actualizada correctamente.");
});

// REALIZAR SORTEO

drawExchange.addEventListener("change", refreshDrawStatus);

async function refreshDrawStatus() {
  const intercambioId = drawExchange.value;

  if (!intercambioId) {
    drawButton.disabled = true;
    drawButton.textContent = "Realizar sorteo";
    message(drawMessage, "Selecciona un intercambio para continuar.");
    return;
  }

  drawButton.disabled = true;
  message(drawMessage, "Verificando el estado del sorteo...");

  const { data, error } = await db
    .from("asignaciones")
    .select("id")
    .eq("intercambio_id", intercambioId)
    .limit(1);

  if (error) {
    console.error(error);
    message(
      drawMessage,
      "No se pudo verificar si el sorteo ya fue realizado. Intenta nuevamente.",
      true
    );
    return;
  }

  if (data && data.length > 0) {
    message(drawMessage, "Este intercambio ya tiene un sorteo realizado. No se puede repetir.");
    drawButton.disabled = true;
    drawButton.textContent = "Sorteo realizado";
    return;
  }

  drawButton.disabled = false;
  drawButton.textContent = "Realizar sorteo";
  message(drawMessage, "Aún no se ha realizado el sorteo. Puedes continuar cuando estés listo.");
}

drawButton.addEventListener("click", async () => {
  const intercambioId = drawExchange.value;

  if (!currentUser || !intercambioId) {
    message(drawMessage, "Selecciona un intercambio.", true);
    return;
  }

  const selectedExchange = exchanges.find(exchange => exchange.id === intercambioId);

  if (!selectedExchange) {
    message(drawMessage, "No se encontró el intercambio seleccionado.", true);
    return;
  }

  const confirmed = window.confirm(
    `¿Estás seguro de realizar el sorteo de "${selectedExchange.nombre}"?\n\n` +
    "Esta acción asignará un destinatario a cada participante y no se podrá repetir."
  );

  if (!confirmed) return;

  drawButton.disabled = true;
  message(drawMessage, "Realizando el sorteo. Por favor espera...");

  const { data, error } = await db.rpc("realizar_sorteo", {
    p_intercambio_id: intercambioId
  });

  if (error) {
    console.error(error);
    drawButton.disabled = false;

    const detail = error.message || "Ocurrió un error inesperado.";

    if (detail.includes("No existe una combinación posible")) {
      message(
        drawMessage,
        "No se pudo realizar el sorteo: las restricciones actuales no permiten una combinación válida. Revisa las restricciones e inténtalo nuevamente.",
        true
      );
    } else if (detail.includes("ya tiene asignaciones")) {
      message(
        drawMessage,
        "Este intercambio ya tiene un sorteo realizado. No se puede repetir.",
        true
      );
      drawButton.disabled = true;
      drawButton.textContent = "Sorteo realizado";
    } else {
      message(drawMessage, "No se pudo realizar el sorteo: " + detail, true);
    }
    return;
  }

  drawButton.textContent = "Sorteo realizado";
  drawButton.disabled = true;
  message(
    drawMessage,
    `¡Sorteo realizado correctamente! Se asignaron ${data} participantes.`
  );
});

// INICIO DE LA APLICACIÓN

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

// CONSULTA PRIVADA DEL RESULTADO

const resultForm = document.getElementById("result-form");
const participantCode = document.getElementById("participant-code");
const resultButton = document.getElementById("result-button");
const resultMessage = document.getElementById("result-message");
const resultCard = document.getElementById("result-card");
const resultName = document.getElementById("result-name");

if (resultForm) {
  resultForm.addEventListener("submit", async event => {
    event.preventDefault();

    const codigo = participantCode.value.trim().toUpperCase();

    if (!codigo) {
      message(resultMessage, "Escribe tu código de acceso.", true);
      return;
    }

    resultButton.disabled = true;
    resultCard.hidden = true;
    message(resultMessage, "Consultando tu resultado...");

    try {
      const { data, error } = await db.rpc("consultar_resultado", {
        p_codigo: codigo
      });

      if (error) {
        console.error(error);
        message(resultMessage, "No fue posible consultar el resultado. Inténtalo nuevamente.", true);
        return;
      }

      if (!data || data.length === 0) {
        message(resultMessage, "El código no es válido. Verifica que lo hayas escrito correctamente.", true);
        return;
      }

      resultName.textContent = data[0].destinatario;
      resultCard.hidden = false;
      message(resultMessage, "");
    } catch (error) {
      console.error(error);
      message(resultMessage, "Ocurrió un error al consultar el resultado.", true);
    } finally {
      resultButton.disabled = false;
    }
  });

  participantCode.addEventListener("input", () => {
    resultCard.hidden = true;
    message(resultMessage, "");
  });
}
