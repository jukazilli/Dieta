const { Pool } = require("pg");
const crypto = require("node:crypto");
let pool;
const preview = process.env.VERCEL_ENV === "preview";
const key = () =>
  preview ? process.env.DIET_PREVIEW_ACCESS_KEY : process.env.DIET_ACCESS_KEY;
const databaseUrl = preview
  ? process.env.DIET_PREVIEW_DATABASE_URL
  : process.env.DATABASE_URL;
function eq(a, b) {
  const x = Buffer.from(String(a || "")),
    y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function sign(t) {
  return crypto.createHmac("sha256", key()).update(String(t)).digest("hex");
}
function authorized(req) {
  const s =
    (req.headers.cookie || "").match(/(?:^|;\s*)diet_session=([^;]+)/)?.[1] ||
    "";
  const [t, h] = s.split(".");
  return (
    /^\d{10}$/.test(t || "") && Number(t) > Date.now() / 1000 && eq(h, sign(t))
  );
}
function validWeek(w) {
  if (typeof w !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(w)) return false;
  const d = new Date(w + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === w && d.getUTCDay() === 1;
}
function validItem(s, i) {
  return (
    typeof i === "string" &&
    ({ meals: /^[0-6]-[0-4]$/, shopping: /^[0-8]$/, batch: /^[01]-[0-7]$/ }[
      s
    ]?.test(i) ||
      false)
  );
}
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    if (!key() || !databaseUrl)
      return res.status(503).json({ error: "Configuração indisponível" });
    pool ||= new Pool({
      connectionString: databaseUrl,
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 5000,
      statement_timeout: 5000,
    });
    const b =
      typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    if (req.method === "POST") {
      if (
        !String(req.headers["content-type"] || "").startsWith(
          "application/json",
        )
      )
        return res.status(415).json({ error: "Formato inválido" });
      if (
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        return res.status(403).json({ error: "Origem inválida" });
      if (b.action === "login") {
        const limit =
          await pool.query(`INSERT INTO diet_login_limits VALUES (1,now(),1)
ON CONFLICT (bucket) DO UPDATE SET
attempts=CASE WHEN diet_login_limits.started_at < now()-interval '1 minute' THEN 1 ELSE diet_login_limits.attempts+1 END,
started_at=CASE WHEN diet_login_limits.started_at < now()-interval '1 minute' THEN now() ELSE diet_login_limits.started_at END RETURNING attempts`);
        if (limit.rows[0].attempts > 12) {
          res.setHeader("Retry-After", "60");
          return res
            .status(429)
            .json({ error: "Muitas tentativas. Aguarde um minuto." });
        }
        if (typeof b.key !== "string" || !eq(b.key, key()))
          return res.status(401).json({ error: "Chave incorreta" });
        const t = Math.floor(Date.now() / 1000) + 2592000;
        res.setHeader(
          "Set-Cookie",
          "diet_session=" +
            t +
            "." +
            sign(t) +
            "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000",
        );
        return res.json({ ok: true });
      }
      if (b.action === "logout") {
        res.setHeader(
          "Set-Cookie",
          "diet_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0",
        );
        return res.json({ ok: true });
      }
    }
    if (!authorized(req))
      return res.status(401).json({ error: "Entre para continuar" });
    const w = req.method === "GET" ? req.query.week : b.week;
    if (!validWeek(w))
      return res.status(400).json({ error: "Semana inválida" });
    if (req.method === "POST") {
      if (b.action === "price") {
        if (
          !/^[0-8]$/.test(b.item) ||
          typeof b.item !== "string" ||
          !Number.isFinite(b.price) ||
          b.price < 0 ||
          b.price > 99999 ||
          Number(b.price.toFixed(2)) !== b.price
        )
          return res.status(400).json({ error: "Preço inválido" });
        await pool.query(
          "INSERT INTO diet_prices VALUES ($1,$2,$3) ON CONFLICT (week_start,item) DO UPDATE SET price=EXCLUDED.price",
          [w, b.item, b.price],
        );
      } else {
        if (
          b.action !== "toggle" ||
          !validItem(b.section, b.item) ||
          typeof b.checked !== "boolean"
        )
          return res.status(400).json({ error: "Item inválido" });
        await pool.query(
          "INSERT INTO diet_checks (week_start,section,item,checked) VALUES ($1,$2,$3,$4) ON CONFLICT (week_start,section,item) DO UPDATE SET checked=EXCLUDED.checked,updated_at=now()",
          [w, b.section, b.item, b.checked],
        );
      }
    } else if (req.method !== "GET")
      return res.status(405).json({ error: "Método inválido" });
    const r = await pool.query(
      "SELECT section,item FROM diet_checks WHERE week_start=$1 AND checked=true",
      [w],
    );
    const prices = await pool.query(
      "SELECT item,price FROM diet_prices WHERE week_start=$1",
      [w],
    );
    return res.json({
      prices: Object.fromEntries(
        prices.rows.map((r) => [r.item, Number(r.price)]),
      ),
      checks: r.rows.map((x) => x.section + ":" + x.item),
    });
  } catch (e) {
    console.error("diet request failed", e.code || e.name);
    return res
      .status(500)
      .json({ error: "Não foi possível sincronizar. Tente novamente." });
  }
};
