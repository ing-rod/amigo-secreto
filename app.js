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

// Área para compartir resultados sin mostrar las asignaciones.
let shareExchange = $("share-exchange");
let shareButton = $("share-button");
let shareMessage = $("share-message");
let shareList = $("share-list");
let preparedMessages = [];

function ensureShareSection() {
  if (shareExchange && shareButton && shareMessage && shareList) return;
  const anchor = drawExchange?.closest("section") || dashboardView;
  if (!anchor) return;
  const section = document.createElement("section");
  section.className = "panel share-panel";
  section.innerHTML = `
    <h2>Compartir resultados por WhatsApp</h2>
    <p>Prepara los mensajes privados para cada participante. No se mostrarán las asignaciones.</p>
    <label for="share-exchange">Intercambio</label>
    <select id="share-exchange"><option value="">Selecciona un intercambio</option></select>
    <button id="share-button" type="button">Preparar mensajes</button>
    <p id="share-message" aria-live="polite"></p>
    <div id="share-list"></div>
  `;
  anchor.insertAdjacentElement("afterend", section);
  shareExchange = $("share-exchange");
  shareButton = $("share-button");
  shareMessage = $("share-message");
  shareList = $("share-list");
}
let organizerWishlistExchange = null;
let organizerWishlistContent = null;

function ensureOrganizerWishlistSection() {
  if (organizerWishlistExchange) return;

  const section = document.createElement("section");
  section.className = "panel";
  section.innerHTML = `
    <h2>Listas de deseos de los participantes</h2>
    <label for="organizer-wishlist-exchange">Intercambio</label>
    <select id="organizer-wishlist-exchange">
      <option value="">Selecciona un intercambio</option>
    </select>
    <div id="organizer-wishlist-content"></div>
  `;

  dashboardView.appendChild(section);

  organizerWishlistExchange = $("organizer-wishlist-exchange");
  organizerWishlistContent = $("organizer-wishlist-content");

  organizerWishlistExchange.addEventListener("change", loadOrganizerWishlists);
}

async function loadOrganizerWishlists() {
  const exchangeId = organizerWishlistExchange.value;

  if (!exchangeId) {
    organizerWishlistContent.innerHTML = "";
    return;
  }

  organizerWishlistContent.innerHTML = "<p>Cargando listas...</p>";

  const { data: people, error: peopleError } = await db
    .from("participantes")
    .select("id, nombre")
    .eq("intercambio_id", exchangeId);

  if (peopleError) {
    organizerWishlistContent.textContent = peopleError.message;
    return;
  }

  if (!people || people.length === 0) {
    organizerWishlistContent.innerHTML = "<p>No hay participantes.</p>";
    return;
  }

  const ids = people.map(person => person.id);

  const { data: wishes, error: wishesError } = await db
    .from("listas_deseos")
    .select("id, participante_id, articulo, enlace, notas")
    .in("participante_id", ids);

  if (wishesError) {
    organizerWishlistContent.textContent = wishesError.message;
    return;
  }

  organizerWishlistContent.innerHTML = people.map(person => {
    const items = (wishes || []).filter(
      wish => wish.participante_id === person.id
    );

    return `
      <article class="exchange-card">
        <h3>${escapeHTML(person.nombre)}</h3>
        ${
          items.length
            ? items.map(wish => `
                <p><strong>${escapeHTML(wish.articulo)}</strong></p>
                ${wish.enlace ? `<p><a href="${escapeHTML(wish.enlace)}" target="_blank" rel="noopener">Ver enlace</a></p>` : ""}
                ${wish.notas ? `<p>${escapeHTML(wish.notas)}</p>` : ""}
              `).join("")
            : "<p>Sin deseos registrados.</p>"
        }
      </article>
    `;
  }).join("");
}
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
    if (drawExchange) drawExchange.innerHTML = '<option value="">Primero crea un intercambio</option>';
    participantList.innerHTML = "";
    restrictionList.innerHTML = "";
    if (drawButton) drawButton.disabled = true;
    if (drawMessage) message(drawMessage, "Primero crea un intercambio.");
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
  if (drawExchange) drawExchange.innerHTML = options;
  ensureShareSection();
  if (shareExchange) shareExchange.innerHTML = options;
  bindShareControls();
ensureOrganizerWishlistSection();

if (organizerWishlistExchange) organizerWishlistExchange.innerHTML = options;
  if (selectedParticipant && exchanges.some(e => e.id === selectedParticipant)) {
    participantExchange.value = selectedParticipant;
  }

  if (selectedRestriction && exchanges.some(e => e.id === selectedRestriction)) {
    restrictionExchange.value = selectedRestriction;
  }

  if (drawExchange && selectedDraw && exchanges.some(e => e.id === selectedDraw)) {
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

if (drawExchange) drawExchange.addEventListener("change", refreshDrawStatus);

async function refreshDrawStatus() {
  if (!drawExchange || !drawButton || !drawMessage) return;
  const intercambioId = drawExchange.value;

  if (!intercambioId) {
    drawButton.disabled = true;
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

if (drawButton) drawButton.addEventListener("click", async () => {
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
    `¿Estás seguro de realizar el sorteo de "${selectedExchange.nombre}"?\\n\\n` +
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


// COMPARTIR RESULTADOS: el servidor prepara enlaces privados; la app nunca consulta ni muestra destinatarios.

function normalizeWhatsapp(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length === 10 ? "52" + digits : digits;
}

function bindShareControls() {
  ensureShareSection();
  if (!shareButton || shareButton.dataset.bound === "yes") return;
  shareButton.dataset.bound = "yes";
  shareButton.addEventListener("click", async () => {
    const intercambioId = shareExchange?.value;
    if (!intercambioId) {
      message(shareMessage, "Selecciona un intercambio.", true);
      return;
    }
    shareButton.disabled = true;
    shareList.innerHTML = "";
    message(shareMessage, "Preparando enlaces privados...");
    try {
      const { data, error } = await db.rpc("preparar_mensajes_whatsapp", {
        p_intercambio_id: intercambioId
      });
      if (error) throw error;
      preparedMessages = (data || []).filter(row => row.whatsapp && row.mensaje);
      if (!preparedMessages.length) {
        message(shareMessage, "No hay mensajes disponibles. Verifica que todos tengan WhatsApp registrado y que el sorteo esté realizado.", true);
        return;
      }
      shareList.innerHTML = preparedMessages.map((row, index) => {
        const phone = normalizeWhatsapp(row.whatsapp);
        return `<article class="exchange-card participant-card">
          <h3>${escapeHTML(row.nombre)}</h3>
          <p><strong>WhatsApp:</strong> ${escapeHTML(row.whatsapp)}</p>
          <button type="button" data-share-index="${index}" ${phone.length < 10 ? "disabled" : ""}>Compartir por WhatsApp</button>
          <button type="button" data-copy-index="${index}">Copiar mensaje</button>
        </article>`;
      }).join("");
      message(shareMessage, `Listo. Hay ${preparedMessages.length} mensajes privados preparados.`);
    } catch (error) {
      console.error(error);
      message(shareMessage, "No se pudieron preparar los mensajes: " + (error.message || "Error inesperado"), true);
    } finally {
      shareButton.disabled = false;
    }
  });
  shareList.addEventListener("click", async event => {
  const share = event.target.closest("button[data-share-index]");
  const copy = event.target.closest("button[data-copy-index]");

  const index = share
    ? Number(share.dataset.shareIndex)
    : copy
      ? Number(copy.dataset.copyIndex)
      : -1;

  if (index < 0) return;

  const row = preparedMessages[index];
  if (!row) return;

  const codeMatch = row.mensaje.match(/[?&]codigo=([A-F0-9]{32})/i);

  if (!codeMatch) {
    message(shareMessage, "No se encontró el enlace privado.", true);
    return;
  }

  const mensajeCompleto =
    `¡Hola, ${row.nombre}! Ya está listo tu resultado de Amigo Secreto. ` +
    `Consulta quién te tocó en este enlace privado: ` +
    `https://ing-rod.github.io/amigo-secreto/?codigo=${codeMatch[1]} ` +
    `¡Guarda el secreto!`;

  if (share) {
    const phone = normalizeWhatsapp(row.whatsapp);
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(mensajeCompleto)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (copy) {
    try {
const campoTemporal = document.createElement("textarea");
campoTemporal.value = mensajeCompleto;
campoTemporal.style.position = "fixed";
campoTemporal.style.left = "-9999px";
document.body.appendChild(campoTemporal);
campoTemporal.focus();
campoTemporal.select();
document.execCommand("copy");
campoTemporal.remove();      message(shareMessage, `Mensaje de ${row.nombre} copiado correctamente.`);
    } catch {
      message(shareMessage, "No se pudo copiar el mensaje.", true);
    }
  }
});
}


// ENLACE PRIVADO: el código viene oculto en la URL y se consulta automáticamente.


async function handlePrivateResultLink() {
  const params = new URLSearchParams(window.location.search);
  const code = (params.get("codigo") || "").trim().toUpperCase();
  if (!code) return false;

  document.body.innerHTML = `
    <main class="container" style="max-width:620px;margin:8vh auto;padding:24px;text-align:center">
      <section class="exchange-card" style="padding:32px">
        <h1>Tu Amigo Secreto</h1>
        <div id="countdown" style="background:#315C43;color:#FFF8EF;border-radius:14px;padding:16px;margin:18px 0;">
<p style="margin:0 0 12px;font-weight:bold;color:#FFF8EF;font-size:18px;">🎄 Cuenta regresiva para el intercambio</p>  <div id="countdown-time" style="font-size:1.5rem;font-weight:bold;">
    Calculando...
  </div>
</div>
        <p id="private-result-message">Consultando tu resultado...</p>

        <div id="private-result-card" hidden>
          <h2 id="private-participant-name"></h2>
          <p>Te toca regalarle a:</p>
          <h2 id="private-result-name" style="font-size:2rem"></h2>
          <p id="private-event-date"></p>
          <p id="private-budget"></p>
          <p>¡Guarda el secreto!</p>

          <hr> 

<section style="background:#F8E9E6; border:1px solid #8C2635; border-radius:14px; padding:20px; margin:20px 0;">            <h2>Lista de deseos de mi Amigo Secreto</h2>
            <div id="recipient-wishlist-items">
              <p>Consultando lista de deseos...</p>
            </div>
          </section>

<section style="background:#E8EFE7; border:1px solid #315C43; border-radius:14px; padding:20px; margin:20px 0;">            <h2>Mi lista de deseos 🎁</h2>
            <p>Agrega los regalos que te gustaría recibir.</p>

            <div id="wishlist-form">
              <input id="wishlist-article" type="text"
                placeholder="¿Qué regalo te gustaría?">
              <input id="wishlist-link" type="url"
                placeholder="Enlace del producto (opcional)">
              <textarea id="wishlist-notes"
                placeholder="Detalles adicionales (opcional)"></textarea>
              <button id="wishlist-save" type="button">Agregar a mi lista</button>
              <button id="wishlist-cancel" type="button" hidden>Cancelar edición</button>
            </div>

            <p id="wishlist-message"></p>
            <div id="my-wishlist-items"></div>
          </section>

        
        </div>
      </section>
    </main>`;

  const status = $("private-result-message");

  if (!/^[A-F0-9]{32}$/.test(code)) {
    status.textContent = "Este enlace no es válido. Solicita uno nuevo a quien organiza el intercambio.";
    return true;
  }

  try {
    const { data, error } = await db.rpc("consultar_resultado", {
      p_codigo: code
    });

    if (error) throw error;

    if (!data || !data.length || !data[0].destinatario) {
      status.textContent = "No se encontró tu resultado. Solicita nuevamente tu enlace.";
      return true;
    }

    const resultado = data[0];
    const countdownTarget = new Date(resultado.fecha_evento + "T00:00:00").getTime();
const countdownDisplay = $("countdown-time");

let countdownInterval = null;

function updateCountdown() {
  const remaining = countdownTarget - Date.now();

  if (remaining <= 0) {
    countdownDisplay.textContent = "¡Hoy es el intercambio! 🎁";
    if (countdownInterval) clearInterval(countdownInterval);
    return false;
  }

  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);

  countdownDisplay.textContent =
    `${days} días · ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return true;
}

if (updateCountdown()) {
  countdownInterval = setInterval(updateCountdown, 1000);
}

    $("private-participant-name").textContent =
      `¡Hola, ${resultado.participante}!`;

    $("private-result-name").textContent = resultado.destinatario;

    const fecha = new Date(resultado.fecha_evento + "T12:00:00");

    $("private-event-date").textContent =
      "Fecha del intercambio: " +
      fecha.toLocaleDateString("es-MX", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });

    $("private-budget").textContent =
      "Presupuesto: " + resultado.moneda + " " +
      Number(resultado.presupuesto).toLocaleString("es-MX");

    $("private-result-card").hidden = false;
    status.textContent = "¡Tu resultado está listo!";

    let editingId = null;

    const articleInput = $("wishlist-article");
    const linkInput = $("wishlist-link");
    const notesInput = $("wishlist-notes");
    const saveButton = $("wishlist-save");
    const cancelButton = $("wishlist-cancel");
    const wishlistMessage = $("wishlist-message");
    const myItems = $("my-wishlist-items");
    const recipientItems = $("recipient-wishlist-items");

    async function loadMyWishlist() {
      myItems.textContent = "Cargando tu lista...";

      const { data, error } = await db.rpc("consultar_mis_deseos", {
        p_codigo: code
      });

      if (error) {
        console.error(error);
        myItems.textContent = "No se pudo cargar tu lista.";
        return;
      }

      if (!data || !data.length) {
        myItems.textContent = "Todavía no has agregado deseos.";
        return;
      }

      myItems.innerHTML = data.map(item => `
        <article class="exchange-card" style="padding:12px;margin-top:12px;text-align:left">
          <strong>${escapeHTML(item.articulo)}</strong>
          ${item.enlace ? `<p><a href="${escapeHTML(item.enlace)}" target="_blank" rel="noopener noreferrer">Ver producto</a></p>` : ""}
          ${item.notas ? `<p>${escapeHTML(item.notas)}</p>` : ""}
          <button type="button" data-edit="${escapeHTML(item.id)}">Editar</button>
          <button type="button" data-delete="${escapeHTML(item.id)}">Eliminar</button>
        </article>
      `).join("");

      myItems._wishlistData = data;
    }

    async function loadRecipientWishlist() {
      recipientItems.textContent = "Cargando lista de deseos...";

      const { data, error } = await db.rpc("consultar_deseos_destinatario", {
        p_codigo: code
      });

      if (error) {
        console.error(error);
        recipientItems.textContent = "No se pudo consultar la lista.";
        return;
      }

      if (!data || !data.length) {
        recipientItems.textContent = "Tu Amigo Secreto todavía no ha agregado deseos.";
        return;
      }

      recipientItems.innerHTML = data.map(item => `
        <article class="exchange-card" style="padding:12px;margin-top:12px;text-align:left">
          <strong>${escapeHTML(item.articulo)}</strong>
          ${item.enlace ? `<p><a href="${escapeHTML(item.enlace)}" target="_blank" rel="noopener noreferrer">Ver producto</a></p>` : ""}
          ${item.notas ? `<p>${escapeHTML(item.notas)}</p>` : ""}
        </article>
      `).join("");
    }

    function resetWishlistForm() {
      editingId = null;
      articleInput.value = "";
      linkInput.value = "";
      notesInput.value = "";
      saveButton.textContent = "Agregar a mi lista";
      cancelButton.hidden = true;
    }

    saveButton.addEventListener("click", async () => {
      const articulo = articleInput.value.trim();

      if (!articulo) {
        wishlistMessage.textContent = "Escribe qué regalo te gustaría recibir.";
        return;
      }

      saveButton.disabled = true;
      wishlistMessage.textContent = "Guardando...";

      const { error } = await db.rpc("guardar_deseo", {
        p_codigo: code,
        p_articulo: articulo,
        p_enlace: linkInput.value.trim() || null,
        p_notas: notesInput.value.trim() || null,
        p_deseo_id: editingId
      });

      saveButton.disabled = false;

      if (error) {
        console.error(error);
        wishlistMessage.textContent = "No se pudo guardar el deseo.";
        return;
      }

      resetWishlistForm();
      wishlistMessage.textContent = "¡Deseo guardado correctamente!";
      await loadMyWishlist();
    });

    cancelButton.addEventListener("click", resetWishlistForm);

    myItems.addEventListener("click", async event => {
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");

      if (editButton) {
        const item = (myItems._wishlistData || []).find(
          wish => wish.id === editButton.dataset.edit
        );

        if (!item) return;

        editingId = item.id;
        articleInput.value = item.articulo || "";
        linkInput.value = item.enlace || "";
        notesInput.value = item.notas || "";
        saveButton.textContent = "Guardar cambios";
        cancelButton.hidden = false;
        wishlistMessage.textContent = "Editando deseo...";
      }

      if (deleteButton) {
        if (!confirm("¿Quieres eliminar este deseo?")) return;

        const { error } = await db.rpc("eliminar_deseo", {
          p_codigo: code,
          p_deseo_id: deleteButton.dataset.delete
        });

        if (error) {
          console.error(error);
          wishlistMessage.textContent = "No se pudo eliminar el deseo.";
          return;
        }

        wishlistMessage.textContent = "Deseo eliminado.";
        await loadMyWishlist();
      }
    });

    await Promise.all([
      loadMyWishlist(),
      loadRecipientWishlist()
    ]);

  } catch (error) {
    console.error(error);
    status.textContent = "No se pudo consultar el resultado. Intenta nuevamente más tarde.";
  }

  return true;
}



// CONSULTA PRIVADA DEL RESULTADO

const resultForm = $("result-form");
const participantCode = $("participant-code");
const resultButton = $("result-button");
const resultMessage = $("result-message");
const resultCard = $("result-card");
const resultName = $("result-name");

if (resultForm && participantCode && resultButton && resultMessage && resultCard && resultName) {
  resultForm.addEventListener("submit", async event => {
    event.preventDefault();

    const code = participantCode.value.trim().toUpperCase();
    resultCard.hidden = true;
    resultName.textContent = "";

    if (!/^[A-F0-9]{32}$/.test(code)) {
      message(resultMessage, "Escribe el código de acceso completo de 32 caracteres.", true);
      return;
    }

    resultButton.disabled = true;
    message(resultMessage, "Consultando tu resultado...");

    try {
      const { data, error } = await db.rpc("consultar_resultado", {
        p_codigo: code
      });

      if (error) {
        console.error(error);
        message(resultMessage, "No se pudo consultar el resultado. Intenta nuevamente.", true);
        return;
      }

      if (!data || data.length === 0 || !data[0].destinatario) {
        message(resultMessage, "El código no es válido. Revisa que lo hayas escrito correctamente.", true);
        return;
      }

      resultName.textContent = data[0].destinatario;
      resultCard.hidden = false;
      message(resultMessage, "¡Este es tu amigo secreto!");
    } catch (error) {
      console.error(error);
      message(resultMessage, "Ocurrió un problema al consultar el resultado. Intenta nuevamente.", true);
    } finally {
      resultButton.disabled = false;
    }
  });

  participantCode.addEventListener("input", () => {
    resultCard.hidden = true;
    resultName.textContent = "";
    message(resultMessage, "");
  });
}


// INICIO DE LA APLICACIÓN

async function initializeApp() {
  if (await handlePrivateResultLink()) return;
  bindShareControls();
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
