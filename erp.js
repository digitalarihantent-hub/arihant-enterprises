const STORAGE_KEY = "arihant.erp.demo.v1";

const state = {
  parties: [],
  users: [],
  qualities: [],
  costEntries: []
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) Object.assign(state, saved);
  } catch (error) {
    showToast("Saved local data could not be read.");
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderAll();
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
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
    <td>${escapeHtml(party.type)}</td><td>${escapeHtml(party.phone || "-")}</td></tr>
  `).join("");

  const partySelect = document.getElementById("partySelect");
  const reportParty = document.getElementById("reportPartyFilter");
  const selectedCostParty = partySelect.value;
  const selectedReportParty = reportParty.value;
  partySelect.innerHTML = `<option value="" disabled selected>Select party</option>` +
    state.parties.map((party) => `<option value="${escapeHtml(party.name)}">${escapeHtml(party.code)} - ${escapeHtml(party.name)}</option>`).join("");
  if (selectedCostParty) partySelect.value = selectedCostParty;

  reportParty.innerHTML = `<option value="">All Parties</option>` +
    state.parties.map((party) => `<option value="${escapeHtml(party.name)}">${escapeHtml(party.name)}</option>`).join("");
  if (selectedReportParty) reportParty.value = selectedReportParty;
}

function renderUsers() {
  document.getElementById("userTable").innerHTML = state.users.map((user) => `
    <tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.login)}</td>
    <td>${escapeHtml(user.role)}</td><td>${escapeHtml(user.status)}</td></tr>
  `).join("");
}

function renderQualities() {
  document.getElementById("qualityTable").innerHTML = state.qualities.map((quality) => `
    <tr><td>${escapeHtml(quality.code)}</td><td>${escapeHtml(quality.name)}</td>
    <td>${escapeHtml(quality.fabric)}</td><td>${escapeHtml(quality.gsm || "-")}</td>
    <td>${escapeHtml(quality.width || "-")}</td></tr>
  `).join("");

  const qualitySelect = document.getElementById("qualitySelect");
  const selected = qualitySelect.value;
  qualitySelect.innerHTML = `<option value="">No quality selected</option>` +
    state.qualities.map((quality) => `<option value="${escapeHtml(quality.code)}">${escapeHtml(quality.code)} - ${escapeHtml(quality.name)}</option>`).join("");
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

  if (!from || !to) {
    if (period === "daily") {
      periodStart = now.toISOString().slice(0, 10);
      periodEnd = periodStart;
    } else if (period === "weekly") {
      const start = new Date(now);
      start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      periodStart = start.toISOString().slice(0, 10);
      periodEnd = now.toISOString().slice(0, 10);
    } else {
      periodStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      periodEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-31`;
    }
  }

  return state.costEntries.filter((entry) => {
    if ((from || periodStart) && entry.date < (from || periodStart)) return false;
    if ((to || periodEnd) && entry.date > (to || periodEnd)) return false;
    if (party && entry.party !== party) return false;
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

function escapeCsv(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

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

document.getElementById("partyForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const party = { id: uid("party"), ...formData(event.currentTarget) };
  state.parties.push(party);
  saveState();
  event.currentTarget.reset();
  showToast("Party saved in this browser.");
});

document.getElementById("userForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.users.push({ id: uid("user"), ...formData(event.currentTarget) });
  saveState();
  event.currentTarget.reset();
  showToast("Demo user saved. Real login requires backend.");
});

document.getElementById("qualityForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.qualities.push({ id: uid("quality"), ...formData(event.currentTarget) });
  saveState();
  event.currentTarget.reset();
  showToast("Quality saved in this browser.");
});

const costingForm = document.getElementById("costingForm");
function updateCostPreview() {
  const result = calculateCost(formData(costingForm));
  document.getElementById("liveCost").textContent = money(result.directCost);
  document.getElementById("liveCostMeter").textContent =
    `${money(result.costPerMeter)} per meter · Paper ${money(result.paperCost)} · Ink ${money(result.inkCost)} · Power ${money(result.powerCost)}`;
}
costingForm.addEventListener("input", updateCostPreview);
costingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(costingForm);
  if (!data.party) {
    showToast("पहले Party Master में party add करें.");
    return;
  }
  const result = calculateCost(data);
  state.costEntries.push({
    id: uid("cost"),
    ...data,
    printedMeters: number(data.printedMeters),
    paperCost: result.paperCost,
    inkCost: result.inkCost,
    powerCost: result.powerCost,
    directCost: result.directCost,
    costPerMeter: result.costPerMeter
  });
  saveState();
  costingForm.reset();
  document.getElementById("liveCost").textContent = money(0);
  document.getElementById("liveCostMeter").textContent = "₹0.00 per meter";
  showToast("Production cost entry saved in this browser.");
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
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

loadState();
const today = new Date().toISOString().slice(0, 10);
document.querySelector('[name="date"]').value = today;
renderAll();
