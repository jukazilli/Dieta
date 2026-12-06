const meals = [
  ["07h00", "Café da manhã", ["3 ovos cozidos"], 234, 19],
  ["10h00", "Pré-treino", ["300 g de batata-doce assada"], 270, 6],
  [
    "Após o treino",
    "Pós-treino",
    ["300 ml de leite integral", "40 g de aveia", "1 banana (100 g)"],
    424,
    16,
  ],
  [
    "15h30",
    "Almoço",
    [
      "250 g de peito de frango",
      "300 g de batata inglesa",
      "10 g de óleo ou azeite",
    ],
    764,
    83,
  ],
  [
    "19h30",
    "Jantar",
    ["2 ovos cozidos", "100 g de peito de frango", "200 g de cenoura cozida"],
    391,
    45,
  ],
];
const groceries = [
  ["Peito de frango cru", "3,3 kg", 59.4],
  ["Ovos", "35 unidades", 24.5],
  ["Batata-doce", "2,5 kg", 8.75],
  ["Batata inglesa", "2,4 kg", 9.6],
  ["Cenoura", "1,6 kg", 6.4],
  ["Leite integral", "2,1 litros", 10.5],
  ["Aveia", "280 g", 4.2],
  ["Banana", "7 unidades", 5],
  ["Óleo e temperos", "Consumo semanal", 3],
];
const batch = [
  ["Cozinhar os ovos", "15 unidades", "20 unidades"],
  ["Preparar o frango", "1.050 g", "1.400 g"],
  ["Assar a batata-doce", "900 g", "1.200 g"],
  ["Cozinhar a batata inglesa", "900 g", "1.200 g"],
  ["Cozinhar a cenoura", "600 g", "800 g"],
  ["Separar as marmitas de almoço", "3 marmitas", "4 marmitas"],
  ["Separar as porções do jantar", "3 porções", "4 porções"],
  ["Refrigerar e congelar as porções", "3 dias", "4 dias"],
];
const app = document.getElementById("app"),
  nav = document.getElementById("nav"),
  tabs = document.getElementById("tabs");
const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const fmt = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const num = (n) => n.toLocaleString("pt-BR");
function saoPauloDate(date) {
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return [parts.year, parts.month, parts.day].join("-");
}
const today = saoPauloDate(new Date());
const now = new Date(today + "T00:00:00Z");
const iso = (d) => d.toISOString().slice(0, 10);
const add = (s, n) => {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const currentWeek = add(today, -((now.getUTCDay() + 6) % 7));
let week = currentWeek,
  day = (now.getUTCDay() + 6) % 7,
  tab = "meals",
  batchDay = 0,
  checks = new Set(),
  busy = false,
  logged = false,
  loaded = false,
  status = "",
  error = false;
const has = (s, i) => checks.has(s + ":" + i),
  dis = () => (busy || !loaded ? "disabled" : ""),
  bar = (n, total, orange = false) =>
    '<div class="bar ' +
    (orange ? "orange" : "") +
    '"><i style="width:' +
    Math.min(100, (100 * n) / (total || 1)) +
    '%"></i></div>',
  short = (s) => s.slice(8, 10) + "/" + s.slice(5, 7),
  metric = (label, value, sub, n, total, orange = false) =>
    '<div class="metric"><small>' +
    label +
    '</small><div class="big ' +
    (orange ? "orange" : "green") +
    '">' +
    value +
    "</div><small>" +
    sub +
    "</small>" +
    bar(n, total, orange) +
    "</div>";
async function api(method, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("/api/state?week=" + week, {
      method,
      signal: controller.signal,
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(data.error), { status: response.status });
    return data;
  } catch (e) {
    if (e.status) throw e;
    throw new Error(
      "Sem resposta do servidor. Confira sua conexão e tente novamente.",
    );
  } finally {
    clearTimeout(timer);
  }
}
let prices = {};
function acceptState(data) {
  checks = new Set(data.checks);
  prices = data.prices || {};
}
function login(message = "") {
  logged = false;
  nav.hidden = true;
  app.innerHTML =
    '<div class="login"><div class="eyebrow">Acesso pessoal</div><h1>Minha Dieta</h1><p class="note">Seu planejamento alimentar, salvo na nuvem.</p><form id="login"><label for="key">Chave de acesso</label><input type="password" id="key" required autocomplete="current-password" placeholder="Cole sua chave pessoal"><button class="primary">Entrar</button><p id="loginmsg" class="status err"></p></form></div>';
  document.getElementById("loginmsg").textContent = message;
  document.getElementById("login").onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    btn.disabled = true;
    try {
      await api("POST", {
        action: "login",
        key: document.getElementById("key").value.trim(),
      });
      await load();
    } catch (e) {
      document.getElementById("loginmsg").textContent = e.message;
      btn.disabled = false;
    }
  };
}
async function load() {
  busy = true;
  loaded = false;
  checks = new Set();
  status = "Sincronizando…";
  if (logged) render();
  try {
    const d = await api("GET");
    acceptState(d);
    logged = true;
    loaded = true;
    status = "Sincronizado com Neon";
    error = false;
  } catch (e) {
    if (e.status === 401) {
      busy = false;
      login();
      return;
    }
    if (!logged) {
      busy = false;
      recover();
      return;
    }
    status = e.message;
    error = true;
    loaded = false;
  }
  busy = false;
  render();
}
async function save(change) {
  if (busy || !loaded) return;
  busy = true;
  status = "Salvando…";
  render();
  try {
    const d = await api("POST", { ...change, week });
    acceptState(d);
    status = "Salvo na nuvem";
    error = false;
  } catch (e) {
    if (e.status === 401) {
      busy = false;
      login();
      return;
    }
    status = e.message;
    error = true;
    loaded = false;
  }
  busy = false;
  render();
}
function item(s, i, title, details, extra = "", price = "") {
  const checked = has(s, i);
  return (
    '<label class="item ' +
    (checked ? "done" : "") +
    '"><input type="checkbox" data-section="' +
    s +
    '" data-item="' +
    i +
    '" ' +
    (checked ? "checked " : "") +
    dis() +
    '><div class="body"><h3>' +
    title +
    "</h3>" +
    details +
    extra +
    "</div>" +
    (price ? '<span class="price">' + price + "</span>" : "") +
    "</label>"
  );
}
const icons = {
  shopping:
    '<path d="M3 10h18l-2 10H5L3 10Z"/><path d="m7 10 5-7 5 7M9 14v3m6-3v3"/>',
  meals:
    '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M20 3c-4 0-5 5-5 10h5m0-10v18"/>',
  batch:
    '<path d="M3 8h18M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M9 5h6M2 12h3m14 0h3"/>',
};
function render() {
  nav.hidden = false;
  tabs.innerHTML = [
    ["shopping", "Compras"],
    ["meals", "Refeições"],
    ["batch", "Preparos"],
  ]
    .map(
      ([s, n]) =>
        '<button data-tab="' +
        s +
        '" class="' +
        (tab === s ? "active" : "") +
        '" ' +
        (tab === s ? 'aria-current="page"' : "") +
        '><svg viewBox="0 0 24 24">' +
        icons[s] +
        "</svg>" +
        n +
        "</button>",
    )
    .join("");
  let body =
    '<header><div><p class="eyebrow">Meu plano alimentar</p><h1>Minha Dieta<span class="orange">.</span></h1><p class="muted">Emagrecimento &amp; hipertrofia</p></div><button class="ghost" id="logout" ' +
    (busy ? "disabled" : "") +
    ' aria-label="Sair">Sair</button></header><div class="week"><button id="prev" aria-label="Semana anterior" ' +
    (busy ? "disabled" : "") +
    '>‹</button><div class="weekcenter">' +
    short(week) +
    " – " +
    short(add(week, 6)) +
    " / " +
    week.slice(0, 4) +
    "<br><small>" +
    (week === currentWeek ? "Semana atual" : "Histórico semanal") +
    '</small></div><button id="next" aria-label="Próxima semana" ' +
    (busy ? "disabled" : "") +
    ">›</button></div>";
  if (tab === "meals") {
    const k = meals.reduce(
        (a, m, i) => a + (has("meals", day + "-" + i) ? m[3] : 0),
        0,
      ),
      p = meals.reduce(
        (a, m, i) => a + (has("meals", day + "-" + i) ? m[4] : 0),
        0,
      ),
      count = [...checks].filter((x) => x.startsWith("meals:")).length;
    body +=
      '<div class="metrics">' +
      metric("Calorias consumidas", num(k), "de 2.083 kcal", k, 2083, true) +
      metric("Proteínas consumidas", p + " g", "de 169 g", p, 169) +
      '</div><div class="section"><div class="sectionhead"><h2>Refeições</h2><small>' +
      count +
      '/35 na semana</small></div><div class="days">' +
      days
        .map(
          (d, i) =>
            '<button data-day="' +
            i +
            '" class="day ' +
            (i === day ? "active" : "") +
            '">' +
            d +
            "<b>" +
            add(week, i).slice(8) +
            "</b><span>" +
            meals.filter((_, j) => has("meals", i + "-" + j)).length +
            "/5</span></button>",
        )
        .join("") +
      '</div><div class="panel">' +
      meals
        .map((m, i) =>
          item(
            "meals",
            day + "-" + i,
            m[1],
            "<small>" +
              m[0] +
              '</small><div class="food">' +
              m[2].join("<br>") +
              "</div>",
            '<div class="pill">' +
              m[3] +
              " kcal · " +
              m[4] +
              " g proteína</div>",
          ),
        )
        .join("") +
      '</div><p class="note">Restam ' +
      num(2083 - k) +
      " kcal e " +
      (169 - p) +
      " g de proteína do plano. Valores aproximados; pesos dos alimentos preparados, exceto aveia.</p></div>";
  }
  if (tab === "shopping") {
    const items = groceries.map(([name, qty, amount], i) => [
      name,
      qty,
      prices[i] ?? amount,
    ]);
    const total = items.reduce((a, m) => a + m[2], 0),
      bought = items.reduce(
        (a, m, i) => a + (has("shopping", String(i)) ? m[2] : 0),
        0,
      ),
      count = groceries.filter((_, i) => has("shopping", String(i))).length;
    body +=
      '<div class="metrics">' +
      metric(
        "Orçamento semanal",
        fmt.format(total),
        fmt.format(total / 7) + " por dia",
        bought,
        total,
        true,
      ) +
      metric(
        "Valor marcado",
        fmt.format(bought),
        "Falta " + fmt.format(total - bought),
        bought,
        total,
      ) +
      '</div><div class="section"><div class="sectionhead"><h2>Lista de compras</h2><small>' +
      count +
      '/9 itens</small></div><div class="panel">' +
      items
        .map(
          (m, i) =>
            item(
              "shopping",
              String(i),
              m[0],
              "<small>" + m[1] + "</small>",
              "",
              fmt.format(m[2]),
            ) +
            '<input class="editprice" aria-label="Preço semanal de ' +
            m[0] +
            '" type="number" step="0.01" min="0" max="99999" inputmode="decimal" data-price="' +
            i +
            '" value="' +
            m[2] +
            '" ' +
            dis() +
            ">",
        )
        .join("") +
      '</div><p class="note">Estimativa mensal: ' +
      fmt.format((total / 7) * 30) +
      ". Preços estimados, não cotados; pesos de compra antes do preparo.</p></div>";
  }
  if (tab === "batch") {
    const count = batch.filter((_, i) =>
      has("batch", batchDay + "-" + i),
    ).length;
    body +=
      '<div class="section"><div class="sectionhead"><h2>Batch cooking</h2><small>' +
      count +
      '/8 etapas</small></div><p class="note">Organize a semana em dois preparos.</p><div class="batchtabs"><button data-batch="0" class="' +
      (batchDay === 0 ? "active" : "") +
      '">Domingo · 3 dias</button><button data-batch="1" class="' +
      (batchDay === 1 ? "active" : "") +
      '">Quarta · 4 dias</button></div><p class="note">' +
      (batchDay === 0
        ? "Preparo em " + short(add(week, -1)) + " para segunda a quarta"
        : "Preparo em " + short(add(week, 2)) + " para quinta a domingo") +
      "</p>" +
      bar(count, 8) +
      '<div class="panel" style="margin-top:15px">' +
      batch
        .map((m, i) =>
          item(
            "batch",
            batchDay + "-" + i,
            m[0],
            "<small>" + m[batchDay + 1] + "</small>",
          ),
        )
        .join("") +
      '</div><div class="section"><h2>Montagem das marmitas</h2><div class="batchcards" style="margin-top:12px"><div><h3>Almoço</h3>250 g de frango<br>300 g de batata inglesa<br>10 g de óleo</div><div><h3>Jantar</h3>100 g de frango<br>200 g de cenoura<br>2 ovos cozidos</div></div><p class="note">Refrigere prontamente após preparar. Congele as porções que serão consumidas depois de três dias; mantenha os ovos cozidos refrigerados separadamente.</p></div></div>';
  }
  body +=
    '<p id="status" role="status" class="status ' +
    (error ? "err" : "") +
    '"></p>' +
    (error
      ? '<button id="retry" class="ghost">Tentar sincronizar novamente</button>'
      : "");
  app.innerHTML = body;
  document.getElementById("status").textContent = status;
  document.getElementById("prev").onclick = () => {
    week = add(week, -7);
    load();
  };
  document.getElementById("next").onclick = () => {
    week = add(week, 7);
    load();
  };
  document.getElementById("logout").onclick = async () => {
    busy = true;
    render();
    try {
      await api("POST", { action: "logout" });
      login();
    } catch (e) {
      busy = false;
      status = e.message;
      error = true;
      render();
    }
  };
  document.querySelectorAll("[data-price]").forEach(
    (el) =>
      (el.onchange = () => {
        if (el.value && el.reportValidity())
          save({
            action: "price",
            item: el.dataset.price,
            price: el.valueAsNumber,
          });
        else render();
      }),
  );
  document
    .querySelectorAll("[data-section]")
    .forEach(
      (el) =>
        (el.onchange = () =>
          save({
            action: "toggle",
            section: el.dataset.section,
            item: el.dataset.item,
            checked: el.checked,
          })),
    );
  document.querySelectorAll("[data-tab]").forEach(
    (el) =>
      (el.onclick = () => {
        tab = el.dataset.tab;
        render();
      }),
  );
  document.querySelectorAll("[data-day]").forEach(
    (el) =>
      (el.onclick = () => {
        day = Number(el.dataset.day);
        render();
      }),
  );
  document.querySelectorAll("[data-batch]").forEach(
    (el) =>
      (el.onclick = () => {
        batchDay = Number(el.dataset.batch);
        render();
      }),
  );
  document.getElementById("retry")?.addEventListener("click", load);
}
load().finally(() => clearTimeout(window.bootTimer));
