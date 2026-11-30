const state = {
  parties: [],
  users: [],
  qualities: [],
  costEntries: []
};

let currentUser = null;

async function apiRequest(route, { method = "GET", body } = {}) {
  const response = await fetch(route, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("ERP server returned an unreadable response.");
  }
  if (!response.ok) throw new Error(result.error || `ERP request failed (${response.status}).`);
  return result;
}

function showAuth(setupRequired) {
  currentUser = null;
  document.querySelector(".layout").hidden = true;
  document.getElementById("logoutButton").hidden = true;
  document.getElementById("signedInUser").textContent = "";
  document.getElementById("authGate").hidden = false;
  document.getElementById("loginForm").hidden = setupRequired;
  document.getElementById("setupForm").hidden = !setupRequired;
  document.getElementById("authTitle").textContent = setupRequired ? "Create ERP administrator" : "Sign in to Arihant ERP";
  document.getElementById("authDescription").textContent = setupRequired
    ? "First run: create the one administrator account. The setup key is read from the server environment."
    : "Use your ERP login ID and password to continue.";
}

function showApp(user) {
  currentUser = user;
  document.getElementById("authGate").hidden = true;
  document.querySelector(".layout").hidden = false;
  document.getElementById("logoutButton").hidden = false;
  document.getElementById("signedInUser").textContent = `${user.name} · ${user.role}`;
  applyRoleAccess();
}

function applyRoleAccess() {
  document.querySelectorAll(".erp-nav button").forEach((button) => {
    const roles = button.dataset.roles.split(" ");
    button.hidden = !roles.includes(currentUser.role);
  });
  document.getElementById("partyForm").hidden = !["admin", "sales"].includes(currentUser.role);
  document.getElementById("userForm").hidden = currentUser.role !== "admin";
  document.getElementById("qualityForm").hidden = !["admin", "production"].includes(currentUser.role);
  document.getElementById("costingForm").hidden = !["admin", "production"].includes(currentUser.role);
}

async function refreshState() {
  const roles = currentUser.role;
  const requests = [
    apiRequest("/api/parties"),
    apiRequest("/api/qualities"),
    roles === "admin" ? apiRequest("/api/users") : Promise.resolve({ items: [] }),
    ["admin", "production", "accounts", "viewer"].includes(roles)
      ? apiRequest("/api/cost-entries")
      : Promise.resolve({ items: [] })
  ];
  const [parties, qualities, users, costEntries] = await Promise.all(requests);
  state.parties = parties.items;
  state.qualities = qualities.items;
  state.users = users.items;
  state.costEntries = costEntries.items;
  renderAll();
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(number(value));
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function calculateCost(data) {
  const paperCost = number(data.paperQty) * number(data.paperRate);
  const inkCost =
    (number(data.cml) / 1000) * number(data.crate) +
    (number(data.mml) / 1000) * number(data.mrate) +
    (number(data.yml) / 1000) * number(data.yrate) +
    (number(data.kml) / 1000) * number(data.krate);
  const powerCost = number(data.powerKwh) * number(data.powerRate);
  const directCost = paperCost + inkCost + powerCost;
  const meters = number(data.printedMeters);

  return {
    paperCost,
    inkCost,
    powerCost,
    directCost,
    costPerMeter: meters > 0 ? directCost / meters : 0
  };
}

function renderParties() {
  const table = document.getElementById("partyTable");
  table.innerHTML = state.parties.map((party) => `
    <tr><td>${escapeHtml(party.code)}</td><td>${escapeHtml(party.name)}</td>
    <td>${escapeHtml(party.type)}</td><td>${escapeHtml(party.phone || "-")}</td>
    <td>${["admin", "sales"].includes(currentUser.role) ? `<button type="button" class="edit-button" data-edit="party" data-id="${escapeHtml(party.id)}">Edit</button>` : ""}</td></tr>
  `).join("");

  const partySelect = document.getElementById("partySelect");
  const reportParty = document.getElementById("reportPartyFilter");
  const selectedCostParty = partySelect.value;
  const selectedReportParty = reportParty.value;
  partySelect.innerHTML = `<option value="" disabled selected>Select party</option>` +
    state.parties.map((party) => `<option value="${escapeHtml(party.id)}">${escapeHtml(party.code)} - ${escapeHtml(party.name)}</option>`).join("");
  if (selectedCostParty) partySelect.value = selectedCostParty;

  reportParty.innerHTML = `<option value="">All Parties</option>` +
    state.parties.map((party) => `<option value="${escapeHtml(party.id)}">${escapeHtml(party.name)}</option>`).join("");
  if (selectedReportParty) reportParty.value = selectedReportParty;
}

function renderUsers() {
  document.getElementById("userTable").innerHTML = state.users.map((user) => `
    <tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.login)}</td>
    <td>${escapeHtml(user.role)}</td><td>${user.active ? "Active" : "Inactive"}</td>
    <td><button type="button" class="edit-button" data-edit="user" data-id="${escapeHtml(user.id)}">Edit</button></td></tr>
  `).join("");
}

function renderQualities() {
  document.getElementById("qualityTable").innerHTML = state.qualities.map((quality) => `
    <tr><td>${escapeHtml(quality.code)}</td><td>${escapeHtml(quality.name)}</td>
    <td>${escapeHtml(quality.fabric)}</td><td>${escapeHtml(quality.gsm || "-")}</td>
    <td>${escapeHtml(quality.width || "-")}</td>
    <td>${["admin", "production"].includes(currentUser.role) ? `<button type="button" class="edit-button" data-edit="quality" data-id="${escapeHtml(quality.id)}">Edit</button>` : ""}</td></tr>
  `).join("");

  const qualitySelect = document.getElementById("qualitySelect");
  const selected = qualitySelect.value;
  qualitySelect.innerHTML = `<option value="">No quality selected</option>` +
    state.qualities.map((quality) => `<option value="${escapeHtml(quality.id)}">${escapeHtml(quality.code)} - ${escapeHtml(quality.name)}</option>`).join("");
  if (selected) qualitySelect.value = selected;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value);
  return div.innerHTML;
}

function filteredEntries() {
  const period = document.getElementById("periodFilter").value;
  const from = document.getElementById("fromFilter").value;
  const to = document.getElementById("toFilter").value;
  const party = document.getElementById("reportPartyFilter").value;
  const design = document.getElementById("designFilter").value.trim();
  const now = new Date();
  let periodStart = "";
  let periodEnd = "";

  if (!from && !to) {
    if (period === "daily") {
      periodStart = localDate(now);
      periodEnd = periodStart;
    } else if (period === "weekly") {
      const start = new Date(now);
      start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      periodStart = localDate(start);
      periodEnd = localDate(now);
    } else {
      periodStart = localDate(new Date(now.getFullYear(), now.getMonth(), 1));
      periodEnd = localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    }
  }

  return state.costEntries.filter((entry) => {
    if ((from || periodStart) && entry.date < (from || periodStart)) return false;
    if ((to || periodEnd) && entry.date > (to || periodEnd)) return false;
    if (party && entry.partyId !== party) return false;
    if (design && !entry.design.toLowerCase().includes(design.toLowerCase())) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date));
}

function renderReports() {
  const entries = filteredEntries();
  const meters = entries.reduce((sum, entry) => sum + number(entry.printedMeters), 0);
  const cost = entries.reduce((sum, entry) => sum + number(entry.directCost), 0);

  document.getElementById("reportMeters").textContent = meters.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  document.getElementById("reportCost").textContent = money(cost);
  document.getElementById("reportAverage").textContent = meters > 0 ? money(cost / meters) : money(0);
  const aggregates = new Map();
  entries.forEach((entry) => {
    const key = `${entry.party}||${entry.design}`;
    const current = aggregates.get(key) || { party: entry.party, design: entry.design, entries: 0, meters: 0, cost: 0 };
    current.entries += 1;
    current.meters += number(entry.printedMeters);
    current.cost += number(entry.directCost);
    aggregates.set(key, current);
  });
  const aggregateRows = [...aggregates.values()].sort((a, b) =>
    a.party.localeCompare(b.party) || a.design.localeCompare(b.design)
  );
  document.getElementById("aggregateTable").innerHTML = aggregateRows.length ? aggregateRows.map((row) => `
    <tr><td>${escapeHtml(row.party)}</td><td>${escapeHtml(row.design)}</td><td>${row.entries}</td>
    <td>${row.meters.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
    <td>${money(row.cost)}</td><td>${row.meters > 0 ? money(row.cost / row.meters) : money(0)}</td></tr>
  `).join("") : `<tr><td colspan="6">कोई party/design summary नहीं मिली।</td></tr>`;
  document.getElementById("reportTable").innerHTML = entries.length ? entries.map((entry) => `
    <tr><td>${escapeHtml(entry.date)}</td><td>${escapeHtml(entry.party)}</td>
    <td>${escapeHtml(entry.design)}</td><td>${escapeHtml(entry.printedMeters)}</td>
    <td>${money(entry.paperCost)}</td><td>${money(entry.inkCost)}</td><td>${money(entry.powerCost)}</td>
    <td>${money(entry.directCost)}</td><td>${money(entry.costPerMeter)}</td></tr>
  `).join("") : `<tr><td colspan="9">कोई matching entry नहीं मिली।</td></tr>`;
}

function renderOverview() {
  document.getElementById("partyCount").textContent = state.parties.length;
  document.getElementById("userCount").textContent = state.users.length;
  document.getElementById("costCount").textContent = state.costEntries.length;
  const total = state.costEntries.reduce((sum, entry) => sum + number(entry.directCost), 0);
  document.getElementById("costTotal").textContent = money(total);
}

function renderAll() {
  renderParties();
  renderUsers();
  renderQualities();
  renderOverview();
  renderReports();
}

function startEdit(kind, recordId) {
  const records = {
    party: { form: document.getElementById("partyForm"), items: state.parties, title: "Party" },
    user: { form: document.getElementById("userForm"), items: state.users, title: "User" },
    quality: { form: document.getElementById("qualityForm"), items: state.qualities, title: "Quality" }
  };
  const config = records[kind];
  if (!config) return;
  const record = config.items.find((item) => item.id === recordId);
  if (!record) return;

  const form = config.form;
  form.elements.namedItem("id").value = record.id;
  for (const [name, value] of Object.entries(record)) {
    const field = form.elements.namedItem(name);
    if (field && name !== "id") field.value = value ?? "";
  }
  if (kind === "user") {
    form.elements.namedItem("status").value = record.active ? "Active" : "Inactive";
    form.elements.namedItem("password").value = "";
    form.elements.namedItem("password").required = false;
    form.elements.namedItem("password").placeholder = "Leave blank to keep current password";
  }
  form.querySelector('[type="submit"]').textContent = `Update ${config.title}`;
  form.querySelector(".cancel-edit").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.querySelector("input:not([type=hidden]), select")?.focus();
}

function escapeCsv(value) {
  const text = String(value ?? "");
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

document.querySelectorAll("#partyTable, #userTable, #qualityTable").forEach((table) => {
  table.addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit]");
    if (button) startEdit(button.dataset.edit, button.dataset.id);
  });
});

document.querySelectorAll(".erp-form").forEach((form) => {
  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      const kind = form.id === "partyForm" ? "Party" : form.id === "userForm" ? "User" : "Quality";
      form.querySelector('[type="submit"]').textContent = `Save ${kind}`;
      form.querySelector(".cancel-edit").hidden = true;
      const password = form.elements.namedItem("password");
      if (password) {
        password.required = true;
        password.placeholder = "";
      }
    });
  });
});

document.querySelectorAll(".erp-nav button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".erp-nav button").forEach((item) => {
      item.classList.remove("active");
      item.setAttribute("aria-pressed", "false");
    });
    document.querySelectorAll(".panel").forEach((panel) => panel.classList.remove("active"));
    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");
    document.getElementById(button.dataset.panel).classList.add("active");
    document.getElementById("pageTitle").textContent =
      button.textContent.trim() === "Overview" ? "Operations Dashboard" : button.textContent.trim();
    document.getElementById("sidebar").classList.remove("open");
  });
});

document.getElementById("menuButton").addEventListener("click", (event) => {
  const sidebar = document.getElementById("sidebar");
  sidebar.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(sidebar.classList.contains("open")));
});

async function submitForm(form, event, endpoint, label, transform = (data) => data) {
  event.preventDefault();
  const data = transform(formData(form));
  const idField = data.id;
  delete data.id;
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  try {
    await apiRequest(idField ? `${endpoint}/${encodeURIComponent(idField)}` : endpoint, {
      method: idField ? "PUT" : "POST",
      body: data
    });
    form.reset();
    const idInput = form.querySelector('[name="id"]');
    if (idInput) idInput.value = "";
    submitButton.textContent = `Save ${label}`;
    await refreshState();
    showToast(`${label} saved.`);
  } catch (error) {
    showToast(error.message);
    if (error.message.includes("Please sign in")) showAuth(false);
  } finally {
    submitButton.disabled = false;
  }
}

document.getElementById("partyForm").addEventListener("submit", (event) =>
  submitForm(event.currentTarget, event, "/api/parties", "Party")
);
document.getElementById("userForm").addEventListener("submit", (event) =>
  submitForm(event.currentTarget, event, "/api/users", "User", (data) => ({
    ...data,
    status: data.status || "Active"
  }))
);
document.getElementById("qualityForm").addEventListener("submit", (event) =>
  submitForm(event.currentTarget, event, "/api/qualities", "Quality")
);

const costingForm = document.getElementById("costingForm");
function updateCostPreview() {
  const result = calculateCost(formData(costingForm));
  document.getElementById("liveCost").textContent = money(result.directCost);
  document.getElementById("liveCostMeter").textContent =
    `${money(result.costPerMeter)} per meter · Paper ${money(result.paperCost)} · Ink ${money(result.inkCost)} · Power ${money(result.powerCost)}`;
}
costingForm.addEventListener("input", updateCostPreview);
costingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = formData(costingForm);
  if (!data.partyId) {
    showToast("पहले Party Master में party add करें.");
    return;
  }
  const button = costingForm.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    await apiRequest("/api/cost-entries", { method: "POST", body: data });
    costingForm.reset();
    document.getElementById("date").value = localDate();
    document.getElementById("liveCost").textContent = money(0);
    document.getElementById("liveCostMeter").textContent = "₹0.00 per meter";
    await refreshState();
    showToast("Production cost entry saved.");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById("applyFilters").addEventListener("click", renderReports);
document.getElementById("exportCsv").addEventListener("click", () => {
  const entries = filteredEntries();
  const rows = [
    ["Date", "Party", "Design", "Meters", "Paper Cost", "Ink Cost", "Power Cost", "Direct Cost", "Cost Per Meter"],
    ...entries.map((entry) => [
      entry.date, entry.party, entry.design, entry.printedMeters, entry.paperCost,
      entry.inkCost, entry.powerCost, entry.directCost, entry.costPerMeter
    ])
  ];
  const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "arihant-production-cost.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});

document.querySelectorAll("#fromFilter, #toFilter, #periodFilter, #reportPartyFilter, #designFilter")
  .forEach((input) => input.addEventListener("change", renderReports));

let deferredPrompt;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  document.getElementById("installButton").hidden = false;
});
document.getElementById("installButton").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  document.getElementById("installButton").hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {
    showToast("Offline shell could not be installed; online ERP still works.");
  }));
}

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

document.getElementById("date").value = localDate();
document.getElementById("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const result = await apiRequest("/api/auth/login", { method: "POST", body: formData(form) });
    showApp(result.user);
    await refreshState();
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById("setupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const result = await apiRequest("/api/auth/setup", { method: "POST", body: formData(form) });
    showApp(result.user);
    await refreshState();
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById("logoutButton").addEventListener("click", async () => {
  try {
    await apiRequest("/api/auth/logout", { method: "POST", body: {} });
  } finally {
    showAuth(false);
  }
});

async function boot() {
  try {
    const status = await apiRequest("/api/auth/status");
    if (status.setupRequired) {
      showAuth(true);
      return;
    }
    try {
      const result = await apiRequest("/api/auth/me");
      showApp(result.user);
      await refreshState();
    } catch (error) {
      if (error.message.includes("Please sign in")) {
        showAuth(false);
      } else {
        throw error;
      }
    }
  } catch (error) {
    showAuth(false);
    showToast(`ERP server unavailable: ${error.message}`);
  }
}

boot();
