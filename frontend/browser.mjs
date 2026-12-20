import { readFileSync } from "node:fs";
import { chromium, firefox } from "playwright-core";
import assert from "node:assert/strict";
const channel = process.env.TEST_BROWSER || "chrome";
const browser =
  channel === "firefox"
    ? await firefox.launch({ headless: true })
    : await chromium.launch({ channel, headless: true });
try {
  const page = await browser.newPage();
  await page.addInitScript({ path: "node_modules/axe-core/axe.min.js" });
  page.setDefaultTimeout(14000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const show = (t) => page.getByText(t, { exact: false }).first().waitFor();
  const fill = (k, v) => page.getByLabel(k).first().fill(v);
  await page.goto("http://127.0.0.1:" + process.argv[2]);
  const capture = async (name) =>
    process.env.CAPTURE_UI === "1" &&
    page.screenshot({
      path: ".playwright/" + name + ".png",
      animations: "disabled",
    });
  const issues = new Set();
  const check = async (name) => {
    await page.waitForTimeout(270);
    const results = await page.evaluate(async () =>
      (
        await window.axe.run({
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        })
      ).violations.map(
        (v) =>
          v.id +
          " " +
          v.nodes
            .slice(0, 2)
            .map((n) => n.target + " " + n.failureSummary)
            .join(" "),
      ),
    );
    for (const r of results)
      if (!issues.has(r)) {
        issues.add(r);
        console.log("AXE", name, r);
      }
  };
  await show("Discover Your Potential.");
  await page.evaluate(() => document.fonts.ready);
  console.log(
    "Local landing loadEventEnd (ms)",
    await page.evaluate(() =>
      Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
    ),
  );
  await capture("home");
  await check("home");
  assert.equal(
    await page.locator('link[rel="icon"]').getAttribute("href"),
    "/brand/careerdna.svg",
  );
  assert.ok(
    await page
      .locator(".brandSymbol")
      .first()
      .evaluate((el) => el.complete && el.naturalWidth > 0),
  );
  assert.equal(
    (
      await page.request.get(new URL("/brand/careerdna.svg", page.url()).href)
    ).status(),
    200,
  );

  await button("Create account");
  await check("register");
  await fill("Full Name", "Tester");
  await fill("Email Address", "student@example.org");
  const password = "Q7!xt3Lp";
  await page.locator("input[name=password]").fill(password);
  await page.locator("input[name=confirm]").fill("different");
  await button("Create Account");
  await show("Passwords must match.");
  await page.getByLabel("Show password").check();
  assert.equal(
    await page.locator("input[name=password]").getAttribute("type"),
    "text",
  );
  await page.getByLabel("Show password").uncheck();
  await page.locator("input[name=confirm]").fill(password);
  await button("Create Account");
  await show("Drop a resume");
  assert.equal(
    await page.locator("h1#content").textContent(),
    "Resume Intelligence",
  );
  const names = await page.locator("nav button").allTextContents();
  assert.deepEqual(names, [
    "Resume Intelligence",
    "Career Assessment",
    "Career Roadmap",
    "Skill Demand",
    "Opportunities",
    "CareerDNA Support",
    "Profile & Settings",
    "Dashboard",
  ]);
  const visit = async (name) => {
    if (page.viewportSize().width <= 900) await button("Menu");
    await page
      .locator("nav")
      .getByRole("button", { name, exact: true })
      .click();
    await page.locator("h1#content").waitFor();
    await page.locator(".skeleton").waitFor({ state: "hidden" });
    assert.equal(
      await page.locator("h1#content").textContent(),
      name === "Dashboard" ? "Welcome, Tester" : name,
    );
  };
  await button("Dashboard");
  await show("Welcome to CareerDNA AI");
  assert.ok(!(await page.locator("main").innerText()).includes("AI Engineer"));
  await show("Target role not selected");
  await capture("dashboard");
  await visit(names[0]);
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "empty.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(0),
  });
  await show("Choose a non-empty");
  await input.setInputFiles(process.argv[3]);
  await show("Detected skills");
  await show("Too little distinct text");
  await check("Resume analysis");
  assert.equal(await page.getByText("Confirm skills").count(), 0);
  await page.locator(".tags").getByText("Python", { exact: true }).waitFor();
  await page.locator(".status").getByText("Changes saved").waitFor();
  await page.reload();
  await visit(names[0]);
  await show("Detected skills");
  await page.getByText("Extracted text preview", { exact: true }).click();
  await show("Python SQL Projects Education");
  await button("Replace resume");
  await input.setInputFiles({
    name: "replacement.pdf",
    mimeType: "application/pdf",
    buffer: readFileSync(
      process.argv[3].replace("test.pdf", "replacement.pdf"),
    ),
  });
  await show("replacement.pdf");
  await show("Scoring breakdown");
  await show("Flask");
  assert.equal(
    await page.locator(".tags").getByText("SQL", { exact: true }).count(),
    0,
  );
  await page.locator(".status").getByText("Changes saved").waitFor();
  await page.reload();
  await show("Scoring breakdown");
  await page
    .getByText("Compare with a job description", { exact: true })
    .click();
  await fill(
    "Job requirements",
    "Required skills: Python, SQL and Git. confidential-test-note",
  );
  await show("2 of 3 recognized terms");
  await page
    .getByText("Compare with a job description", { exact: true })
    .click();
  await page.getByText("Optional AI resume feedback").click();
  await fill("Optional resume bullet", "Worked on Python scripts");
  await show("Local writing checks");
  await button("Check AI availability");
  const reviewRequest = page.waitForRequest((r) =>
    r.url().endsWith("/api/mentor"),
  );
  await button("Send skills to OpenAI");
  const reviewPayload = (await reviewRequest).postDataJSON();
  assert.ok(
    !reviewPayload.prompt.includes("replacement.pdf") &&
      !reviewPayload.prompt.includes("confidential-test-note"),
  );
  await show("Test response");
  await fill("Follow-up question", "What evidence should I include?");
  const nextRequest = page.waitForRequest((r) =>
    r.url().endsWith("/api/mentor"),
  );
  await button("Ask OpenAI");
  assert.deepEqual((await nextRequest).postDataJSON().history, [
    "Worked on Python scripts",
    "Test response",
  ]);
  await button("Clear AI context");
  await visit(names[1]);
  for (let i = 0; i < 5; i++) {
    await page.locator(".answer-option").first().click();
    await page.locator(".assessment-controls .button-primary").click();
  }
  await show("Initial career interest");
  async function guidance(title) {
    const summary = page.getByText(title, { exact: true }).first();
    await summary.click();
    const panel = summary.locator("..");
    await panel.getByText("Check AI availability").click();
    await panel.getByText("Send to OpenAI").click();
    await panel.getByText("Test response").waitFor();
    await summary.click();
  }
  await guidance("Optional AI guidance");
  await button("Choose this role and continue to Career Roadmap");
  await show("Required knowledge");
  await guidance("AI guidance · Overview");
  assert.equal(await page.locator(".subnav button").count(), 5);
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Target role").selectOption("Data Analyst");
  await page.locator(".status").getByText("Changes saved").waitFor();
  await button("Skill Verification");
  await page.getByLabel("Skill to verify").selectOption("Python");
  await button("Start verification");
  await page.locator("fieldset").first().waitFor();
  assert.equal(await page.locator("fieldset").count(), 5);
  for (const group of await page.locator("fieldset").all())
    await group.locator("input").first().check();
  await button("Submit answers");
  await show("5 answered");
  await guidance("AI quiz review");
  await check("feedback");
  await page.reload();
  await show("Detected skills");
  await visit(names[2]);
  await button("Skill Verification");
  await page.getByLabel("Skill to verify").selectOption("Python");
  await button("Retake verification");
  await button("Cancel attempt");
  await button("Skill Gap");
  await check("Skill gap");
  await button("Explore Other Roles");
  assert.equal(await page.locator(".roleList .box").count(), 15);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.locator(".roleList button.quiet:enabled").first().click();
  await button("Overview");
  assert.equal(
    await page.getByLabel("Target role").inputValue(),
    "Data Analyst",
  );
  await visit(names[3]);
  const sourceToggle = page.locator(".sources summary");
  await sourceToggle.click();
  const sources = page.locator(".sources a");
  await sources.nth(12).waitFor();
  assert.equal(await sources.count(), 13);
  for (const link of await sources.all()) {
    assert.equal(await link.getAttribute("target"), "_blank");
    assert.match(await link.getAttribute("href"), /^https:\/\/(?!api\.)/);
  }
  assert.equal(
    await sources.filter({ hasText: "Quora" }).getAttribute("href"),
    "https://jobs.ashbyhq.com/quora",
  );
  await sourceToggle.click();
  await button("Growing");
  await show("Too few listings");
  await button("Demand");
  await page.locator(".filtersPanel summary").click();
  await page.getByLabel("Technology domain").selectOption("Data and AI");
  await page.locator(".barRow summary").first().click();
  await visit(names[2]);
  await button("Certifications");
  assert.equal(await page.locator(".certificate-item").count(), 9);
  await visit(names[4]);
  const recheck = page.waitForResponse((r) =>
    r.url().endsWith("/api/opportunities/refresh"),
  );
  await button("Refresh Opportunities");
  assert.equal((await recheck).status(), 200);
  await button("Internships");
  await show("Test internship");
  await show("Last successful verification");
  assert.equal(await page.locator(".applyLink").count(), 2);
  await fill("Search listings", "no such title");
  await show("No matches");
  await fill("Search listings", "Test internship");
  await show("Test internship");
  await page
    .getByText("Compare resume with this listing", { exact: true })
    .first()
    .click();
  await show("1 of 2 recognized terms");
  await guidance("AI resume tailoring");
  await page.getByText("Prepare application", { exact: true }).first().click();
  await button("Cover Letter Builder");
  assert.equal(
    await page.getByLabel("Position title").inputValue(),
    "Test internship",
  );
  await visit(names[4]);
  await button("Hackathons");
  await show("No current listings");
  await visit(names[5]);
  await show("Model listed");
  await fill("Recipient", "Professor");
  await fill("Relevant details", "May I request feedback?");
  await button("Create email");
  assert.match(
    await page.getByLabel("Editable result").inputValue(),
    /Professor/,
  );
  for (const share of [false, true]) {
    await page.getByLabel("Include my career profile").setChecked(share);
    const pending = page.waitForRequest((r) => r.url().endsWith("/api/mentor"));
    await button("Generate with OpenAI");
    const emailPrompt = (await pending).postDataJSON().prompt;
    assert.equal(emailPrompt.includes("Python"), share);
    assert.ok(emailPrompt.includes("Professor"));
    assert.ok(emailPrompt.includes("May I request feedback?"));
    await show("AI-generated");
    assert.match(await page.getByLabel("Editable result").inputValue(), /^Subject: /);
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text) => { window.__copiedResult = text; } },
    });
  });
  const emailResult = await page.getByLabel("Editable result").inputValue();
  await button("Copy result");
  await page.getByText("Copied.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.__copiedResult), emailResult);
  assert.equal(await page.locator(".subnav button").count(), 4);
  await button("Cover Letter Builder");
  await fill("Organization", "Sample");
  await button("Build letter");
  await show("Editable template");
  await button("Improve with OpenAI");
  await show("AI-generated");
  await check("Cover letter");
  await button("Interview Preparation");
  await show("Sample answer");
  await page.getByLabel("Interview mode").selectOption("Mock Interview Mode");
  await button("Generate question with OpenAI");
  await show("Test response");
  await fill(
    "Your answer",
    "I would check the data against an independent example.",
  );
  await button("Evaluate with OpenAI");
  await show("AI-generated · OpenAI");
  await button("Use local question");
  for (let i = 0; i < 3; i++) {
    await fill(
      "Your answer",
      "I checked a result because the example needed testing.",
    );
    await button("Review answer");
    await show("Offline guide");
    await button(i === 2 ? "Finish interview" : "Next question");
  }
  await show("Mock interview complete");
  await check("Interview");
  await button("Student Problem Solver");
  await fill("Describe your situation", "I struggle with recursion");
  await button("Get next steps");
  assert.match(
    await page.getByLabel("Editable result").inputValue(),
    /factorial/,
  );
  await button("Ask OpenAI");
  await show("Ask a follow-up");
  await fill("Ask a follow-up", "Could you show a smaller example?");
  const follow = page.waitForRequest((r) => r.url().endsWith("/api/mentor"));
  await button("Ask OpenAI");
  assert.deepEqual((await follow).postDataJSON().history, [
    "I struggle with recursion",
    "Test response",
  ]);
  await show("2 recent exchanges");
  await button("Clear conversation");
  await fill("Describe your situation", "Latest news today");
  await button("Ask OpenAI");
  await show("Live information unavailable");
  await fill("Describe your situation", "Current internships");
  await button("Get next steps");
  await show("Cached source records");
  await check("Solver");
  await page.route("**/api/mentor/health", (route) =>
    route.fulfill({ json: { ready: false, provider: null } }),
  );
  await button("Recheck connection");
  await show("AI unavailable");
  await page.unroute("**/api/mentor/health");
  await button("Recheck connection");
  await show("Model listed");
  for (const width of [1440, 1024, 768, 375]) {
    console.log("Testing", width);
    await page.setViewportSize({ width, height: 820 });
    if (width === 1024 || width === 768) await button("Theme");
    if (width <= 900) {
      await button("Menu");
      await page.locator("#navigation .close:focus").waitFor();
      await page.keyboard.press("Shift+Tab");
      await page.locator("#navigation summary:focus").waitFor();
      await page.keyboard.press("Tab");
      await page.locator("#navigation .close:focus").waitFor();
      await check("Menu");
    }
    if (width <= 900) await page.keyboard.press("Escape");
    assert.equal(await page.locator("header input").count(), 0);
    for (const name of names) {
      await visit(name);
      await check(width + " " + name);
      if (width === 1440 || width === 375)
        await capture(width + name.replaceAll(" ", ""));
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push(width + " overflow " + name);
    }
  }
  await visit(names[0]);
  for (const filename of ["scan.png", "sample.docx"]) {
    await button("Replace resume");
    await input.setInputFiles(process.argv[3].replace("test.pdf", filename));
    await show(filename);
    await show("Scoring breakdown");
    await page
      .locator(".tags")
      .getByText("SQL", { exact: true })
      .first()
      .waitFor();
    await page.locator(".status").getByText("Changes saved").waitFor();
    if (filename === "scan.png") await show("Scan processed");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
  }
  page.once("dialog", (d) => d.accept());
  await button("Delete resume");
  await show("Resume removed");
  await page.locator(".status").getByText("Changes saved").waitFor();
  await page.reload();
  await show("Drop a resume");
  await visit(names[0]);
  await show("Drop a resume");
  await button("Account");
  await button("Sign out");
  await show("Discover Your Potential.");
  await capture("mobileHome");
  await button("Sign in");
  await fill("Email Address", "student@example.org");
  assert.equal(await page.locator("input[name=code]").count(), 0);
  await page.locator("input[name=password]").fill("incorrect");
  await button("Login");
  await show("Email or password incorrect.");
  await check("Login error");
  await page.locator("input[name=password]").fill(password);
  await button("Login");
  await show("Drop a resume");
  await button("Account");
  await button("Sign out");
  await show("Discover Your Potential.");
  assert.deepEqual(errors, []);
  assert.equal(issues.size, 0);
  console.log(channel + " flows passed", names.length, "pages at 4 widths");
} finally {
  await browser.close();
}
