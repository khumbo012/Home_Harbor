import { saveEquipment, recordService } from "../src/app/domain/equipment.mjs";
import { recordDecision } from "../src/app/schedules.mjs";
import { portfolioSync } from "../src/app/portfolioSync.mjs";

import { assertFixtureIdentity, stagingUrl } from "./qa-fixture-identity.mjs";

export async function exercise(
  api,
  assert,
  email,
  password,
  fixtureId,
  pass,
  removeFixture,
) {
  const db = api.supabase;
  assert.equal(
    db.supabaseUrl.replace(/\/$/, ""),
    stagingUrl,
  );
  assert.ok(/^qa-[a-f0-9-]{36}@example\.invalid$/.test(email));
  function ok(result) {
    if (result.error)
      throw Error(
        "Hosted operation rejected " +
          (result.error.code ||
            result.error.context?.status ||
            result.error.status),
      );
    return result.data;
  }
  async function login() {
    const { user } = ok(await db.auth.signInWithPassword({ email, password }));
    assertFixtureIdentity(user, { email, id: fixtureId });
    return user.id;
  }

  async function run() {
    const owner = await login();
    pass("password sign-in");
    const prior = await api.loadCloudPortfolio(owner);
    let rev = prior?.updated_at ?? null;
    let data = prior?.data ?? {
      properties: [],
      tenants: [],
      tasks: [],
      maintenance: [],
      docs: [],
      activity: [],
    };
    const profile = { name: "Staging", email, portfolioName: "QA" };
    const snapshot = () => ({ profile, data, onboarded: true });
    async function persist(label) {
      rev = await api.saveCloudPortfolio(owner, snapshot(), rev);
      assert.ok(rev);
      const read = await api.loadCloudPortfolio(owner);
      assert.deepEqual(read.data, JSON.parse(JSON.stringify(data)));
      pass(label);
    }
    const initial = data.activity.length;
    const add = (kind, fields, patch) => {
      data = api.saveRecord(data, kind, fields, null, patch);
    };
    add("property", {
      name: "Sample home",
      address: "Test",
      city: "Louisville",
      units: "2",
    });
    const propertyId = data.properties.at(-1).id;
    await persist("onboarding and two-unit property");
    add("tenant", {
      name: "Sample resident",
      propertyId,
      unit: "A",
      rent: "900",
      leaseStart: "2026-01-01",
      leaseEnd: "2026-12-31",
      status: "active",
    });
    const tenant = data.tenants.at(-1);
    await persist("tenant and lease");
    const grant = { propertyId, tenantId: tenant.id };
    const link = await api.tenantIntake({ ...grant, action: "unit-copy" });
    const token = new URL(link.url).hash.slice(1);
    assert.ok(token);
    pass("unit grant");
    const form = new FormData();
    form.set(
      "details",
      JSON.stringify({
        title: "Tap",
        description: "Leaking",
        tenantName: "Sample resident",
        unit: "A",
        tenantPhone: "+15025550100",
        urgency: "medium",
      }),
    );
    form.set(
      "file",
      new File(["%PDF-1.4\n% fixture\n%%EOF"], "tap.pdf", {
        type: "application/pdf",
      }),
    );
    const retry = crypto.randomUUID();
    const receipt = await api.tenantIntake(form, token, retry);
    const again = await api.tenantIntake(form, token, retry);
    assert.ok(receipt.reference && receipt.reference === again.reference);
    assert.equal(
      (await api.loadTenantRequests(owner)).filter(
        (r) => r.id === receipt.reference,
      ).length,
      1,
    );
    const request = (await api.loadTenantRequests(owner)).find(
      (r) => r.id === receipt.reference,
    );
    assert.ok(request.filePath?.startsWith(owner + "/"));
    pass("intake, attachment, replay and owner inbox");
    for (const status of ["in-progress", "resolved"]) {
      await api.updateTenantRequestStatus(owner, receipt.reference, status);
      const report = ok(
        await db.functions.invoke("tenant-intake", {
          body: { action: "track" },
          headers: { "x-intake-token": receipt.tracking },
        }),
      );
      assert.equal(report.status, status);
      pass("manual repair and tenant tracking " + status);
    }
    const asset = {
      id: crypto.randomUUID(),
      propertyId,
      name: "Heat pump",
      status: "Active",
      category: "HVAC",
      created: "2026-01-01",
    };
    data = saveEquipment(data, asset);
    await persist("equipment");
    add("task", {
      title: "Filter",
      type: "maintenance",
      priority: "medium",
      propertyId,
      assetId: asset.id,
      repeat: "1m",
      dueDate: "2026-01-31",
    });
    await persist("recurring task");
    const task = data.tasks.at(-1);
    data = recordService(
      data,
      {
        id: crypto.randomUUID(),
        assetId: asset.id,
        date: "2026-01-31",
        taskId: task.id,
        work: "Changed filter",
        type: "Inspection",
      },
      true,
    );
    assert.equal(data.tasks.at(-1).dueDate, "2026-02-28");
    await persist("service, completion and successor");
    const docId = crypto.randomUUID();
    const file = new File(
      ["%PDF-1.4\n% staging fixture\n%%EOF"],
      "sample.pdf",
      { type: "application/pdf" },
    );
    const path = await api.uploadDocumentFile(owner, file, docId);
    add(
      "document",
      { propertyId, name: "Receipt", type: "receipt", date: "2026-01-31" },
      { id: docId, filePath: path },
    );
    await persist("document metadata");
    const bucket = db.storage.from("documents");
    const signed = ok(await bucket.createSignedUrl(path, 60));
    assert.ok((await fetch(signed.signedUrl)).ok);
    data = { ...data, docs: data.docs.filter((d) => d.id !== docId) };
    await persist("signed document read and record removal");
    assert.ok(ok(await bucket.remove([path])).length);
    const renewed = recordDecision(tenant, {
      id: crypto.randomUUID(),
      choice: "Renewal agreed",
      apply: false,
      start: "2027-01-01",
      end: "2027-12-31",
      rent: "950",
    });
    data = {
      ...data,
      tenants: data.tenants.map((t) => (t.id === tenant.id ? renewed : t)),
    };
    assert.ok(
      data.activity.some((e) => e.propertyId === propertyId) &&
        data.activity.length >= initial,
    );
    await persist("renewal decision and activity");
    assert.ok(
      (await api.tenantIntake({ ...grant, action: "unit-revoke" })).revoked,
    );
    const denied = await db.functions.invoke("tenant-intake", {
      body: form,
      headers: { "x-intake-token": token },
    });
    assert.equal(denied.error?.context?.status, 404);
    pass("revocation");
    const queue = portfolioSync(owner, api.saveCloudPortfolio, () => {});
    Object.defineProperty(navigator, "onLine", {
      value: false,
      configurable: true,
      writable: true,
    });
    queue.start(snapshot(), rev);
    data = { ...data, setupDismissed: true };
    queue.change(snapshot());
    assert.ok(queue.dirty());
    navigator.onLine = true;
    await queue.retry();
    assert.ok(!queue.dirty());
    queue.stop();
    assert.ok((await api.loadCloudPortfolio(owner)).data.setupDismissed);
    pass("offline queue replay");
    ok(await db.auth.signOut({ scope: "local" }));
    assert.equal(ok(await db.auth.getSession()).session, null);
    assert.ok((await login()) === owner);
    pass("sign-out and sign-in");
    if (removeFixture) {
      await api.deleteOwnAccount(owner, email, password);
      assert.equal(ok(await db.auth.getSession()).session, null);
      const deniedLogin = await db.auth.signInWithPassword({ email, password });
      assert.equal(deniedLogin.data.session, null);
      const error = deniedLogin.error;
      assert.ok(
        error?.status === 400 &&
          (error.code === "invalid_credentials" ||
            (!error.code && error.message === "Invalid login credentials")),
      );
      pass("disposable account removal");
    }
  }

  try {
    await run();
  } finally {
    db.auth.stopAutoRefresh();
  }
}
