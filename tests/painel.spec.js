const { test, expect } = require("@playwright/test");
test("sessão, refeições, compras e preparos por semana", async ({
  page,
  browser,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.setFixedTime(
    new Date(
      info.project.name === "webkit"
        ? "2031-01-01T01:00:00Z"
        : "2026-01-01T01:00:00Z",
    ),
  );
  await page.goto("/");
  await page.locator("#key").fill("invalid");
  await page.getByText("Entrar", { exact: true }).click();
  await expect(page.locator("#loginmsg")).toHaveText("Chave incorreta");
  await page.locator("#key").fill(process.env.DIET_ACCESS_KEY);
  await page.getByText("Entrar", { exact: true }).click();
  await expect(page.locator("[data-tab]")).toHaveCount(3);
  const activeDay = page.locator(".day.active");
  await expect(activeDay.locator("b")).toHaveText("31");
  const meal = page.locator("[data-section=meals]").first();
  await meal.check();
  await expect(page.locator(".metric").first()).toContainText(info.project.name === "webkit" ? "216" : "234");
  await expect(page.locator(".metric").nth(1)).toContainText("19 g");
  await meal.uncheck();
  await expect(page.locator(".metric").first().locator(".big")).toHaveText("0");
  await page.locator("[data-tab=shopping]").click();
  const price = page.locator('[data-price="0"]');
  await price.fill("50");
  await price.press("Tab");
  await expect(page.locator("#status")).toHaveText("Salvo na nuvem");
  await page.locator("[data-section=shopping]").first().check();
  await expect(page.locator(".metric").nth(1).locator(".big")).toContainText(
    "50,00",
  );
  await expect(page.locator(".metric").first()).toContainText(info.project.name === "webkit" ? "118,25" : "121,95");
  await page.locator("[data-tab=batch]").click();
  const batch = page.locator("[data-section=batch]").first();
  await batch.check();
  await expect(page.locator("#status")).toHaveText("Salvo na nuvem");
  await page.locator("#next").click();
  await expect(batch).not.toBeChecked();
  await page.locator("#prev").click();
  await expect(batch).toBeChecked();
  await page.reload();
  await page.locator("[data-tab=batch]").click();
  await expect(batch).toBeChecked();
  const state = await page.context().storageState();
  expect(state.cookies[0]).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
  });
  const reopened = await browser.newContext({
    storageState: state,
    ignoreHTTPSErrors: true,
    baseURL: "https://127.0.0.1:4173",
  });
  const fresh = await reopened.newPage();
  await fresh.goto("/");
  await expect(fresh.locator("#logout")).toBeVisible();
  await fresh.locator("#logout").click();
  await expect(fresh.locator("#key")).toBeVisible();
  await fresh.reload();
  await expect(fresh.locator("#key")).toBeVisible();
  await reopened.close();
  expect(errors).toEqual([]);
});
test("rota protegida e inicialização recuperável", async ({
  page,
  request,
}) => {
  const url = "/api/state?week=2025-12-29";
  expect((await request.get(url)).status()).toBe(401);
  expect(
    (await request.post(url, { data: { action: "toggle" } })).status(),
  ).toBe(401);
  expect(
    (
      await request.get(url, {
        headers: { cookie: "diet_session=1000000000.expired" },
      })
    ).status(),
  ).toBe(401);
  await page.route("**/api/state*", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("Tentar novamente")).toBeVisible();
  await page.unroute("**/api/state*");
  await page.getByText("Tentar novamente").click();
  await expect(page.locator("#key")).toBeVisible();
});

test("reproduz a falha de sintaxe na versão de referência", async ({
  page,
}) => {
  const html = require("node:child_process").execFileSync(
    "git",
    ["show", "a9e6c946f65d794948f9ddcbcca4e350a80d25c2:public/index.html"],
    { encoding: "utf8" },
  );
  await page.route("**/baseline", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  const failure = page.waitForEvent("pageerror");
  await page.goto("/baseline");
  expect((await failure).name).toBe("SyntaxError");
  await expect(page.locator("#app")).toHaveText("Carregando seu painel…");
});

test("requisição pendente permite nova tentativa", async ({ page }) => {
  await page.clock.install();
  await page.route("**/api/state*", () => {});
  await page.goto("/");
  await page.clock.fastForward(12500);
  await expect(page.getByText("Tentar novamente")).toBeVisible();
});

test("Dieta V2 inicia em 06/12 e mantém histórico e IDs de compras", async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-12-06T15:00:00Z"));
  await page.route("**/api/state*", route => route.fulfill({json:{checks:[],prices:{}}}));
  await page.goto("/");
  await expect(page.getByText("Dieta V2 · Início: 06/12/2026")).toBeVisible();
  await expect(page.locator(".metric").first()).toContainText("1.908");
  await expect(page.locator(".metric").nth(1)).toContainText("174 g");
  await expect(page.getByText(/Panqueca sem óleo/)).toBeVisible();
  await page.locator('[data-day="5"]').click();
  await expect(page.locator(".metric").first()).toContainText("2.083");
  await page.locator('[data-day="6"]').click();
  await page.locator('[data-tab="shopping"]').click();
  await expect(page.getByText("49 unidades")).toBeVisible();
  await expect(page.locator("[data-section=shopping]")).toHaveCount(7);
  await expect(page.locator('[data-price="6"]')).toBeVisible();
  await expect(page.getByText("Leite integral")).toHaveCount(0);
  await page.locator('[data-tab="batch"]').click();
  await expect(page.getByText(/21 unidades/)).toBeVisible();
  await expect(page.getByText(/2 ovos mexidos sem óleo/)).toBeVisible();
  await page.locator('[data-batch="1"]').click();
  await expect(page.getByText(/28 unidades/)).toBeVisible();
});
