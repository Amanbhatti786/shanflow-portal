const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const APP_META = {
  brand: "ShanFlow",
  badgeText: "SF",
  publisher: "Shanora Digital Technology",
  updatedAt: "2026-12-03",
  tagline: "Smart Automation for TikTok & TikTok Lite Growth",
  description:
    "Grow your audience, save time, and run safe, human-paced workflows automatically. ShanFlow supports TikTok and TikTok Lite with configurable speed limits, cooldown guards, and device-bound license keys.",
  version: "v1.0.0",
  build: "Build #1",
  fileName: "app-debug.apk",
  fileSize: "18.4 MB",
  minOs: "Android 8.0+",
  arch: "ARM64 / Universal",
  ramReq: "2 GB RAM minimum",
  storageReq: "50 MB free storage",
  permissionsReq: "Accessibility & Overlay",
  securitySpec: "Device-Bound + Offline Grace",
  sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  apkUrl:
    "https://github.com/Amanbhatti786/shanflow-portal/releases/download/1.0.0/app-debug.apk",
  whatsappNumber: "923033639664",
  supportHours: "10:00 AM – 11:00 PM PKT",
  adminSecret: "Allah@12345",
  plans: [
    {
      id: "trial",
      name: "Starter Plan",
      subtitle: "500 Free Actions • Built Into APK",
      priceLabel: "PKR 0",
      comparePrice: "",
      badge: "500 ACTIONS",
      popular: false,
      isTrial: true,
      features: [
        "500 free starter actions included",
        "Speed presets & cooldown guard preview",
        "Upgrade to weekly or monthly pass anytime",
      ],
    },
    {
      id: "7d",
      name: "Weekly Pass",
      subtitle: "7 Days • Unlimited Actions",
      priceLabel: "PKR 500",
      comparePrice: "",
      badge: "WEEKLY",
      popular: false,
      isTrial: false,
      features: [
        "1 Android Device Lock",
        "Unlimited actions for 7 days",
        "TikTok & TikTok Lite compatibility",
        "Standard WhatsApp activation support",
      ],
    },
    {
      id: "30d",
      name: "Monthly Pro",
      subtitle: "30 Days • Unlimited Actions",
      priceLabel: "PKR 500",
      comparePrice: "",
      badge: "MONTHLY",
      popular: true,
      isTrial: false,
      features: [
        "1 Android Device Lock",
        "Unlimited actions for 30 days",
        "TikTok & TikTok Lite support",
        "Priority WhatsApp & device reset help",
      ],
    },
  ],
  releases: [
    {
      version: "v1.0.0",
      build: "Build #1",
      date: "2026-12-03",
      size: "18.4 MB",
      status: "LATEST",
      url: "/download",
      notes: [
        "Initial official ShanFlow distribution release for Android 8.0+.",
        "Support for TikTok and TikTok Lite with speed & cooldown controls.",
        "Hardware-bound license key verification via ShanFlow API.",
      ],
    },
  ],
};

async function getDownloads(env) {
  if (!env || !env.LICENSES_KV) return 0;
  const val =
    (await env.LICENSES_KV.get("downloads_count")) ??
    (await env.LICENSES_KV.get("meta:downloads")) ??
    "0";
  const parsed = parseInt(val, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === "/admin") {
      return new Response(renderAdminHtml(), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    if (url.pathname === "/config.json") {
      const downloads = await getDownloads(env);
      return jsonResponse({
        brand: APP_META.brand,
        publisher: APP_META.publisher,
        version: APP_META.version,
        build: APP_META.build,
        fileName: APP_META.fileName,
        fileSize: APP_META.fileSize,
        minOs: APP_META.minOs,
        arch: APP_META.arch,
        sha256: APP_META.sha256,
        downloadUrl: "/download",
        downloads,
        plans: APP_META.plans,
        releases: APP_META.releases,
      });
    }

    if (url.pathname === "/download" || url.pathname === "/download/shanflow") {
      const current = await getDownloads(env);
      const nextCount = current + 1;
      if (env && env.LICENSES_KV) {
        await env.LICENSES_KV.put("downloads_count", String(nextCount));
      }
      return Response.redirect(APP_META.apkUrl, 302);
    }

    if (url.pathname === "/api/stats") {
      const downloads = await getDownloads(env);
      return jsonResponse({
        downloads,
        version: APP_META.version,
        build: APP_META.build,
      });
    }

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

    if (url.pathname === "/api/admin/key" && request.method === "POST") {
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${APP_META.adminSecret}`) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      try {
        const body = await request.json();
        const action = body.action || "create";

        if (action === "create") {
          const days = parseInt(body.days || "7", 10);
          const plan = String(body.plan || `${days} Days Pass`);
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
          if (!raw) {
            return jsonResponse({ ok: false, message: "Key not found" }, 404);
          }
          const record = JSON.parse(raw);
          record.device_id = null;
          record.status = "active";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({
            ok: true,
            message: "Device unbound",
            license: record,
          });
        }

        if (action === "revoke") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) {
            return jsonResponse({ ok: false, message: "Key not found" }, 404);
          }
          const record = JSON.parse(raw);
          record.status = "revoked";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({
            ok: true,
            message: "Key revoked",
            license: record,
          });
        }

        return jsonResponse({ ok: false, message: "Unsupported action" }, 400);
      } catch (e) {
        return jsonResponse(
          { ok: false, message: "Invalid JSON payload" },
          400
        );
      }
    }

    const downloads = await getDownloads(env);
    return new Response(renderPortalHtml(downloads), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  },
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderAdminHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<meta name="robots" content="noindex, nofollow" />
<title>ShanFlow — Private Admin Panel</title>
<style>
  *, *::before, *::after { box-sizing: border-box; min-width: 0; }
  html, body {
    margin: 0; padding: 0; width: 100%; max-width: 100%; overflow-x: hidden;
    background: #070b14; color: #f8fafc;
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .wrap { max-width: 560px; margin: 0 auto; padding: 18px 14px 40px; }
  .card {
    background: #0f172a; border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 18px; padding: 18px 16px;
  }
  h1 { font-size: 20px; font-weight: 800; margin: 0 0 6px; }
  p { font-size: 13px; color: #94a3b8; margin: 0 0 14px; line-height: 1.5; }
  .grid { display: grid; gap: 12px; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  label { display: block; font-size: 12px; color: #94a3b8; margin-bottom: 5px; font-weight: 600; }
  input, select {
    width: 100%; min-height: 44px; padding: 10px 12px; border-radius: 11px;
    border: 1px solid rgba(148, 163, 184, 0.25); background: #080d1a;
    color: #f8fafc; font-size: 16px; outline: none;
  }
  button {
    width: 100%; min-height: 46px; padding: 11px 14px; border: 0; border-radius: 11px;
    font-weight: 700; font-size: 14px; cursor: pointer;
  }
  .btn-primary { background: #6366f1; color: #fff; }
  .btn-copy { background: #10b981; color: #052e16; }
  .btn-reset { background: #f59e0b; color: #1c1917; }
  .btn-revoke { background: #ef4444; color: #fff; }
  pre {
    margin: 0; padding: 12px; border-radius: 11px; background: #080d1a;
    border: 1px solid rgba(148, 163, 184, 0.16); color: #e2e8f0;
    font-size: 12px; line-height: 1.45; white-space: pre-wrap;
    word-break: break-word; overflow-wrap: anywhere;
  }
  @media (max-width: 400px) { .two { grid-template-columns: 1fr; } }
</style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>ShanFlow Private Key Panel</h1>
      <p>Order aane par yahan se nayi key banayein, copy karein, ya device reset / revoke karein.</p>
      <div class="grid">
        <div>
          <label for="secret">Admin Secret</label>
          <input id="secret" type="password" placeholder="Enter admin secret" autocomplete="off" />
        </div>
        <div class="two">
          <div>
            <label for="days">Validity (Days)</label>
            <input id="days" type="number" value="7" min="1" />
          </div>
          <div>
            <label for="plan">Plan Name</label>
            <select id="plan">
              <option value="Weekly Pass">Weekly Pass — 7 Days (PKR 500)</option>
              <option value="Monthly Pro">Monthly Pro — 30 Days (PKR 500)</option>
            </select>
          </div>
        </div>
        <button class="btn-primary" id="createBtn" type="button">Generate New Key</button>
        <div>
          <label for="keyField">License Key</label>
          <input id="keyField" type="text" placeholder="SF-XXXX-YYYY" />
        </div>
        <div class="two">
          <button class="btn-copy" id="copyBtn" type="button">Copy Key</button>
          <button class="btn-reset" id="resetBtn" type="button">Reset Device</button>
        </div>
        <button class="btn-revoke" id="revokeBtn" type="button">Revoke Key</button>
        <pre id="out">Ready...</pre>
      </div>
    </div>
  </div>
  <script>
    const secretEl = document.getElementById("secret");
    const daysEl = document.getElementById("days");
    const planEl = document.getElementById("plan");
    const keyEl = document.getElementById("keyField");
    const outEl = document.getElementById("out");

    planEl.addEventListener("change", () => {
      if (planEl.value.includes("Weekly")) daysEl.value = "7";
      else if (planEl.value.includes("Monthly")) daysEl.value = "30";
    });

    async function callAdmin(payload) {
      const secret = secretEl.value.trim();
      if (!secret) {
        outEl.textContent = "Pehle Admin Secret darj karein.";
        return null;
      }
      outEl.textContent = "Processing...";
      try {
        const res = await fetch("/api/admin/key", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + secret
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        outEl.textContent = JSON.stringify(data, null, 2);
        return data;
      } catch (err) {
        outEl.textContent = "Error: " + err.message;
        return null;
      }
    }

    document.getElementById("createBtn").addEventListener("click", async () => {
      const data = await callAdmin({
        action: "create",
        days: Math.max(1, parseInt(daysEl.value || "7", 10)),
        plan: planEl.value
      });
      const k = data?.license?.license_key || data?.license_key || "";
      if (k) keyEl.value = k;
    });

    document.getElementById("copyBtn").addEventListener("click", async () => {
      const val = keyEl.value.trim();
      if (!val) return;
      try { await navigator.clipboard.writeText(val); } catch (_) {}
      outEl.textContent = "Copied: " + val;
    });

    document.getElementById("resetBtn").addEventListener("click", () => {
      const key = keyEl.value.trim();
      if (!key) return (outEl.textContent = "Key darj karein.");
      callAdmin({ action: "reset_device", license_key: key });
    });

    document.getElementById("revokeBtn").addEventListener("click", () => {
      const key = keyEl.value.trim();
      if (!key) return (outEl.textContent = "Key darj karein.");
      callAdmin({ action: "revoke", license_key: key });
    });
  </script>
</body>
</html>`;
}

function renderPortalHtml(downloads) {
  const planCardsHtml = APP_META.plans
    .map((p) => {
      const featuresList = p.features
        .map((f) => `<li><span class="check">✓</span><span>${escapeHtml(f)}</span></li>`)
        .join("");

      const ctaHtml = p.isTrial
        ? `<a class="btn-outline full-w action-btn" data-select-group="cta" href="/download" onclick="selectAction(this); bumpCount()">⬇ Download &amp; Start (500 Free)</a>`
        : `<a class="btn-primary full-w action-btn order-wa-btn" data-select-group="cta" data-plan="${escapeHtml(
            p.name
          )}" data-price="${escapeHtml(p.priceLabel)}" href="${buildWaUrl(
            `Hello ${APP_META.brand}, I want to order ${p.name} (${p.priceLabel}).`
          )}" target="_blank" rel="noopener" onclick="selectAction(this)">Order ${escapeHtml(
            p.name
          )} (${escapeHtml(p.priceLabel)}) on WhatsApp →</a>`;

      return `
        <article class="price-card selectable-card ${p.popular ? "featured" : ""}" data-select-group="plan" onclick="selectCard(this)">
          <div>
            <div class="card-top-row">
              <span class="mini-badge ${p.popular ? "badge-pop" : ""}">${escapeHtml(p.badge)}</span>
              <span class="sel-indicator">Selected</span>
            </div>
            <h3>${escapeHtml(p.name)}</h3>
            <div class="plan-sub">${escapeHtml(p.subtitle)}</div>
            <div class="price-row">
              <span class="price-main">${escapeHtml(p.priceLabel)}</span>
              ${
                p.comparePrice
                  ? `<span class="price-old">${escapeHtml(p.comparePrice)}</span>`
                  : ""
              }
            </div>
            <ul class="feat-list">${featuresList}</ul>
          </div>
          <div class="card-footer-cta">${ctaHtml}</div>
        </article>
      `;
    })
    .join("");

  const latestRelease = APP_META.releases[0];
  const latestNotesHtml = latestRelease.notes
    .map((n) => `<li>${escapeHtml(n)}</li>`)
    .join("");

  const buildsRowsHtml = APP_META.releases
    .map(
      (r) => `
      <tr>
        <td>
          <strong>${escapeHtml(r.version)}</strong>
          ${
            r.status === "LATEST"
              ? `<span class="tag-latest">LATEST</span>`
              : ""
          }
          <div class="muted-xs">${escapeHtml(r.build)} • ${escapeHtml(r.date)}</div>
        </td>
        <td>${escapeHtml(r.size)}</td>
        <td><a class="table-dl action-btn" data-select-group="table" href="${escapeHtml(
          r.url
        )}" onclick="selectAction(this); bumpCount()">Download</a></td>
      </tr>
    `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<title>${escapeHtml(APP_META.brand)} — Official Distribution Portal</title>
<style>
  :root {
    --bg: #060a13;
    --bg-elev: #0c1324;
    --card: #10192e;
    --card-2: #15213c;
    --border: rgba(148, 163, 184, 0.16);
    --border-strong: rgba(129, 140, 248, 0.55);
    --text: #f8fafc;
    --muted: #94a3b8;
    --muted-2: #64748b;
    --primary: #6366f1;
    --primary-2: #4f46e5;
    --primary-soft: rgba(99, 102, 241, 0.18);
    --emerald: #10b981;
    --emerald-soft: rgba(16, 185, 129, 0.16);
    --highlight-bg: rgba(99, 102, 241, 0.22);
    --highlight-ring: 0 0 0 2px rgba(129, 140, 248, 0.8), 0 14px 28px -10px rgba(99, 102, 241, 0.45);
    --shadow: 0 14px 32px -16px rgba(2, 6, 23, 0.78);
  }

  body.light {
    --bg: #f1f5f9;
    --bg-elev: #ffffff;
    --card: #ffffff;
    --card-2: #f8fafc;
    --border: rgba(15, 23, 42, 0.11);
    --border-strong: rgba(79, 70, 229, 0.45);
    --text: #0f172a;
    --muted: #475569;
    --muted-2: #64748b;
    --primary: #4f46e5;
    --primary-2: #4338ca;
    --primary-soft: rgba(79, 70, 229, 0.11);
    --emerald: #059669;
    --emerald-soft: rgba(5, 150, 105, 0.12);
    --highlight-bg: rgba(79, 70, 229, 0.12);
    --highlight-ring: 0 0 0 2px rgba(79, 70, 229, 0.65), 0 12px 24px -10px rgba(79, 70, 229, 0.28);
    --shadow: 0 12px 26px -14px rgba(15, 23, 42, 0.14);
  }

  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    min-width: 0;
    -webkit-tap-highlight-color: transparent;
  }

  html, body {
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
    background: var(--bg);
    color: var(--text);
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    min-height: 100vh;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
    -webkit-text-size-adjust: 100%;
  }

  .wrap {
    width: 100%;
    max-width: 980px;
    margin: 0 auto;
    padding: 0 14px;
  }

  .topbar {
    position: sticky;
    top: 0;
    z-index: 40;
    width: 100%;
    backdrop-filter: blur(14px);
    background: var(--bg-elev);
    border-bottom: 1px solid var(--border);
    box-shadow: 0 6px 20px -12px rgba(0, 0, 0, 0.35);
  }

  .nav-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 0;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    color: inherit;
    flex: 1;
    min-width: 0;
  }

  .brand-mark {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border-radius: 12px;
    background: linear-gradient(135deg, var(--primary), var(--emerald));
    color: #ffffff;
    font-weight: 900;
    font-size: 16px;
    display: grid;
    place-items: center;
    box-shadow: 0 8px 20px -6px rgba(99, 102, 241, 0.55);
  }

  .brand-title {
    font-weight: 850;
    font-size: 16px;
    letter-spacing: -0.015em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .brand-sub {
    font-size: 11px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .nav-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .icon-btn {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    border-radius: 11px;
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--text);
    cursor: pointer;
    font-size: 15px;
    display: grid;
    place-items: center;
    transition: transform 0.14s ease, box-shadow 0.16s ease, border-color 0.16s ease, background 0.16s ease;
  }

  .icon-btn:active, .icon-btn.is-clicked {
    transform: scale(0.95);
    border-color: var(--primary);
    background: var(--primary-soft);
    box-shadow: var(--highlight-ring);
  }

  .btn-primary, .btn-outline, .chip-btn, .tab-btn, .table-dl {
    transition: transform 0.14s ease, box-shadow 0.16s ease, border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
  }

  .btn-primary {
    background: linear-gradient(135deg, var(--primary), var(--primary-2));
    color: #ffffff;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 12px;
    padding: 11px 14px;
    font-weight: 750;
    font-size: 13px;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    text-align: center;
    box-shadow: 0 8px 20px -10px var(--primary);
  }

  .btn-outline {
    background: var(--card-2);
    color: var(--text);
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    padding: 11px 14px;
    font-weight: 750;
    font-size: 13px;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    text-align: center;
  }

  .full-w { width: 100%; }

  .action-btn.is-clicked,
  .btn-primary.is-clicked,
  .btn-outline.is-clicked,
  .chip-btn.is-clicked,
  .table-dl.is-clicked {
    transform: scale(0.97);
    box-shadow: var(--highlight-ring);
    border-color: #a5b4fc;
  }

  body.light .action-btn.is-clicked,
  body.light .btn-primary.is-clicked,
  body.light .btn-outline.is-clicked,
  body.light .chip-btn.is-clicked,
  body.light .table-dl.is-clicked {
    border-color: var(--primary);
    background: var(--highlight-bg);
  }

  .tabs-bar {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    padding: 6px 0 10px;
  }

  .tab-btn {
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--muted);
    padding: 9px 8px;
    border-radius: 11px;
    font-size: 12px;
    font-weight: 750;
    cursor: pointer;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tab-btn.active {
    background: var(--primary);
    color: #ffffff;
    border-color: var(--primary-2);
    box-shadow: 0 6px 16px -6px var(--primary);
  }

  main {
    padding: 18px 0 60px;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .panel { display: none; width: 100%; }
  .panel.active { display: flex; flex-direction: column; gap: 16px; }

  .block-card {
    width: 100%;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 18px 15px;
    box-shadow: var(--shadow);
  }

  .selectable-card {
    cursor: pointer;
    position: relative;
    transition: transform 0.15s ease, box-shadow 0.18s ease, border-color 0.18s ease, background 0.18s ease;
  }

  .selectable-card.is-selected {
    border-color: var(--primary);
    background: var(--card-2);
    box-shadow: var(--highlight-ring);
    transform: translateY(-2px);
  }

  .sel-indicator {
    display: none;
    font-size: 10px;
    font-weight: 850;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--primary);
    color: #ffffff;
  }

  .selectable-card.is-selected .sel-indicator {
    display: inline-block;
  }

  .card-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .pill-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .pill-verified {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.04em;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--emerald-soft);
    color: var(--emerald);
    border: 1px solid rgba(16, 185, 129, 0.28);
  }
  .pill-os {
    font-size: 11px;
    font-weight: 800;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--primary-soft);
    color: var(--primary);
    border: 1px solid var(--border-strong);
  }

  h1 {
    font-size: clamp(22px, 5vw, 32px);
    line-height: 1.18;
    letter-spacing: -0.02em;
    margin-top: 12px;
    font-weight: 850;
    overflow-wrap: anywhere;
  }
  .meta-line { font-size: 12px; color: var(--muted); margin-top: 6px; overflow-wrap: anywhere; }
  .hero-tagline { font-size: 14px; font-weight: 750; margin-top: 14px; color: var(--text); overflow-wrap: anywhere; }
  .hero-desc { font-size: 13px; color: var(--muted); margin-top: 6px; overflow-wrap: anywhere; }

  .metrics-4 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-top: 16px;
  }
  .metric-box {
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 12px 14px;
  }
  .metric-lbl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted-2); font-weight: 800; }
  .metric-val { font-size: 17px; font-weight: 850; margin-top: 3px; overflow-wrap: anywhere; }
  .metric-sub { font-size: 11px; color: var(--muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .cta-stack { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  .cta-main { width: 100%; padding: 13px 16px; font-size: 14px; }

  .hash-bar {
    margin-top: 14px;
    padding: 11px 12px;
    border-radius: 13px;
    background: var(--bg-elev);
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .hash-text {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: var(--muted);
    word-break: break-all;
    overflow-wrap: anywhere;
  }
  .mini-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .chip-btn {
    padding: 9px 10px;
    border-radius: 10px;
    border: 1px solid var(--border-strong);
    background: var(--card);
    color: var(--text);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    text-align: center;
  }

  .console-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--border);
  }
  .console-brand { font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 8px; }
  .live-pill {
    font-size: 10px;
    font-weight: 850;
    padding: 4px 9px;
    border-radius: 999px;
    background: var(--emerald-soft);
    color: var(--emerald);
  }
  .console-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-top: 12px;
  }
  .c-stat {
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 13px;
    padding: 12px;
  }
  .c-stat-k { font-size: 10px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 700; }
  .c-stat-v { font-size: 16px; font-weight: 850; margin-top: 4px; color: var(--primary); overflow-wrap: anywhere; }
  .c-stat-s { font-size: 11px; color: var(--muted); margin-top: 2px; }
  .c-row {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--bg-elev);
    border: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }
  .c-row strong { text-align: right; overflow-wrap: anywhere; }
  .c-status-bar {
    margin-top: 12px;
    padding: 11px 12px;
    border-radius: 12px;
    background: var(--primary-soft);
    border: 1px solid var(--border-strong);
    text-align: center;
    font-size: 12px;
    font-weight: 800;
  }

  .sec-kicker {
    font-size: 11px;
    font-weight: 850;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--primary);
  }
  .sec-title { font-size: 20px; font-weight: 850; letter-spacing: -0.015em; margin-top: 3px; overflow-wrap: anywhere; }
  .sec-sub { font-size: 13px; color: var(--muted); margin-top: 4px; overflow-wrap: anywhere; }

  .stack-col { display: flex; flex-direction: column; gap: 12px; }
  .card h3, .card h4 { font-size: 15px; font-weight: 800; margin-top: 10px; overflow-wrap: anywhere; }
  .card p { font-size: 13px; color: var(--muted); margin-top: 5px; overflow-wrap: anywhere; }

  .step-num {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 9px;
    background: var(--primary-soft);
    color: var(--primary);
    font-size: 12px;
    font-weight: 850;
    border: 1px solid var(--border-strong);
  }

  .nav-jump-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    text-align: left;
  }
  .jump-arrow { font-size: 18px; color: var(--primary); font-weight: 850; flex-shrink: 0; }

  .device-label { font-size: 13px; font-weight: 800; display: block; }
  .device-hint { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .device-input-wrap {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .device-input {
    width: 100%;
    min-height: 44px;
    padding: 10px 13px;
    border-radius: 11px;
    border: 1px solid var(--border-strong);
    background: var(--bg-elev);
    color: var(--text);
    font-size: 16px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    outline: none;
  }
  .attach-tag {
    font-size: 11px;
    font-weight: 800;
    padding: 6px 10px;
    border-radius: 9px;
    background: var(--emerald-soft);
    color: var(--emerald);
    align-self: flex-start;
    overflow-wrap: anywhere;
  }

  .pricing-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .price-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 18px 15px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .price-card.featured {
    border-color: var(--border-strong);
  }
  .mini-badge {
    font-size: 10px;
    font-weight: 850;
    letter-spacing: 0.06em;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--bg-elev);
    color: var(--muted);
    border: 1px solid var(--border);
  }
  .badge-pop {
    background: var(--primary-soft);
    color: var(--primary);
    border-color: var(--border-strong);
  }
  .price-card h3 { font-size: 18px; font-weight: 850; margin-top: 10px; }
  .plan-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .price-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
  .price-main { font-size: 25px; font-weight: 900; color: var(--emerald); }
  .price-old { font-size: 13px; color: var(--muted-2); text-decoration: line-through; }

  .feat-list { list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--muted); }
  .feat-list li { display: flex; align-items: flex-start; gap: 8px; overflow-wrap: anywhere; }
  .check { color: var(--emerald); font-weight: 850; flex-shrink: 0; }
  .card-footer-cta { margin-top: 16px; }

  .specs-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .spec-item {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 12px;
    box-shadow: var(--shadow);
  }
  .spec-k { font-size: 10px; font-weight: 800; text-transform: uppercase; color: var(--muted-2); letter-spacing: 0.06em; }
  .spec-v { font-size: 13px; font-weight: 800; margin-top: 4px; overflow-wrap: anywhere; }

  .notes-list { padding-left: 18px; font-size: 13px; color: var(--muted); display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { text-align: left; padding: 10px 6px; border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
  th { font-size: 11px; text-transform: uppercase; color: var(--muted-2); letter-spacing: 0.06em; }
  .tag-latest {
    margin-left: 6px;
    font-size: 10px;
    font-weight: 850;
    padding: 2px 7px;
    border-radius: 999px;
    background: var(--emerald-soft);
    color: var(--emerald);
  }
  .muted-xs { font-size: 11px; color: var(--muted); overflow-wrap: anywhere; }
  .table-dl {
    display: inline-block;
    padding: 6px 10px;
    border-radius: 9px;
    background: var(--primary-soft);
    color: var(--primary);
    font-weight: 750;
    text-decoration: none;
    border: 1px solid var(--border-strong);
  }

  .admin-badge { display: flex; align-items: center; gap: 12px; }
  .avatar {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 12px;
    background: var(--primary-soft);
    color: var(--primary);
    border: 1px solid var(--border-strong);
    font-weight: 900;
    display: grid;
    place-items: center;
  }
  .faq-item {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 15px;
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .faq-item.is-selected {
    border-color: var(--primary);
    box-shadow: var(--highlight-ring);
  }
  .faq-q {
    width: 100%;
    background: transparent;
    border: none;
    color: var(--text);
    padding: 14px;
    font-size: 14px;
    font-weight: 750;
    text-align: left;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    cursor: pointer;
  }
  .faq-a {
    display: none;
    padding: 0 14px 14px;
    font-size: 13px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .faq-item.open .faq-a { display: block; }
  .faq-item.open .faq-plus { transform: rotate(45deg); }
  .faq-plus { font-size: 18px; color: var(--primary); transition: transform 0.2s; flex-shrink: 0; }

  footer {
    border-top: 1px solid var(--border);
    background: var(--bg-elev);
    padding: 18px 0 32px;
    font-size: 12px;
    color: var(--muted);
  }
  .foot-inner {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .foot-links { display: flex; flex-wrap: wrap; gap: 8px; }
  .foot-links a, .foot-links button {
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--text);
    padding: 7px 11px;
    border-radius: 9px;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    text-decoration: none;
  }
  .toast {
    position: fixed;
    bottom: 16px;
    left: 14px;
    right: 14px;
    background: var(--card-2);
    color: var(--text);
    border: 1px solid var(--primary);
    padding: 11px 14px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 800;
    text-align: center;
    box-shadow: var(--highlight-ring);
    opacity: 0;
    transform: translateY(10px);
    transition: all 0.22s;
    pointer-events: none;
    z-index: 50;
  }
  .toast.show { opacity: 1; transform: translateY(0); }
</style>
</head>
<body>
  <header class="topbar">
    <div class="wrap">
      <div class="nav-inner">
        <a class="brand" href="#overview" onclick="openTab('overview'); return false;">
          <div class="brand-mark">${escapeHtml(APP_META.badgeText)}</div>
          <div>
            <div class="brand-title">${escapeHtml(APP_META.brand)}</div>
            <div class="brand-sub">Official Distribution Portal</div>
          </div>
        </a>
        <div class="nav-right">
          <button class="icon-btn" id="theme-btn" onclick="flashHighlight(this); toggleTheme()" title="Toggle Theme">☀</button>
          <a class="btn-primary action-btn" data-select-group="header-dl" href="/download" onclick="selectAction(this); bumpCount()">⬇ APK</a>
        </div>
      </div>
      <nav class="tabs-bar" aria-label="Primary Sections">
        <button class="tab-btn active" data-tab="overview" onclick="openTab('overview')">Overview</button>
        <button class="tab-btn" data-tab="pricing" onclick="openTab('pricing')">Pricing</button>
        <button class="tab-btn" data-tab="releases" onclick="openTab('releases')">Specs</button>
        <button class="tab-btn" data-tab="support" onclick="openTab('support')">Support</button>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <section id="tab-overview" class="panel active">
      <div class="block-card">
        <div class="pill-row">
          <span class="pill-verified">✔ OFFICIAL VERIFIED RELEASE</span>
          <span class="pill-os">ANDROID</span>
        </div>
        <h1>${escapeHtml(APP_META.brand)} ${escapeHtml(APP_META.version)} Official APK</h1>
        <div class="meta-line">${escapeHtml(APP_META.publisher)} • Updated ${escapeHtml(APP_META.updatedAt)}</div>

        <p class="hero-tagline">${escapeHtml(APP_META.tagline)}</p>
        <p class="hero-desc">${escapeHtml(APP_META.description)}</p>

        <div class="metrics-4">
          <div class="metric-box selectable-card" data-select-group="metric" onclick="selectCard(this)">
            <div class="metric-lbl">Release</div>
            <div class="metric-val">${escapeHtml(APP_META.version)}</div>
            <div class="metric-sub">${escapeHtml(APP_META.build)}</div>
          </div>
          <div class="metric-box selectable-card" data-select-group="metric" onclick="selectCard(this)">
            <div class="metric-lbl">Package Size</div>
            <div class="metric-val">${escapeHtml(APP_META.fileSize)}</div>
            <div class="metric-sub">${escapeHtml(APP_META.fileName)}</div>
          </div>
          <div class="metric-box selectable-card" data-select-group="metric" onclick="selectCard(this)">
            <div class="metric-lbl">Minimum OS</div>
            <div class="metric-val">${escapeHtml(APP_META.minOs)}</div>
            <div class="metric-sub">${escapeHtml(APP_META.arch)}</div>
          </div>
          <div class="metric-box selectable-card" data-select-group="metric" onclick="selectCard(this)">
            <div class="metric-lbl">Downloads</div>
            <div class="metric-val" id="dl-count">${downloads}</div>
            <div class="metric-sub">Device-Key Protected</div>
          </div>
        </div>

        <div class="cta-stack">
          <a class="btn-primary cta-main action-btn" data-select-group="hero-cta" href="/download" onclick="selectAction(this); bumpCount()">
            ⬇ Download ${escapeHtml(APP_META.brand)} ${escapeHtml(APP_META.version)} APK
          </a>
          <button class="btn-outline action-btn" data-select-group="hero-cta" onclick="selectAction(this); openTab('pricing')">
            View Pricing Plans →
          </button>
        </div>

        <div class="hash-bar">
          <div class="hash-text" id="sha-display">SHA-256: ${escapeHtml(APP_META.sha256)}</div>
          <div class="mini-actions">
            <button class="chip-btn" data-select-group="hash-btn" onclick="selectAction(this); copySha()">Copy SHA-256</button>
            <button class="chip-btn" data-select-group="hash-btn" onclick="selectAction(this); copyShare()">Copy Share Link</button>
          </div>
        </div>
      </div>

      <div class="block-card">
        <div class="console-head">
          <div class="console-brand">
            <span class="step-num">${escapeHtml(APP_META.badgeText)}</span>
            <span>${escapeHtml(APP_META.brand)} Console</span>
          </div>
          <span class="live-pill">READY</span>
        </div>
        <div class="console-grid">
          <div class="c-stat selectable-card" data-select-group="console-box" onclick="selectCard(this)">
            <div class="c-stat-k">Action Pace</div>
            <div class="c-stat-v">Configurable</div>
            <div class="c-stat-s">Safe interval presets</div>
          </div>
          <div class="c-stat selectable-card" data-select-group="console-box" onclick="selectCard(this)">
            <div class="c-stat-k">Safety Guard</div>
            <div class="c-stat-v">Active</div>
            <div class="c-stat-s">Cooldown &amp; jitter</div>
          </div>
        </div>
        <div class="c-row selectable-card" data-select-group="console-row" onclick="selectCard(this)">
          <span>Target Apps</span>
          <strong>TikTok &amp; TikTok Lite</strong>
        </div>
        <div class="c-row selectable-card" data-select-group="console-row" onclick="selectCard(this)">
          <span>Starter &amp; Passes</span>
          <strong>500 Free / PKR 500</strong>
        </div>
        <div class="c-status-bar selectable-card" data-select-group="console-bar" onclick="selectCard(this)">
          Workflow Engine • Ready for Android 8.0+
        </div>
      </div>

      <div class="block-card">
        <div class="sec-kicker">01 / Workflow Preview</div>
        <h2 class="sec-title">Engineered for Speed, Control &amp; Account Safety</h2>
        <p class="sec-sub">Clean automation controls, weekly &amp; monthly passes, and device-locked activation.</p>
      </div>

      <div class="stack-col">
        <div class="block-card card selectable-card" data-select-group="feature-card" onclick="selectCard(this)">
          <span class="step-num">01</span>
          <h3>Smart Automation Console</h3>
          <p>Start or pause workflows quickly with configurable intervals, cooldown protection, and clear run status.</p>
        </div>
        <div class="block-card card selectable-card" data-select-group="feature-card" onclick="selectCard(this)">
          <span class="step-num">02</span>
          <h3>Starter &amp; Passes</h3>
          <p>Start with 500 free starter actions or unlock Weekly Pass (PKR 500) or Monthly Pro (PKR 500) on WhatsApp.</p>
        </div>
        <div class="block-card card selectable-card" data-select-group="feature-card" onclick="selectCard(this)">
          <span class="step-num">03</span>
          <h3>Device-Bound Security</h3>
          <p>Each license key binds cleanly to your Android device ID with support for resets when switching phones.</p>
        </div>
      </div>

      <div class="block-card">
        <div class="sec-kicker">02 / Quick Navigation</div>
        <h2 class="sec-title">Explore Plans, Specs &amp; Setup Guide</h2>
      </div>

      <div class="stack-col">
        <div class="block-card card selectable-card nav-jump-card" data-select-group="jump-card" onclick="selectCard(this); openTab('pricing')">
          <div>
            <div class="sec-kicker">Licensing</div>
            <h4>Compare Starter, Weekly &amp; Monthly Plans</h4>
            <p>Attach your optional Device ID and order on WhatsApp in seconds.</p>
          </div>
          <span class="jump-arrow">→</span>
        </div>
        <div class="block-card card selectable-card nav-jump-card" data-select-group="jump-card" onclick="selectCard(this); openTab('releases')">
          <div>
            <div class="sec-kicker">Setup &amp; Builds</div>
            <h4>Quick Install Guide, Specs &amp; Changelog</h4>
            <p>3-step Android setup, system requirements, and release history.</p>
          </div>
          <span class="jump-arrow">→</span>
        </div>
      </div>
    </section>

    <section id="tab-pricing" class="panel">
      <div class="block-card">
        <div class="sec-kicker">Official Licensing</div>
        <h2 class="sec-title">Simple, Transparent Plans</h2>
        <p class="sec-sub">Start with 500 free actions or get Weekly Pass (PKR 500) / Monthly Pro (PKR 500) for 1 Android device.</p>
      </div>

      <div class="block-card">
        <label class="device-label" for="device-id-input">Link Your ${escapeHtml(APP_META.brand)} Device ID (Optional)</label>
        <div class="device-hint">Enter your Device ID from the app so it automatically attaches to your WhatsApp order message.</div>
        <div class="device-input-wrap">
          <input
            id="device-id-input"
            class="device-input"
            type="text"
            placeholder="e.g. DEV-9A4F-82C1 (Optional)"
            oninput="syncWhatsAppOrders()"
          />
          <span class="attach-tag" id="device-status">Auto-attaches to order</span>
        </div>
      </div>

      <div class="pricing-stack">
        ${planCardsHtml}
      </div>

      <div class="stack-col">
        <div class="block-card card selectable-card" data-select-group="trust-card" onclick="selectCard(this)">
          <h4>Hardware-Bound Keys</h4>
          <p>Keys lock to a single device ID to prevent unauthorized sharing.</p>
        </div>
        <div class="block-card card selectable-card" data-select-group="trust-card" onclick="selectCard(this)">
          <h4>Fast WhatsApp Orders</h4>
          <p>Pre-filled order messages make requesting keys quick and clear.</p>
        </div>
        <div class="block-card card selectable-card" data-select-group="trust-card" onclick="selectCard(this)">
          <h4>Device Reset Support</h4>
          <p>Upgrading or resetting your phone? Contact support to unbind your key.</p>
        </div>
      </div>
    </section>

    <section id="tab-releases" class="panel">
      <div class="block-card">
        <div class="sec-kicker">Setup, Specifications &amp; Builds</div>
        <h2 class="sec-title">Quick Install &amp; Release Notes</h2>
        <p class="sec-sub">Follow the 3 steps below to install, enable permissions, and activate your license.</p>
      </div>

      <div class="stack-col">
        <div class="block-card card selectable-card" data-select-group="install-step" onclick="selectCard(this)">
          <span class="step-num">01</span>
          <h3>Download Official APK</h3>
          <p>Download <strong>${escapeHtml(APP_META.fileName)}</strong> (${escapeHtml(APP_META.fileSize)}) and allow install from browser.</p>
        </div>
        <div class="block-card card selectable-card" data-select-group="install-step" onclick="selectCard(this)">
          <span class="step-num">02</span>
          <h3>Enable Permissions</h3>
          <p>Grant Accessibility &amp; Overlay permissions in Android settings so workflows can run.</p>
        </div>
        <div class="block-card card selectable-card" data-select-group="install-step" onclick="selectCard(this)">
          <span class="step-num">03</span>
          <h3>Verify License Key</h3>
          <p>Open ${escapeHtml(APP_META.brand)}, enter your license key, and start automating safely.</p>
        </div>
      </div>

      <div class="specs-grid">
        <div class="spec-item selectable-card" data-select-group="spec-box" onclick="selectCard(this)">
          <div class="spec-k">Operating System</div>
          <div class="spec-v">${escapeHtml(APP_META.minOs)}</div>
        </div>
        <div class="spec-item selectable-card" data-select-group="spec-box" onclick="selectCard(this)">
          <div class="spec-k">Memory (RAM)</div>
          <div class="spec-v">${escapeHtml(APP_META.ramReq)}</div>
        </div>
        <div class="spec-item selectable-card" data-select-group="spec-box" onclick="selectCard(this)">
          <div class="spec-k">Disk Space</div>
          <div class="spec-v">${escapeHtml(APP_META.storageReq)}</div>
        </div>
        <div class="spec-item selectable-card" data-select-group="spec-box" onclick="selectCard(this)">
          <div class="spec-k">Permissions</div>
          <div class="spec-v">${escapeHtml(APP_META.permissionsReq)}</div>
        </div>
        <div class="spec-item selectable-card" data-select-group="spec-box" onclick="selectCard(this)">
          <div class="spec-k">Key Security</div>
          <div class="spec-v">${escapeHtml(APP_META.securitySpec)}</div>
        </div>
      </div>

      <div class="block-card card">
        <div class="sec-kicker">Changelog</div>
        <h3>What's New in ${escapeHtml(latestRelease.version)}</h3>
        <div class="muted-xs">Released ${escapeHtml(latestRelease.date)}</div>
        <ul class="notes-list">${latestNotesHtml}</ul>
      </div>

      <div class="block-card card">
        <div class="sec-kicker">Builds</div>
        <h3>Published Builds Archive</h3>
        <table>
          <thead>
            <tr>
              <th>Version</th>
              <th>Size</th>
              <th>Package</th>
            </tr>
          </thead>
          <tbody>${buildsRowsHtml}</tbody>
        </table>
      </div>
    </section>

    <section id="tab-support" class="panel">
      <div class="block-card">
        <div class="sec-kicker">Official Help Center</div>
        <h2 class="sec-title">Customer Support &amp; FAQ</h2>
        <p class="sec-sub">Reach out for license activation, renewals, or device resets.</p>
      </div>

      <div class="block-card card">
        <div class="admin-badge">
          <div class="avatar">${escapeHtml(APP_META.badgeText)}</div>
          <div>
            <h3 style="margin-top:0;">${escapeHtml(APP_META.publisher)}</h3>
            <div class="muted-xs">Official License &amp; Support • ${escapeHtml(APP_META.supportHours)}</div>
          </div>
        </div>
        <p style="margin-top:12px;">
          Send your selected plan and Device ID on WhatsApp for quick assistance with key activation or transfers.
        </p>
        <a
          class="btn-primary full-w action-btn"
          data-select-group="support-wa"
          style="margin-top: 14px;"
          href="${buildWaUrl(`Hello ${APP_META.brand} Support, I need help with ShanFlow.`)}"
          target="_blank"
          rel="noopener"
          onclick="selectAction(this)"
        >
          Chat on WhatsApp (+${escapeHtml(APP_META.whatsappNumber)})
        </a>
      </div>

      <div class="stack-col">
        <div class="faq-item open">
          <button class="faq-q" onclick="toggleFaq(this)">
            <span>How do I activate my ${escapeHtml(APP_META.brand)} license?</span>
            <span class="faq-plus">+</span>
          </button>
          <div class="faq-a">
            Install the APK, open ${escapeHtml(APP_META.brand)}, copy your Device ID, and request a Weekly or Monthly pass on the Pricing tab. Once activated, enter your key inside the app.
          </div>
        </div>
        <div class="faq-item">
          <button class="faq-q" onclick="toggleFaq(this)">
            <span>Can I move my license to another phone?</span>
            <span class="faq-plus">+</span>
          </button>
          <div class="faq-a">
            Yes. Each key binds to one device at a time—contact WhatsApp support with your license key to request a device reset.
          </div>
        </div>
        <div class="faq-item">
          <button class="faq-q" onclick="toggleFaq(this)">
            <span>Which apps does ${escapeHtml(APP_META.brand)} support?</span>
            <span class="faq-plus">+</span>
          </button>
          <div class="faq-a">
            ${escapeHtml(APP_META.brand)} is designed for Android 8.0+ devices and supports both TikTok and TikTok Lite workflows.
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap foot-inner">
      <div>© ${new Date().getFullYear()} ${escapeHtml(APP_META.brand)} by ${escapeHtml(APP_META.publisher)}. All rights reserved.</div>
      <div class="foot-links">
        <button class="action-btn" data-select-group="foot-nav" onclick="selectAction(this); openTab('overview')">Overview</button>
        <button class="action-btn" data-select-group="foot-nav" onclick="selectAction(this); openTab('pricing')">Pricing</button>
        <button class="action-btn" data-select-group="foot-nav" onclick="selectAction(this); openTab('releases')">Specs</button>
        <button class="action-btn" data-select-group="foot-nav" onclick="selectAction(this); openTab('support')">Support</button>
        <a class="action-btn" data-select-group="foot-nav" href="/config.json" target="_blank" rel="noopener" onclick="selectAction(this)">Config JSON</a>
      </div>
    </div>
  </footer>

  <div class="toast" id="toast"></div>

  <script>
    const WA_NUM = ${JSON.stringify(APP_META.whatsappNumber)};
    const BRAND = ${JSON.stringify(APP_META.brand)};
    const SHA_HASH = ${JSON.stringify(APP_META.sha256)};

    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
    }

    function flashHighlight(el) {
      if (!el) return;
      el.classList.add('is-clicked');
      setTimeout(() => el.classList.remove('is-clicked'), 350);
    }

    function selectAction(el) {
      if (!el) return;
      const grp = el.getAttribute('data-select-group');
      if (grp) {
        document.querySelectorAll('.action-btn[data-select-group="' + grp + '"], .chip-btn[data-select-group="' + grp + '"]').forEach(item => {
          item.classList.remove('is-clicked');
        });
      }
      el.classList.add('is-clicked');
    }

    function selectCard(cardEl) {
      if (!cardEl) return;
      const grp = cardEl.getAttribute('data-select-group');
      if (grp) {
        document.querySelectorAll('.selectable-card[data-select-group="' + grp + '"]').forEach(c => {
          c.classList.remove('is-selected');
        });
      }
      cardEl.classList.add('is-selected');
    }

    function openTab(name) {
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      const panel = document.getElementById('tab-' + name);
      const btn = document.querySelector('[data-tab="' + name + '"]');
      if (panel) panel.classList.add('active');
      if (btn) btn.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function toggleTheme() {
      document.body.classList.toggle('light');
      const isLight = document.body.classList.contains('light');
      document.getElementById('theme-btn').textContent = isLight ? '🌙' : '☀';
    }

    function bumpCount() {
      const el = document.getElementById('dl-count');
      if (el) el.textContent = String(parseInt(el.textContent || '0', 10) + 1);
    }

    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(label + ' copied!'));
      } else {
        showToast(label + ' ready');
      }
    }

    function copySha() {
      copyText(SHA_HASH, 'SHA-256');
    }

    function copyShare() {
      copyText(window.location.href, 'Portal link');
    }

    function syncWhatsAppOrders() {
      const input = document.getElementById('device-id-input');
      const status = document.getElementById('device-status');
      const devId = (input ? input.value : '').trim();

      if (status) {
        status.textContent = devId ? 'Attached: ' + devId : 'Auto-attaches to order';
      }

      document.querySelectorAll('.order-wa-btn').forEach(btn => {
        const plan = btn.getAttribute('data-plan') || 'Plan';
        const price = btn.getAttribute('data-price') || '';
        let msg = 'Hello ' + BRAND + ', I want to order ' + plan + (price ? ' (' + price + ')' : '') + '.';
        if (devId) {
          msg += ' Device ID: ' + devId;
        }
        btn.href = 'https://wa.me/' + WA_NUM + '?text=' + encodeURIComponent(msg);
      });
    }

    function toggleFaq(btn) {
      const item = btn.closest('.faq-item');
      if (!item) return;
      document.querySelectorAll('.faq-item').forEach(f => {
        if (f !== item) f.classList.remove('is-selected');
      });
      item.classList.toggle('open');
      item.classList.add('is-selected');
    }
  </script>
</body>
</html>`;
}

function buildWaUrl(text) {
  return `https://wa.me/${APP_META.whatsappNumber}?text=${encodeURIComponent(
    text
  )}`;
}
