import { createRoot } from "react-dom/client";
import App from "../src/app/App";
import * as services from "../src/app/services";
import { saveRecord } from "../src/app/domain/saveRecord";
import { lifecycle } from "./hosted-lifecycle.mjs";
import { exercise } from "./hosted-flow.mjs";
import { assertFixtureIdentity, stagingUrl } from "./qa-fixture-identity.mjs";
const { email, password, id: fixtureId } = QA_LOGIN;
const db = services.supabase;
const report = document.querySelector("#results");
const log = JSON.parse(sessionStorage.getItem("checks") || "[]");
const pass = (name) => {
  log.push(name);
  sessionStorage.setItem("checks", JSON.stringify(log));
};
let phase = "sign-in screen";
function check(value) {
  if (!value) throw Error("check");
}
const canonical = (value) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
const assert = {
  ok: check,
  equal: (a, b) => check(a === b),
  deepEqual: (a, b) => check(canonical(a) === canonical(b)),
};
const wait = async (name, fn) => {
  phase = name;
  for (let i = 0; i < 150; i++) {
    const result = await fn();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw Error("timeout");
};
function fill(input, value) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(
    input,
    value,
  );
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
const button = (name) =>
  Array.from(document.querySelectorAll("button")).find(
    (el) => el.innerText.trim() === name,
  );
async function submit(heading, values) {
  await wait(heading, () => document.body.innerText.includes(heading));
  const form = document.querySelector("form");
  values.forEach((value, i) => fill(form.querySelectorAll("input")[i], value));
  await new Promise((resolve) => setTimeout(resolve, 80));
  form.requestSubmit();
}
async function run() {
  if (sessionStorage.getItem("deleting")) {
    phase = "deletion restart";
    check((await db.auth.getSession()).data.session === null);
    const { error, data } = await db.auth.signInWithPassword({
      email,
      password,
    });
    check(
      !data.session &&
        error?.status === 400 &&
        (error.code === "invalid_credentials" ||
          error.message === "Invalid login credentials"),
    );
    pass("account removal after restart");
    return;
  }
  phase = "fixture identity preflight";
  check(db.supabaseUrl.replace(/\/$/, "") === stagingUrl);
  const preflight = await db.auth.signInWithPassword({email,password});
  try {
    check(!preflight.error);
    assertFixtureIdentity(preflight.data?.user, {email,id:fixtureId});
  } finally {
    const { error } = await db.auth.signOut();
    check(!error);
  }
  const root = createRoot(document.querySelector("#app"));
  root.render(<App />);
  (await wait("welcome", () => button("Sign In"))).click();
  await wait("credentials", () => document.querySelector("input[name=email]"));
  fill(document.querySelector("input[name=email]"), email);
  fill(document.querySelector("input[name=password]"), password);
  document.querySelector("input[name=email]").form.requestSubmit();
  await wait(
    "login",
    () => document.querySelector(".hh-setup") || button("Quick actions"),
  );
  const user = (await db.auth.getSession()).data.session?.user;
  assertFixtureIdentity(user, {email,id:fixtureId});
  const id = user.id;
  pass("UI password login");
  if (document.querySelector(".hh-setup")) {
    await submit("Your rentals. Under control.", ["QA Owner"]);
    (await wait("property type", () => button("Multi-unit"))).click();
    await submit("Add your first property", [
      "QA Duplex",
      "Sample street",
      "Louisville",
    ]);
    await submit("Add your first tenant", [
      "QA Tenant",
      "A",
      "",
      "",
      "2026-01-01",
      "2027-12-31",
      "900",
    ]);
  }
  await wait("cloud onboarding", async () => {
    const data = (await services.loadCloudPortfolio(id))?.data;
    return data?.properties.some(
      (p) =>
        p.name === "QA Duplex" &&
        Number(p.units) === 2 &&
        data.tenants.some(
          (t) => t.propertyId === p.id && Number(t.rent) === 900,
        ),
    );
  });
  pass("UI onboarding, duplex, tenant and lease read-back");
  await lifecycle({services, id, pass, wait, fill, check});
  root.unmount();
  phase = "service checks";
  const deleteOwnAccount = (...args) => {
    sessionStorage.setItem("deleting", "1");
    return services.deleteOwnAccount(...args);
  };
  await exercise(
    { ...services, saveRecord, deleteOwnAccount },
    assert,
    email,
    password,
    fixtureId,
    pass,
    true,
  );
}
run()
  .then(() => (report.textContent = log.join("\n") + "\nHosted PASS"))
  .catch(
    () =>
      (report.textContent = log.join("\n") + "\nHosted FAIL during " + phase),
  );
