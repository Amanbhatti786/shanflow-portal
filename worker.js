const APP_META = {
  brand: "ShanFlow",
  subtitle: "Official Distribution Portal",
  org: "Shanora Digital Technology",
  updatedAt: "2026-12-01",
  version: "v1.0.0",
  build: "Build #1",
  apkName: "ShanFlow-1.0.0+1.apk",
  apkSize: "18.4 MB",
  minOs: "Android 8.0+",
  arch: "ARM64 / Universal",
  sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  apkUrl: "https://github.com/amanullahmahtam7/shanflow-portal/releases/download/v1.0.0/ShanFlow-1.0.0+1.apk",
  adminSecret: "Allah@12345"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

function generateLicenseKey() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = (len) => {
    let out = "";
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < len; i++) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  };
  return `SF-${part(4)}-${part(4)}`;
}

async function getDownloadsCount(env) {
  if (!env.LICENSES_KV) return 0;
  const raw = await env.LICENSES_KV.get("meta:downloads");
  const num = Number(raw || "0");
  return Number.isFinite(num) ? num : 0;
}

async function incrementDownloadsCount(env) {
  const current = await getDownloadsCount(env);
  const next = current + 1;
  if (env.LICENSES_KV) {
    await env.LICENSES_KV.put("meta:downloads", String(next));
  }
  return next;
}

function renderPortalHtml(downloadsCount, kvBound, origin) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <title>${APP_META.brand} — ${APP_META.subtitle}</title>
  <style>
    :root {
      --bg: #070b14;
      --surface: #0f172a;
      --surface-2: #080d1a;
      --border: #1e293b;
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #6366f1;
      --accent-2: #4f46e5;
      --ok: #10b981;
      --warn: #f59e0b;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      min-width: 0;
    }

    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      max-width: 100%;
      overflow-x: hidden;
      background: var(--bg);
      color: var(--text);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-text-size-adjust: 100%;
    }

    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      width: 100%;
      background: rgba(7, 11, 20, 0.94);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border);
      padding: 10px 12px;
    }

    .topbar-inner {
      max-width: 640px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .brand-box {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      min-width: 0;
    }

    .logo-badge {
      width: 38px;
      height: 38px;
      flex-shrink: 0;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--accent), #8b5cf6);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 15px;
      color: #fff;
    }

    .brand-titles {
      min-width: 0;
      flex: 1;
    }

    .brand-title {
      font-weight: 700;
      font-size: 15px;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .brand-sub {
      font-size: 11px;
      color: var(--muted);
      line-height: 1.25;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .top-dl-btn {
      flex-shrink: 0;
      padding: 9px 12px;
      border-radius: 10px;
      background: var(--accent);
      color: #fff;
      text-decoration: none;
      font-weight: 700;
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 38px;
    }

    .container {
      width: 100%;
      max-width: 640px;
      margin: 0 auto;
      padding: 14px 12px 36px;
      display: grid;
      gap: 14px;
    }

    .nav-pills {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      width: 100%;
    }

    .nav-pill {
      padding: 9px 6px;
      border-radius: 10px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
      text-decoration: none;
      text-align: center;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .nav-pill.active {
      color: var(--text);
      border-color: var(--accent);
      background: rgba(99, 102, 241, 0.16);
    }

    .card {
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px 14px;
      overflow: hidden;
    }

    .pills-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 10px;
    }

    .tag-ok {
      font-size: 11px;
      font-weight: 700;
      padding: 4px 8px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.15);
      color: var(--ok);
    }

    .tag-neutral {
      font-size: 11px;
      font-weight: 700;
      padding: 4px 8px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.15);
      color: #cbd5e1;
    }

    h1 {
      margin: 0 0 6px;
      font-size: 22px;
      line-height: 1.25;
      overflow-wrap: anywhere;
    }

    .org-line {
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 10px;
      overflow-wrap: anywhere;
    }

    .lead {
      margin: 0 0 14px;
      font-size: 14px;
      line-height: 1.5;
      color: #cbd5e1;
      overflow-wrap: anywhere;
    }

    .specs-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .spec-box {
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
      min-width: 0;
    }

    .spec-label {
      font-size: 11px;
      font-weight: 700;
      color: var(--muted);
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .spec-val {
      font-size: 18px;
      font-weight: 800;
      margin-top: 4px;
      line-height: 1.25;
      overflow-wrap: anywhere;
    }

    .spec-sub {
      font-size: 12px;
      color: var(--muted);
      margin-top: 3px;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    .btn-stack {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
    }

    .btn-primary {
      width: 100%;
      min-height: 46px;
      padding: 12px 16px;
      border-radius: 12px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      color: #fff;
      text-decoration: none;
      font-weight: 700;
      font-size: 15px;
      border: 0;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    .btn-secondary {
      width: 100%;
      min-height: 44px;
      padding: 11px 14px;
      border-radius: 12px;
      background: var(--surface-2);
      color: var(--text);
      text-decoration: none;
      font-weight: 700;
      font-size: 14px;
      border: 1px solid var(--border);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    .btn-green {
      width: 100%;
      min-height: 44px;
      padding: 11px 14px;
      border-radius: 12px;
      background: var(--ok);
      color: #052e16;
      font-weight: 800;
      font-size: 14px;
      border: 0;
      cursor: pointer;
    }

    .btn-amber {
      width: 100%;
      min-height: 44px;
      padding: 11px 14px;
      border-radius: 12px;
      background: var(--warn);
      color: #1c1917;
      font-weight: 800;
      font-size: 14px;
      border: 0;
      cursor: pointer;
    }

    .hash-box {
      margin-top: 14px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
    }

    .hash-title {
      font-size: 11px;
      font-weight: 700;
      color: var(--muted);
      margin-bottom: 6px;
    }

    .hash-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      line-height: 1.45;
      color: #e2e8f0;
      word-break: break-all;
      overflow-wrap: anywhere;
      margin-bottom: 10px;
    }

    .two-col-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .section-title {
      margin: 0;
      font-size: 17px;
      line-height: 1.3;
    }

    .status-ready {
      font-size: 11px;
      font-weight: 800;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.16);
      color: var(--ok);
    }

    .kv-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 10px;
      margin-top: 8px;
      font-size: 13px;
    }

    .kv-row span:first-child {
      color: var(--muted);
    }

    .kv-row strong {
      text-align: right;
      overflow-wrap: anywhere;
    }

    .form-grid {
      display: grid;
      gap: 10px;
    }

    .field-label {
      display: block;
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 4px;
    }

    .input-control {
      width: 100%;
      min-height: 44px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      font-size: 16px;
    }

    .output-box {
      margin: 0;
      padding: 12px;
      border-radius: 10px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: #e2e8f0;
      font-size: 12px;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
    }

    .toast {
      position: fixed;
      left: 12px;
      right: 12px;
      bottom: 14px;
      max-width: 580px;
      margin: 0 auto;
      z-index: 60;
      background: #1e293b;
      color: #fff;
      border: 1px solid #475569;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 13px;
      font-weight: 600;
      text-align: center;
      display: none;
    }

    @media (max-width: 400px) {
      .specs-grid,
      .two-col-actions {
        grid-template-columns: 1fr;
      }
      .nav-pills {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand-box">
        <div class="logo-badge">SF</div>
        <div class="brand-titles">
          <div class="brand-title">${APP_META.brand}</div>
          <div class="brand-sub">${APP_META.subtitle}</div>
        </div>
      </div>
      <a class="top-dl-btn" href="/api/download">↓ APK</a>
    </div>
  </header>

  <main class="container">
    <nav class="nav-pills" aria-label="Sections">
      <a class="nav-pill active" href="#overview">Overview</a>
      <a class="nav-pill" href="#console">Console</a>
      <a class="nav-pill" href="#tester">Keys</a>
      <a class="nav-pill" href="/auto-clicker">Auto-Clicker</a>
    </nav>

    <section id="overview" class="card">
      <div class="pills-row">
        <span class="tag-ok">✓ OFFICIAL VERIFIED RELEASE</span>
        <span class="tag-neutral">ANDROID</span>
        <span class="tag-neutral">KV: ${kvBound ? "LIVE" : "OFFLINE"}</span>
      </div>

      <h1>${APP_META.brand} ${APP_META.version} Official APK</h1>
      <div class="org-line">${APP_META.org} • Updated ${APP_META.updatedAt}</div>
      <p class="lead">
        Smart mobile automation for fast-paced workflows with configurable speed limits, cooldown guards, and 1-device license protection.
      </p>

      <div class="specs-grid">
        <div class="spec-box">
          <div class="spec-label">RELEASE</div>
          <div class="spec-val">${APP_META.version}</div>
          <div class="spec-sub">${APP_META.build}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">PACKAGE SIZE</div>
          <div class="spec-val">${APP_META.apkSize}</div>
          <div class="spec-sub">${APP_META.apkName}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">MINIMUM OS</div>
          <div class="spec-val">${APP_META.minOs}</div>
          <div class="spec-sub">${APP_META.arch}</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">DOWNLOADS</div>
          <div class="spec-val" id="downloadsCounter">${downloadsCount}</div>
          <div class="spec-sub">Device-Key Protected</div>
        </div>
      </div>

      <div class="btn-stack">
        <a class="btn-primary" href="/api/download">↓ Download ${APP_META.brand} ${APP_META.version} APK</a>
        <a class="btn-secondary" href="/auto-clicker">Open Tap-to-Repeat Auto-Clicker →</a>
      </div>

      <div class="hash-box">
        <div class="hash-title">SHA-256 CHECKSUM</div>
        <div class="hash-code" id="shaText">${APP_META.sha256}</div>
        <div class="two-col-actions">
          <button class="btn-secondary" type="button" id="copyShaBtn">Copy SHA-256</button>
          <button class="btn-secondary" type="button" id="copyShareBtn">Copy Share Link</button>
        </div>
      </div>
    </section>

    <section id="console" class="card">
      <div class="section-head">
        <h2 class="section-title">ShanFlow Console</h2>
        <span class="status-ready">READY</span>
      </div>

      <div class="specs-grid" style="margin-bottom:8px;">
        <div class="spec-box">
          <div class="spec-label">ACTION PACE</div>
          <div class="spec-val" style="font-size:16px;">Configurable</div>
          <div class="spec-sub">Safe interval &amp; repeats</div>
        </div>
        <div class="spec-box">
          <div class="spec-label">SAFETY GUARD</div>
          <div class="spec-val" style="font-size:16px;">Active</div>
          <div class="spec-sub">Cooldown &amp; jitter</div>
        </div>
      </div>

      <div class="kv-row">
        <span>Target Apps</span>
        <strong>TikTok &amp; TikTok Lite</strong>
      </div>
      <div class="kv-row">
        <span>License Binding</span>
        <strong>1 Device Lock</strong>
      </div>
    </section>

    <section id="tester" class="card">
      <div class="section-head">
        <h2 class="section-title">License Key Generator &amp; Tester</h2>
        <span class="status-ready">ADMIN + API</span>
      </div>

      <div class="form-grid">
        <div>
          <label class="field-label" for="adminSecretInput">Admin Secret</label>
          <input class="input-control" id="adminSecretInput" type="password" value="${APP_META.adminSecret}" />
        </div>

        <div class="two-col-actions">
          <div>
            <label class="field-label" for="keyDaysInput">Validity (Days)</label>
            <input class="input-control" id="keyDaysInput" type="number" value="7" min="1" />
          </div>
          <div>
            <label class="field-label" for="keyPlanInput">Plan Label</label>
            <input class="input-control" id="keyPlanInput" type="text" value="7 Days Pass" />
          </div>
        </div>

        <button class="btn-primary" id="createKeyBtn" type="button">Generate Test License Key</button>

        <div>
          <label class="field-label" for="testKeyInput">License Key</label>
          <input class="input-control" id="testKeyInput" type="text" placeholder="SF-XXXX-YYYY" />
        </div>

        <div class="two-col-actions">
          <button class="btn-green" id="verifyDev1Btn" type="button">Verify DEV-001</button>
          <button class="btn-amber" id="verifyDev2Btn" type="button">Verify DEV-002</button>
        </div>

        <pre class="output-box" id="licenseOutputBox">Ready to create or verify license keys...</pre>
      </div>
    </section>
  </main>

  <div class="toast" id="toastBox"></div>

  <script>
    const toastBox = document.getElementById("toastBox");
    let toastTimer = null;

    function showToast(msg) {
      if (!toastBox) return;
      toastBox.textContent = msg;
      toastBox.style.display = "block";
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toastBox.style.display = "none";
      }, 2400);
    }

    async function copyValue(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label + " copied");
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast(label + " copied");
      }
    }

    document.getElementById("copyShaBtn")?.addEventListener("click", () => {
      copyValue(${JSON.stringify(APP_META.sha256)}, "SHA-256");
    });

    document.getElementById("copyShareBtn")?.addEventListener("click", () => {
      copyValue(${JSON.stringify(origin)}, "Portal link");
    });

    const outBox = document.getElementById("licenseOutputBox");
    const keyInput = document.getElementById("testKeyInput");

    document.getElementById("createKeyBtn")?.addEventListener("click", async () => {
      outBox.textContent = "Generating license key...";
      try {
        const secret = document.getElementById("adminSecretInput").value.trim();
        const days = Math.max(1, Number(document.getElementById("keyDaysInput").value) || 7);
        const plan = document.getElementById("keyPlanInput").value.trim() || "7 Days Pass";

        const res = await fetch("/api/admin/key", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + secret
          },
          body: JSON.stringify({ action: "create", days, plan })
        });
        const data = await res.json();
        outBox.textContent = JSON.stringify(data, null, 2);

        const createdKey =
          data.license_key ||
          data.key ||
          data.license?.license_key ||
          data.license?.key ||
          "";
        if (createdKey && keyInput) {
          keyInput.value = createdKey;
        }
      } catch (err) {
        outBox.textContent = "Error: " + err.message;
      }
    });

    async function runVerify(deviceId) {
      const licenseKey = (keyInput?.value || "").trim();
      if (!licenseKey) {
        outBox.textContent = "Pehle license key generate ya enter karein.";
        return;
      }
      outBox.textContent = "Checking " + deviceId + "...";
      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ license_key: licenseKey, device_id: deviceId })
        });
        const data = await res.json();
        outBox.textContent = JSON.stringify(data, null, 2);
      } catch (err) {
        outBox.textContent = "Error: " + err.message;
      }
    }

       document.getElementById("verifyDev1Btn")?.addEventListener("click", () => runVerify("DEV-001"));
    document.getElementById("verifyDev2Btn")?.addEventListener("click", () => runVerify("DEV-002"));
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const kvBound = Boolean(env.LICENSES_KV);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization"
        }
      });
    }

    if (path === "/api/stats") {
      const downloads = await getDownloadsCount(env);
      return jsonResponse({
        downloads,
        version: APP_META.version,
        build: APP_META.build,
        kvBound
      });
    }

    if (path === "/api/download") {
      const downloads = await incrementDownloadsCount(env);
      if (url.searchParams.get("json") === "1") {
        return jsonResponse({
          ok: true,
          downloads,
          apkUrl: APP_META.apkUrl,
          sha256: APP_META.sha256
        });
      }
      return Response.redirect(APP_META.apkUrl, 302);
    }

    if (path === "/api/admin/key" && request.method === "POST") {
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${APP_META.adminSecret}`) {
        return jsonResponse({ ok: false, error: "Unauthorized" }, 401);
      }
      if (!env.LICENSES_KV) {
        return jsonResponse({ ok: false, error: "LICENSES_KV not bound" }, 500);
      }

      const body = await request.json().catch(() => ({}));
      const action = body.action || "create";

      if (action === "create") {
        const days = Math.max(1, Number(body.days) || 7);
        const plan = String(body.plan || `${days} Days Pass`);
        const licenseKey = generateLicenseKey();
        const now = Date.now();
        const expiresAt = now + days * 24 * 60 * 60 * 1000;

        const record = {
          license_key: licenseKey,
          plan,
          status: "active",
          device_id: null,
          created_at: new Date(now).toISOString(),
          expires_at: new Date(expiresAt).toISOString()
        };

        await env.LICENSES_KV.put(`lic:${licenseKey}`, JSON.stringify(record));
        return jsonResponse({ ok: true, license_key: licenseKey, license: record });
      }

      if (action === "reset_device") {
        const key = String(body.license_key || "").trim().toUpperCase();
        const raw = await env.LICENSES_KV.get(`lic:${key}`);
        if (!raw) {
          return jsonResponse({ ok: false, error: "License not found" }, 404);
        }
        const record = JSON.parse(raw);
        record.device_id = null;
        await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
        return jsonResponse({ ok: true, license: record });
      }

      return jsonResponse({ ok: false, error: "Unsupported action" }, 400);
    }

    if (path === "/api/verify" && request.method === "POST") {
      if (!env.LICENSES_KV) {
        return jsonResponse({ valid: false, error: "LICENSES_KV not bound" }, 500);
      }

      const body = await request.json().catch(() => ({}));
      const key = String(body.license_key || "").trim().toUpperCase();
      const deviceId = String(body.device_id || "").trim();

      if (!key || !deviceId) {
        return jsonResponse({ valid: false, error: "license_key and device_id are required" }, 400);
      }

      const raw = await env.LICENSES_KV.get(`lic:${key}`);
      if (!raw) {
        return jsonResponse({ valid: false, error: "Invalid license key" }, 404);
      }

      const record = JSON.parse(raw);
      if (record.status !== "active") {
        return jsonResponse({ valid: false, error: "License is inactive" }, 403);
      }
      if (record.expires_at && Date.now() > Date.parse(record.expires_at)) {
        return jsonResponse({ valid: false, error: "License expired" }, 403);
      }

      if (!record.device_id) {
        record.device_id = deviceId;
        await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
        return jsonResponse({ valid: true, bound: true, license: record });
      }

      if (record.device_id !== deviceId) {
        return jsonResponse({
          valid: false,
          error: "Key is already bound to another device."
        }, 403);
      }

      return jsonResponse({ valid: true, bound: true, license: record });
    }

    if (path === "/" || path === "/index.html") {
      const downloads = await getDownloadsCount(env);
      return new Response(renderPortalHtml(downloads, kvBound, url.origin), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    }

    return new Response("Not Found", { status: 404 });
  }
};
