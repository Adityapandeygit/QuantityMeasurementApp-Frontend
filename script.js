// ── CONFIG ───────────────────────────────────────────────────────────────────
const BASE = "http://localhost:8080";

let jwtToken = localStorage.getItem("jwtToken") || null;
let currentUser = localStorage.getItem("currentUser") || null;

// ── UNIT MAPS ────────────────────────────────────────────────────────────────
const UNITS = {
  length: ["FEET", "INCHES", "YARDS", "CENTIMETERS"],
  weight: ["MILLIGRAM", "GRAM", "KILOGRAM", "POUND", "TONNE"],
  volume: ["LITRE", "MILLILITRE", "GALLON"],
  temperature: ["CELSIUS", "FAHRENHEIT", "KELVIN"],
};

// ── INIT ─────────────────────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
  [
    ["conv-from", "conv-cat"],
    ["conv-to-unit", "conv-cat"],
    ["cmp-from1", "cmp-cat"],
    ["cmp-from2", "cmp-cat"],
    ["add-from1", "add-cat"],
    ["add-from2", "add-cat"],
    ["add-target", "add-cat"],
    ["sub-from1", "sub-cat"],
    ["sub-from2", "sub-cat"],
    ["sub-target", "sub-cat"],
    ["div-from1", "div-cat"],
    ["div-from2", "div-cat"],
  ].forEach(([sel, cat]) => updateUnits(sel, cat));

  if (jwtToken) showApp();
});

// ── UNIT HELPERS ─────────────────────────────────────────────────────────────
function populateSelect(selectId, category, includeBlank = false) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const units = UNITS[category] || [];
  sel.innerHTML =
    (includeBlank ? '<option value="">Select unit</option>' : "") +
    units.map((u) => `<option value="${u}">${u}</option>`).join("");
}

function updateUnits(selectId, catSelectId) {
  const cat = document.getElementById(catSelectId)?.value || "length";
  const includeBlank = selectId.includes("target");
  populateSelect(selectId, cat, includeBlank);
}

// ── AUTH ──────────────────────────────────────────────────────────────────────
function switchAuthTab(tab, event) {
  document
    .querySelectorAll(".auth-tab")
    .forEach((t) => t.classList.remove("active"));
  if (event && event.target) event.target.classList.add("active");
  document.getElementById("login-form").style.display =
    tab === "login" ? "" : "none";
  document.getElementById("signup-form").style.display =
    tab === "signup" ? "" : "none";
}

async function doLogin() {
  const username = document.getElementById("login-user").value.trim();
  const password = document.getElementById("login-pass").value;
  const errBox = document.getElementById("login-error");
  errBox.style.display = "none";

  if (!username || !password) {
    showBox(errBox, "Username and password required", "error");
    return;
  }

  try {
    const res = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const text = await res.text();
    if (!res.ok) {
      showBox(errBox, text || "Login failed", "error");
      return;
    }
    jwtToken = text;
    currentUser = username;
    localStorage.setItem("jwtToken", jwtToken);
    localStorage.setItem("currentUser", currentUser);
    showApp();
  } catch (e) {
    showBox(
      errBox,
      "Cannot reach server. Make sure Spring Boot is running on port 8080 and CORS is enabled.",
      "error",
    );
  }
}

async function doSignup() {
  const username = document.getElementById("signup-user").value.trim();
  const password = document.getElementById("signup-pass").value;
  const msgBox = document.getElementById("signup-msg");

  if (!username || !password) {
    showBox(msgBox, "Fill all fields", "error");
    return;
  }

  try {
    const res = await fetch(`${BASE}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const text = await res.text();
    showBox(msgBox, text, res.ok ? "success" : "error");
    if (res.ok) setTimeout(() => switchAuthTab("login", null), 1200);
  } catch (e) {
    showBox(
      msgBox,
      "Cannot reach server. Make sure Spring Boot is running.",
      "error",
    );
  }
}

function showApp() {
  document.getElementById("auth-overlay").classList.add("hidden");
  document.getElementById("username-display").textContent = currentUser || "—";
  loadHistory();
  loadStats();
}

function doLogout() {
  jwtToken = null;
  currentUser = null;
  localStorage.removeItem("jwtToken");
  localStorage.removeItem("currentUser");

  //  FIX: Clear stale history/stats from previous user's session
  document.getElementById("history-body").innerHTML = "";
  document.getElementById("history-empty").style.display = "none";
  document.getElementById("stats-row").innerHTML = "";
  document.getElementById("username-display").textContent = "—";

  document.getElementById("auth-overlay").classList.remove("hidden");
}

// ── NAVIGATION ────────────────────────────────────────────────────────────────
function switchTab(tab) {
  document
    .querySelectorAll(".panel")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".nav-tab")
    .forEach((t) => t.classList.remove("active"));
  document.getElementById("panel-" + tab).classList.add("active");
  if (typeof event !== "undefined" && event && event.target) {
    event.target.classList.add("active");
  }
  if (tab === "history") loadHistory();
  if (tab === "stats") loadStats();
}

// ── API HELPER ────────────────────────────────────────────────────────────────
async function api(method, path, body) {
  const headers = { "Content-Type": "application/json" };
  if (jwtToken) headers["Authorization"] = "Bearer " + jwtToken;

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  let res, text, data;
  try {
    res = await fetch(BASE + path, opts);
    text = await res.text();
  } catch (networkErr) {
    throw new Error(
      "Network error: Cannot reach " +
        BASE +
        ". Is Spring Boot running? Is CORS configured?",
    );
  }

  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  if (!res.ok) {
    throw new Error(
      typeof data === "string"
        ? data
        : data.message || data.error || JSON.stringify(data),
    );
  }
  return data;
}

function qty(value, unit, category) {
  const parsedValue = parseFloat(value);

  if (isNaN(parsedValue)) {
    throw new Error("Invalid number value");
  }

  if (!unit || unit.trim() === "") {
    throw new Error("Unit cannot be null or empty");
  }

  const typeMap = {
    length: "LengthUnit",
    weight: "WeightUnit",
    volume: "VolumeUnit",
    temperature: "TemperatureUnit",
  };

  return {
    value: parsedValue,
    unit: unit.trim(),
    measurementType: typeMap[category],
  };
}

// ── CONVERT ───────────────────────────────────────────────────────────────────
async function doConvert() {
  const val = document.getElementById("conv-val").value.trim();
  const fromUnit = document.getElementById("conv-from").value.trim();
  const toUnit = document.getElementById("conv-to-unit").value.trim();

  const resultBox = document.getElementById("conv-result");

  // ✅ Strong validation (prevents backend crash)
  if (!val || isNaN(val)) {
    toast("Enter valid number", "error");
    return;
  }

  if (!fromUnit || fromUnit === "") {
    toast("Select FROM unit", "error");
    return;
  }

  if (!toUnit || toUnit === "") {
    toast("Select TO unit", "error");
    return;
  }

  showLoading(resultBox);

  try {
    const category = document.getElementById("conv-cat").value;

    const requestBody = {
      thisQuantity: qty(val, fromUnit, category), 
      targetUnit: toUnit,
    };

    console.log("✅ Sending:", requestBody); // Debug

    const data = await api("POST", "/api/measurements/convert", requestBody);

    resultBox.className = "result-box info show";
    resultBox.innerHTML = `
  <div class="result-label">Result</div>
  <div class="result-value" id="conv-result-val"></div>
  <div class="result-meta" id="conv-result-meta"></div>
`;

    document.getElementById("conv-result-val").textContent =
      data.resultValue ??
      data.result ??
      data.resultString ??
      data.value ??
      "N/A";

    document.getElementById("conv-result-meta").textContent =
      `${val} ${fromUnit} → ${data.resultValue} ${toUnit}`;
  } catch (e) {
    console.error("❌ Error:", e);
    showBox(resultBox, e.message, "error");
  }
}

// ── COMPARE ───────────────────────────────────────────────────────────────────
async function doCompare() {
  const v1 = document.getElementById("cmp-val1").value;
  const u1 = document.getElementById("cmp-from1").value;
  const v2 = document.getElementById("cmp-val2").value;
  const u2 = document.getElementById("cmp-from2").value;
  const resultBox = document.getElementById("cmp-result");

  if (!v1 || !v2) {
    toast("Enter both values", "error");
    return;
  }

  showLoading(resultBox);
  try {
    const category = document.getElementById("cmp-cat").value;
    const data = await api("POST", "/api/measurements/compare", {
      thisQuantity: qty(v1, u1, category), 
      thatQuantity: qty(v2, u2, category), 
    });
    const equal = data.resultString === "Equal";
    resultBox.className = `result-box ${equal ? "success" : "info"} show`;

    resultBox.innerHTML = `
  <div class="result-label">Are they equal?</div>
  <div class="result-value" id="cmp-result-val"></div>
  <div class="result-meta" id="cmp-result-meta"></div>
`;

    document.getElementById("cmp-result-val").textContent = equal
      ? "✓ Equal"
      : "✗ Not Equal";

    document.getElementById("cmp-result-meta").textContent =
      `${v1} ${u1} vs ${v2} ${u2}`;
  } catch (e) {
    showBox(resultBox, e.message, "error");
  }
}

// ── ARITHMETIC (Add / Subtract / Divide) ──────────────────────────────────────
async function doArithmetic(op) {
  const prefix = op === "subtract" ? "sub" : op === "divide" ? "div" : "add";

  const val1 = document.getElementById(prefix + "-val1").value;
  const unit1 = document.getElementById(prefix + "-from1").value;
  const val2 = document.getElementById(prefix + "-val2").value;
  const unit2 = document.getElementById(prefix + "-from2").value;
  const category = document.getElementById(prefix + "-cat").value;

  const tgtEl = document.getElementById(prefix + "-target");
  const tgt = tgtEl ? tgtEl.value || undefined : undefined;
  const rb = document.getElementById(prefix + "-result");

  if (!val1 || !val2) {
    toast("Enter both values", "error");
    return;
  }

  const body = {
    thisQuantity: qty(val1, unit1, category),
    thatQuantity: qty(val2, unit2, category),
  };
  if (tgt) body.targetUnit = tgt;

  showLoading(rb);

  try {
    const data = await api("POST", `/api/measurements/${op}`, body);

    const labels = { add: "Sum", subtract: "Difference", divide: "Quotient" };

    rb.className = "result-box info show";

    rb.innerHTML = `
      <div class="result-label">${labels[op]}</div>
      <div class="result-value" id="${prefix}-result-val"></div>
      <div class="result-meta" id="${prefix}-result-meta"></div>
    `;

    document.getElementById(`${prefix}-result-val`).textContent =
      data.resultValue ?? data.result ?? data.resultString ?? data.value ?? "N/A";

    document.getElementById(`${prefix}-result-meta`).textContent =
      `${val1} ${unit1} ${op === "add" ? "+" : op === "subtract" ? "−" : "÷"} ${val2} ${unit2}${tgt ? " → " + data.resultValue + " " + data.resultUnit : ""}`;

  } catch (e) {
    showBox(rb, e.message, "error");
  }
}

// ── HISTORY ───────────────────────────────────────────────────────────────────
async function loadHistory() {
  const op = document.getElementById("hist-op-filter")?.value || "";
  const type = document.getElementById("hist-type-filter")?.value || "";
  const errOnly = document.getElementById("hist-err-only")?.checked || false;
  const tbody = document.getElementById("history-body");
  const emptyEl = document.getElementById("history-empty");

  tbody.innerHTML =
    '<tr><td colspan="7"><div class="skeleton" style="margin:10px 0"></div></td></tr>';
  emptyEl.style.display = "none";

  try {
    let path = "/api/measurements/history";
    if (errOnly) path = "/api/measurements/history/errored";
    else if (type) path = `/api/measurements/history/type/${type}`;
    else if (op) path = `/api/measurements/history/${op}`;

    const data = await api("GET", path);

    if (!data || data.length === 0) {
      tbody.innerHTML = "";
      emptyEl.style.display = "";
      return;
    }

    tbody.innerHTML = data
      .map(
        (r, i) => `
      <tr>
        <td style="color:var(--text-dim)">${i + 1}</td>
        <td><span class="op-chip op-${r.operation || r.operationType || ""}">${r.operation || r.operationType || "—"}</span></td>
        <td style="color:var(--text-dim)">${r.measurementType || "—"}</td>
        <td>${fmtQ(r.thisQuantity || r.input1)}</td>
        <td>${fmtQ(r.thatQuantity || r.input2)}</td>
        <td>${r.result ?? r.resultString ?? "—"}</td>
        <td class="${r.errorMessage ? "status-err" : "status-ok"}">${r.errorMessage ? "✗ Error" : "✓ OK"}</td>
      </tr>
    `,
      )
      .join("");
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:var(--error);font-family:var(--mono);font-size:12px;padding:16px">${e.message}</td></tr>`;
  }
}

function fmtQ(q) {
  if (!q) return "—";
  if (typeof q === "string") return q;
  return `${q.value ?? ""} ${q.unit ?? ""}`.trim();
}

// ── STATS ─────────────────────────────────────────────────────────────────────
async function loadStats() {
  const ops = ["COMPARE", "CONVERT", "ADD", "SUBTRACT", "DIVIDE"];
  const colors = [
    "var(--accent3)",
    "var(--accent)",
    "var(--success)",
    "var(--accent2)",
    "#ffc864",
  ];
  const row = document.getElementById("stats-row");

  row.innerHTML = ops
    .map(
      (o) => `
    <div class="stat-chip">
      <div class="val skeleton" style="height:28px;width:60px;margin-bottom:6px"></div>
      <div class="lbl">${o}</div>
    </div>
  `,
    )
    .join("");

  const results = await Promise.allSettled(
    ops.map((op) => api("GET", `/api/measurements/count/${op}`)),
  );

  row.innerHTML = results
    .map((r, i) => {
      const val = r.status === "fulfilled" ? (r.value.count ?? "—") : "ERR";
      return `
      <div class="stat-chip">
        <div class="val" style="color:${colors[i]}">${val}</div>
        <div class="lbl">${ops[i]}</div>
      </div>
    `;
    })
    .join("");
}

async function doCount() {
  const op = document.getElementById("count-op").value;
  const rb = document.getElementById("count-result");

  showLoading(rb);
  try {
    const data = await api("GET", `/api/measurements/count/${op}`);
    showBox(rb, null, "info");
    document.getElementById("count-result-val").textContent = data.count;
    document.getElementById("count-result-meta").textContent =
      `Total successful ${data.operation} operations`;
  } catch (e) {
    showBox(rb, e.message, "error");
  }
}

// ── UI HELPERS ────────────────────────────────────────────────────────────────
function showBox(box, message, type) {
  box.className = `result-box ${type} show`;
  if (message) {
    box.innerHTML = `
      <div class="result-label">${type === "error" ? "Error" : "Info"}</div>
      <div class="result-value" style="font-size:14px">${message}</div>
    `;
  }
}

// showLoading — replaces old setLoading(box, true/false) pattern.
// There is NO "setLoading false" call — result replaces spinner directly.
function showLoading(box) {
  box.className = "result-box info show";
  box.innerHTML = '<span class="spinner"></span> Processing...';
}

function toast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => {
    t.className = "";
  }, 3000);
}
