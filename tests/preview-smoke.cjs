const assert = require("node:assert/strict");
async function smoke() {
  const host = process.argv[2];
  assert.match(host, /^minha-dieta-[a-z0-9]+-venezayolmari-8917\.vercel\.app$/);
  assert.equal(process.env.VERCEL_ENV, "preview");
  assert.ok(process.env.DIET_PREVIEW_ACCESS_KEY);
  const week = "2099-01-05";
  const url = "https://" + host + "/api/state?week=" + week;
  let cookie = "";
  async function request(body) {
    return fetch(url, {
      method: body ? "POST" : "GET",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        cookie,
        "x-vercel-protection-bypass": process.env.DIET_SMOKE_PROTECTION,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  }
  assert.equal((await request()).status, 401);
  const login = await request({
    action: "login",
    key: process.env.DIET_PREVIEW_ACCESS_KEY,
  });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];
  const previous = await (await request()).json();
  assert.ok(Array.isArray(previous.checks));
  assert.ok(!previous.checks.includes("batch:1-7"));
  for (const checked of [true, false]) {
    assert.equal(
      (
        await request({
          action: "toggle",
          week,
          section: "batch",
          item: "1-7",
          checked,
        })
      ).status,
      200,
    );
    assert.equal(
      (await (await request()).json()).checks.includes("batch:1-7"),
      checked,
    );
  }
  assert.equal((await request({ action: "logout" })).status, 200);
  console.log("PREVIEW_NEON_OK");
}
smoke().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
