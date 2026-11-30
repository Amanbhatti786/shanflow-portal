const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const APP_META = {
  brand: "ShanFlow",
  badgeText: "SF",
  publisher: "Shanora Digital Technology",
  tagline: "Smart Automation for TikTok & TikTok Lite Growth",
  description:
    "Grow your audience, save time, and automate repetitive tasks safely. ShanFlow supports both official TikTok and TikTok Lite with configurable speed presets and device-locked license keys.",
  version: "v1.0.0",
  build: "Build #1",
  fileName: "ShanFlow-1.0.0+1.apk",
  fileSize: "18.4 MB",
  minOs: "Android 8.0+",
  arch: "ARM64 / Universal",
  apkUrl:
    "https://github.com/Amanbhatti786/shanflow-portal/releases/latest/download/ShanFlow-1.0.0.apk",
  whatsappNumber: "923000000000", // Apna WhatsApp number (bina + ke) lagayein
  adminSecret: "CHANGE_THIS_ADMIN_SECRET", // Apni secret admin password key rakhein
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // 1. Download Counter + Redirect (/download)
    if (url.pathname === "/download" || url.pathname === "/download/shanflow") {
      const current = parseInt(
        (await env.LICENSES_KV.get("downloads_count")) || "0",
        10
      );
      const nextCount = current + 1;
      await env.LICENSES_KV.put("downloads_count", String(nextCount));
      return Response.redirect(APP_META.apkUrl, 302);
    }

    // 2. Stats API (/api/stats)
    if (url.pathname === "/api/stats") {
      const downloads = parseInt(
        (await env.LICENSES_KV.get("downloads_count")) || "0",
        10
      );
      return jsonResponse({
        downloads,
        version: APP_META.version,
        build: APP_META.build,
      });
    }

    // 3. License Verification API for Android App (/api/verify)
    if (url.pathname === "/api/verify" && request.method === "POST") {
      try {
        const body = await request.json();
        const key = String(body.license_key || "").trim().toUpperCase();
        const deviceId = String(body.device_id || "").trim();

        if (!key || !deviceId) {
          return jsonResponse(
            { valid: false, message: "License key and device_id are required." },
            400
          );
        }

        const raw = await env.LICENSES_KV.get(`lic:${key}`);
        if (!raw) {
          return jsonResponse(
            { valid: false, message: "Invalid license key." },
            404
          );
        }

        const record = JSON.parse(raw);

        if (record.status !== "active") {
          return jsonResponse(
            { valid: false, message: `License is ${record.status}.` },
            403
          );
        }

        if (
          record.expires_at &&
          new Date(record.expires_at).getTime() < Date.now()
        ) {
          record.status = "expired";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse(
            { valid: false, message: "License key has expired." },
            403
          );
        }

        if (!record.device_id) {
          record.device_id = deviceId;
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
        } else if (record.device_id !== deviceId) {
          return jsonResponse(
            {
              valid: false,
              message: "Key is already bound to another device.",
            },
            403
          );
        }

        return jsonResponse({
          valid: true,
          plan: record.plan,
          expires_at: record.expires_at,
          device_id: record.device_id,
        });
      } catch (e) {
        return jsonResponse(
          { valid: false, message: "Invalid request payload." },
          400
        );
      }
    }

    // 4. Admin API: Create Key, Reset Device, or Revoke (/api/admin/key)
    if (url.pathname === "/api/admin/key" && request.method === "POST") {
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${APP_META.adminSecret}`) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      const body = await request.json();
      const action = body.action || "create";

      if (action === "create") {
        const days = parseInt(body.days || "30", 10);
        const plan = String(body.plan || `${days} Days Pro`);
        const customKey = body.license_key
          ? String(body.license_key).trim().toUpperCase()
          : "SF-" +
            Math.random().toString(36).substring(2, 6).toUpperCase() +
            "-" +
            Math.random().toString(36).substring(2, 6).toUpperCase();

        const expiresAt = new Date(
          Date.now() + days * 24 * 60 * 60 * 1000
        ).toISOString();
        const record = {
          license_key: customKey,
          plan,
          status: "active",
          device_id: null,
          expires_at: expiresAt,
          created_at: new Date().toISOString(),
        };

        await env.LICENSES_KV.put(`lic:${customKey}`, JSON.stringify(record));
        return jsonResponse({ ok: true, license: record });
      }

      if (action === "reset_device") {
        const key = String(body.license_key || "").trim().toUpperCase();
        const raw = await env.LICENSES_KV.get(`lic:${key}`);
        if (!raw)
          return jsonResponse({ ok: false, message: "Key not found" }, 404);
        const record = JSON.parse(raw);
        record.device_id = null;
        record.status = "active";
        await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
        return jsonResponse({ ok: true, message: "Device unbound", license: record });
      }

      if (action === "revoke") {
        const key = String(body.license_key || "").trim().toUpperCase();
        const raw = await env.LICENSES_KV.get(`lic:${key}`);
        if (!raw)
          return jsonResponse({ ok: false, message: "Key not found" }, 404);
        const record = JSON.parse(raw);
        record.status = "revoked";
        await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
        return jsonResponse({ ok: true, message: "Key revoked", license: record });
      }
    }

    // 5. Serve ShanFlow Portal HTML
    const downloads = parseInt(
      (await env.LICENSES_KV.get("downloads_count")) || "0",
      10
    );
    return new Response(renderPortalHtml(downloads), {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

function renderPortalHtml(downloads) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${APP_META.brand} — Official Distribution Portal</title>
<style>
  :root {
    --bg: #080d0a;
    --card: #101814;
    --border: rgba(16, 185, 129, 0.16);
    --text: #f3f7f5;
    --muted: #94a39b;
    --accent: #10b981;
    --accent-hover: #34d399;
    --accent-soft: rgba(16, 185, 129, 0.12);
  }
  body.light {
    --bg: #f4f7f5;
    --card: #ffffff;
    --border: rgba(15, 23, 42, 0.12);
    --text: #0f172a;
    --muted: #475569;
    --accent: #059669;
    --accent-hover: #047857;
    --accent-soft: rgba(5, 150, 105, 0.1);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { background: var(--bg); color: var(--text); min-height: 100vh; }
  .topbar { border-bottom: 1px solid var(--border); background: var(--card); padding: 12px 16px; position: sticky; top: 0; z-index: 10; }
  .wrap { max-width: 780px; margin: 0 auto; }
  .row-between { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .brand-box { display: flex; align-items: center; gap: 10px; }
  .logo-sm { width: 38px; height: 38px; border-radius: 10px; background: var(--accent); color: #05110b; font-weight: 800; display: grid; place-items: center; font-size: 16px; }
  .title-sm { font-weight: 700; font-size: 15px; }
  .sub-sm { font-size: 11px; color: var(--muted); }
  .actions { display: flex; align-items: center; gap: 8px; }
  .icon-btn { width: 36px; height: 36px; border-radius: 9px; border: 1px solid var(--border); background: transparent; color: var(--text); cursor: pointer; font-size: 15px; }
  .btn-primary { background: var(--accent); color: #05110b; border: none; border-radius: 9px; padding: 9px 14px; font-weight: 700; font-size: 13px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
  .btn-primary:hover { background: var(--accent-hover); }
  .tabs { display: flex; gap: 6px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border); overflow-x: auto; }
  .tab-btn { background: transparent; border: 1px solid transparent; color: var(--muted); padding: 7px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
  .tab-btn.active { background: var(--accent-soft); color: var(--accent); border-color: var(--border); }
  main { padding: 24px 16px 48px; }
  .hero { display: flex; gap: 16px; align-items: flex-start; }
  .logo-lg { width: 76px; height: 76px; border-radius: 18px; background: var(--accent); color: #05110b; font-weight: 900; font-size: 28px; display: grid; place-items: center; flex-shrink: 0; }
  .pill { display: inline-block; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); border: 1px solid var(--border); }
  .os-tag { display: inline-block; font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 6px; background: rgba(148, 163, 184, 0.14); color: var(--text); margin-top: 8px; }
  h1 { font-size: 26px; line-height: 1.2; margin-top: 8px; }
  .meta-line { font-size: 12px; color: var(--muted); margin-top: 6px; }
  .section-title { font-size: 18px; font-weight: 700; margin-top: 22px; }
  .desc { color: var(--muted); font-size: 14px; line-height: 1.6; margin-top: 8px; }
  .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); background: var(--card); border: 1px solid var(--border); border-radius: 16px; margin-top: 22px; overflow: hidden; }
  .stat-cell { padding: 18px 12px; text-align: center; border-bottom: 1px solid var(--border); border-right: 1px solid var(--border); }
  .stat-cell:nth-child(2n) { border-right: none; }
  .stat-cell:nth-last-child(-n+2) { border-bottom: none; }
  .stat-label { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  .stat-val { font-size: 18px; font-weight: 800; margin-top: 6px; }
  .stat-sub { font-size: 11px; color: var(--muted); margin-top: 4px; }
  .dl-cta { width: 100%; margin-top: 22px; padding: 15px 18px; border-radius: 12px; background: var(--accent); color: #05110b; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 12px; text-align: left; text-decoration: none; }
  .dl-cta:hover { background: var(--accent-hover); }
  .dl-cta strong { display: block; font-size: 15px; }
  .dl-cta span { font-size: 11px; opacity: 0.85; font-weight: 600; }
  .panel { display: none; }
  .panel.active { display: block; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 18px; margin-top: 14px; }
  .pricing-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-top: 14px; }
  .price { font-size: 24px; font-weight: 800; color: var(--accent); margin: 8px 0; }
</style>
</head>
<body>
  <header class="topbar">
    <div class="wrap">
      <div class="row-between">
        <div class="brand-box">
          <div class="logo-sm">${APP_META.badgeText}</div>
          <div>
            <div class="title-sm">${APP_META.brand}</div>
            <div class="sub-sm">Official Distribution Portal</div>
          </div>
        </div>
        <div class="actions">
          <button class="icon-btn" onclick="toggleTheme()" title="Toggle Theme">☀</button>
          <a class="btn-primary" href="/download" onclick="bumpCount()">⬇ Download APK</a>
        </div>
      </div>
      <div class="tabs">
        <button class="tab-btn active" data-tab="overview" onclick="openTab('overview')">Overview</button>
        <button class="tab-btn" data-tab="pricing" onclick="openTab('pricing')">Pricing</button>
        <button class="tab-btn" data-tab="releases" onclick="openTab('releases')">Releases</button>
        <button class="tab-btn" data-tab="support" onclick="openTab('support')">Support</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section id="tab-overview" class="panel active">
      <div class="hero">
        <div class="logo-lg">${APP_META.badgeText}</div>
        <div>
          <span class="pill">✔ Official Verified Release</span><br/>
          <span class="os-tag">ANDROID</span>
          <h1>${APP_META.brand} ${APP_META.version} Official APK</h1>
          <div class="meta-line">${APP_META.publisher} • Updated 2026-11-30</div>
        </div>
      </div>

      <h2 class="section-title">${APP_META.tagline}</h2>
      <p class="desc">${APP_META.description}</p>

      <div class="stats-grid">
        <div class="stat-cell">
          <div class="stat-label">Release</div>
          <div class="stat-val">${APP_META.version}</div>
          <div class="stat-sub">${APP_META.build}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Package Size</div>
          <div class="stat-val">${APP_META.fileSize}</div>
          <div class="stat-sub">${APP_META.fileName}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Minimum OS</div>
          <div class="stat-val">${APP_META.minOs}</div>
          <div class="stat-sub">${APP_META.arch}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Downloads</div>
          <div class="stat-val" id="dl-count">${downloads}</div>
          <div class="stat-sub">License Protected</div>
        </div>
      </div>

      <a class="dl-cta" href="/download" onclick="bumpCount()">
        <div style="font-size:22px;">⬇</div>
        <div>
          <strong>Download ${APP_META.brand} ${APP_META.version} Official APK</strong>
          <span>${APP_META.fileName} • ${APP_META.fileSize} • Direct Verified APK</span>
        </div>
      </a>
    </section>

    <section id="tab-pricing" class="panel">
      <h2 class="section-title">License Plans</h2>
      <p class="desc">Each license key activates on 1 Android device for TikTok & TikTok Lite automation.</p>
      <div class="pricing-grid">
        <div class="card">
          <h3>7 Days Access</h3>
          <div class="price">PKR 300</div>
          <p class="desc">1 Device Lock • Safe & Balanced Presets</p>
          <a class="btn-primary" style="margin-top:14px;" href="https://wa.me/${APP_META.whatsappNumber}?text=Hello%20ShanFlow%2C%20I%20want%207%20Days%20Key">Order Key</a>
        </div>
        <div class="card">
          <h3>30 Days Pro</h3>
          <div class="price">PKR 800</div>
          <p class="desc">1 Device Lock • Priority Support</p>
          <a class="btn-primary" style="margin-top:14px;" href="https://wa.me/${APP_META.whatsappNumber}?text=Hello%20ShanFlow%2C%20I%20want%2030%20Days%20Pro%20Key">Order Key</a>
        </div>
        <div class="card">
          <h3>Lifetime Key</h3>
          <div class="price">PKR 2,500</div>
          <p class="desc">1 Device Lock • All Future Updates</p>
          <a class="btn-primary" style="margin-top:14px;" href="https://wa.me/${APP_META.whatsappNumber}?text=Hello%20ShanFlow%2C%20I%20want%20Lifetime%20Key">Order Key</a>
        </div>
      </div>
    </section>

    <section id="tab-releases" class="panel">
      <h2 class="section-title">Release History</h2>
      <div class="card">
        <strong>${APP_META.version} (${APP_META.build})</strong>
        <p class="desc">TikTok & TikTok Lite automation support, floating control overlay, and hardware-bound license key verification.</p>
      </div>
    </section>

    <section id="tab-support" class="panel">
      <h2 class="section-title">Customer Support</h2>
      <div class="card">
        <p class="desc">Need a new license key, payment details, or a device reset? Reach out directly on WhatsApp.</p>
        <a class="btn-primary" style="margin-top:14px;" href="https://wa.me/${APP_META.whatsappNumber}">Chat on WhatsApp</a>
      </div>
    </section>
  </main>

  <script>
    function openTab(name) {
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('tab-' + name).classList.add('active');
      document.querySelector('[data-tab="' + name + '"]').classList.add('active');
    }
    function toggleTheme() {
      document.body.classList.toggle('light');
    }
    function bumpCount() {
      const el = document.getElementById('dl-count');
      if (el) el.textContent = String(parseInt(el.textContent || '0', 10) + 1);
    }
  </script>
</body>
</html>`;
}
