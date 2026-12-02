const $ = id => document.getElementById(id);
const inr = n => "₹" + n.toLocaleString("en-IN");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const cities = ["Chennai", "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Kolkata", "Pune", "Kochi", "Coimbatore", "Jaipur"];
const modeInfo = {
  flight: { icon: "✈", ops: ["IndiGo", "Air India", "Vistara", "SpiceJet", "Akasa Air"], kmh: 700, rate: 6, base: 1800, cls: "Economy", wait: 1.2 },
  train: { icon: "🚆", ops: ["Rajdhani Express", "Shatabdi Express", "Duronto Express", "Chennai Mail", "Garib Rath"], kmh: 70, rate: 1.4, base: 150, cls: "3A / SL", wait: 0 },
  bus: { icon: "🚌", ops: ["VRL Travels", "SRS Travels", "Orange Tours", "KPN Travels", "Parveen Travels"], kmh: 55, rate: 1.8, base: 200, cls: "AC Sleeper", wait: 0 }
};

let mode = "flight", results = [], selected = null, search = null;

// Compact searchable city picker (scrollable, max ~5 rows) instead of a full-page select
function setupPicker(input) {
  const dd = input.parentElement.querySelector(".dd");
  const render = q => {
    const list = cities.filter(c => c.toLowerCase().includes(q.toLowerCase()));
    dd.innerHTML = list.map(c => `<div class="opt" data-c="${c}">📍 ${c}</div>`).join("") || "<div class='opt none'>No match</div>";
    dd.hidden = false;
  };
  input.onfocus = () => { input.select(); render(""); };
  input.oninput = () => render(input.value);
  input.onblur = () => setTimeout(() => {
    dd.hidden = true;
    const m = cities.find(c => c.toLowerCase() === input.value.trim().toLowerCase());
    input.value = m || input.dataset.last || "";
  }, 150);
  dd.onmousedown = e => {
    const o = e.target.closest("[data-c]"); if (!o) return;
    e.preventDefault();
    input.value = input.dataset.last = o.dataset.c;
    dd.hidden = true; input.blur();
  };
}

function fillSelects() {
  [$("from"), $("to")].forEach(setupPicker);
  $("from").dataset.last = "Chennai"; $("to").dataset.last = "Bengaluru";
  $("from").value = "Chennai"; $("to").value = "Bengaluru";
  for (let i = 1; i <= 6; i++) $("pax").add(new Option(i + (i === 1 ? " Passenger" : " Passengers"), i));
  const today = new Date().toISOString().slice(0, 10);
  $("date").min = today; $("date").value = today;
}

// Deterministic pseudo-random so the same search shows the same results
function seeded(str) {
  let h = 2166136261;
  for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}
const fmtTime = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const fmtDur = m => Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m";

function generate(m, from, to, date) {
  const info = modeInfo[m];
  const pair = [from, to].sort().join("-");
  const dist = 300 + Math.floor(seeded(pair)() * 1700);
  const r = seeded(m + from + to + date);
  return info.ops.map((op, i) => {
    const dur = Math.round((dist / info.kmh + info.wait) * 60 * (0.9 + r() * 0.3));
    const dep = 300 + Math.floor(r() * 1000);
    return {
      id: m + i, op, dep, dur, arr: dep + dur,
      price: Math.round((info.base + dist * info.rate * (0.8 + r() * 0.5)) / 10) * 10,
      seats: 2 + Math.floor(r() * 40),
      code: m === "flight" ? op.slice(0, 2).toUpperCase() + "-" + (100 + Math.floor(r() * 900)) : m === "train" ? String(10000 + Math.floor(r() * 9999)) : info.cls
    };
  });
}

function showErr(el, msg) { el.textContent = msg; el.hidden = false; }

function renderResults() {
  const key = $("sort").value;
  results.sort((a, b) => key === "price" ? a.price - b.price : key === "dep" ? a.dep - b.dep : a.dur - b.dur);
  const info = modeInfo[search.mode];
  $("rtitle").textContent = `${info.icon} ${search.from} → ${search.to} · ${search.dateLabel} · ${results.length} options`;
  $("list").innerHTML = results.map(x => `
    <div class="res">
      <div class="op"><span class="logo">${info.icon}</span><b>${esc(x.op)}</b><small>${esc(x.code)} · ${info.cls}</small></div>
      <div class="tm">
        <div><b>${fmtTime(x.dep)}</b><small>${esc(search.from)}</small></div>
        <div class="line">${fmtDur(x.dur)}<i></i>${search.mode === "flight" ? "Non-stop" : "Direct"}</div>
        <div><b>${fmtTime(x.arr)}</b><small>${esc(search.to)}</small></div>
      </div>
      <div class="buy"><div class="p">${inr(x.price)}</div>
        <div class="seats ${x.seats < 8 ? "low" : ""}">${x.seats < 8 ? "Only " + x.seats + " seats left" : x.seats + " seats available"}</div>
        <button class="btn" data-book="${x.id}">Book</button></div>
    </div>`).join("");
}

$("modes").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  mode = b.dataset.m;
  document.querySelectorAll("#modes button").forEach(x => x.classList.toggle("on", x === b));
  $("results").hidden = true;
  document.querySelector(".hero").dataset.m = mode;
  document.querySelector(".hero h1").textContent = { flight: "Fly anywhere, for less", train: "Rail journeys made easy", bus: "Comfortable bus rides, booked fast" }[mode];
  $("serr").hidden = true;
};
$("swap").onclick = () => {
  const f = $("from").value; $("from").value = $("from").dataset.last = $("to").value;
  $("to").value = $("to").dataset.last = f;
};

$("sform").onsubmit = e => {
  e.preventDefault();
  const from = $("from").value, to = $("to").value, date = $("date").value;
  $("serr").hidden = true;
  if (from === to) return showErr($("serr"), "Source and destination cannot be the same.");
  if (!date || date < $("date").min) return showErr($("serr"), "Please choose a valid travel date.");
  search = { mode, from, to, date, pax: Number($("pax").value),
    dateLabel: new Date(date + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) };
  results = generate(mode, from, to, date);
  $("results").hidden = false;
  renderResults();
  $("results").scrollIntoView({ behavior: "smooth", block: "start" });
};
$("sort").onchange = renderResults;

const open = id => { $(id).hidden = false; };
const closeAll = () => document.querySelectorAll(".modal").forEach(m => m.hidden = true);
document.addEventListener("click", e => {
  if (e.target.closest("[data-close]") || e.target.classList.contains("modal")) closeAll();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeAll(); });

function tripSummary(x, s, extra = "") {
  const info = modeInfo[s.mode];
  return `<b>${info.icon} ${esc(x.op)}</b> (${esc(x.code)})<br>${esc(s.from)} ${fmtTime(x.dep)} → ${esc(s.to)} ${fmtTime(x.arr)}<br>
    ${esc(s.dateLabel)} · ${s.pax} passenger${s.pax > 1 ? "s" : ""}<br><b>Total: ${inr(x.price * s.pax)}</b>${extra}`;
}

// Booking is blocked until phone number and home address are provided
$("list").onclick = e => {
  const b = e.target.closest("[data-book]"); if (!b) return;
  selected = results.find(r => r.id === b.dataset.book);
  $("summary").innerHTML = tripSummary(selected, search);
  $("berr").hidden = true;
  open("bookModal");
  $("pname").focus();
};

$("bform").onsubmit = e => {
  e.preventDefault();
  const name = $("pname").value.trim(), phone = $("phone").value.trim(), addr = $("addr").value.trim();
  if (name.length < 2) return showErr($("berr"), "Please enter the passenger's full name.");
  if (!/^[6-9]\d{9}$/.test(phone)) return showErr($("berr"), "Enter a valid 10-digit mobile number (starting with 6-9).");
  if (addr.length < 10) return showErr($("berr"), "Please enter your complete home address.");

  const booking = { pnr: "TG" + Date.now().toString(36).toUpperCase().slice(-6), name, phone, addr,
    trip: selected, search, at: new Date().toISOString() };
  const all = JSON.parse(localStorage.getItem("tg_bookings") || "[]");
  all.unshift(booking);
  localStorage.setItem("tg_bookings", JSON.stringify(all.slice(0, 20)));

  $("bform").reset();
  $("pnr").textContent = booking.pnr;
  $("doneSummary").innerHTML = tripSummary(selected, search, `<br>Passenger: ${esc(name)} · +91 ${esc(phone)}`);
  closeAll(); open("doneModal");
};

$("myBookings").onclick = () => {
  const all = JSON.parse(localStorage.getItem("tg_bookings") || "[]");
  $("myList").innerHTML = all.length ? all.map(b => `<div class="bk"><b>${esc(b.pnr)}</b> · ${esc(b.name)}<br>
    ${modeInfo[b.search.mode].icon} ${esc(b.trip.op)} · ${esc(b.search.from)} → ${esc(b.search.to)}<br>
    ${esc(b.search.dateLabel)} · ${inr(b.trip.price * b.search.pax)}</div>`).join("")
    : "<p class='muted'>No bookings yet. Search and book your first trip!</p>";
  open("myModal");
};

fillSelects();
