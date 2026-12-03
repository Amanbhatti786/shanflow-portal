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
    "https://github.com/Amanbhatti786/shanflow-portal/releases/download/2.0/app-debug.apk",
  whatsappNumber: "923273301853",
  supportHours: "10:00 AM – 11:00 PM PKT",
  adminSecret: "Allah@12345",
  plans: [
    {
      id: "trial",
      name: "Starter Plan",
      subtitle: "500 Free Actions • Built Into APK",
      priceLabel: "Free",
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
      priceLabel: "PKR 250",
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
      priceLabel: "PKR 800",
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
        "Hardware-bound license key verification & server expiry countdown.",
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

function computeMembershipMetrics(record) {
  const now = Date.now();
  const actIso = record.activation_date || record.created_at || new Date(now).toISOString();
  const expIso = record.expires_at || null;
  const actMs = Date.parse(actIso);
  const expMs = expIso ? Date.parse(expIso) : NaN;

  let totalDays = Number.isFinite(record.total_days) ? record.total_days : 0;
  if (!totalDays && Number.isFinite(actMs) && Number.isFinite(expMs) && expMs > actMs) {
    totalDays = Math.max(1, Math.round((expMs - actMs) / 86400000));
  }

  let remainingDays = -1;
  let expired = false;
  if (Number.isFinite(expMs)) {
    const diff = expMs - now;
    if (diff <= 0) {
      remainingDays = 0;
      expired = true;
    } else {
      remainingDays = Math.ceil(diff / 86400000);
    }
  }

  let status = record.status || "active";
  if (status === "active" && expired) {
    status = "expired";
  }

  return {
    activation_date: actIso,
    expires_at: expIso,
    total_days: totalDays,
    remaining_days: remainingDays,
    membership_status: status === "active" ? "Active" : status === "expired" ? "Expired" : "Revoked",
    is_expired: expired || status !== "active",
  };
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
        const resellerName = String(body.reseller_name || "").trim();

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
        const metrics = computeMembershipMetrics(record);

        if (resellerName && record.reseller_name !== resellerName) {
          record.reseller_name = resellerName;
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
        }

        if (record.status === "revoked") {
          return jsonResponse(
            {
              valid: false,
              message: "License is revoked.",
              plan: record.plan,
              reseller_name: record.reseller_name || "",
              ...metrics,
            },
            403
          );
        }

        if (metrics.is_expired) {
          if (record.status !== "expired") {
            record.status = "expired";
            await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          }
          return jsonResponse(
            {
              valid: false,
              message: "License key has expired.",
              plan: record.plan,
              reseller_name: record.reseller_name || "",
              ...metrics,
            },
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
          device_id: record.device_id,
          reseller_name: record.reseller_name || "",
          ...metrics,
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

        if (action === "list") {
          const listRes = await env.LICENSES_KV.list({ prefix: "lic:" });
          const activeList = [];
          const expiredList = [];
          let weeklyCount = 0;
          let monthlyCount = 0;
          const resellerCounts = {};

          for (const item of listRes.keys) {
            const rawVal = await env.LICENSES_KV.get(item.name);
            if (!rawVal) continue;
            const rec = JSON.parse(rawVal);
            const m = computeMembershipMetrics(rec);
            const planStr = String(rec.plan || "").toLowerCase();
            const isWeekly =
              rec.plan_type === "weekly" ||
              m.total_days === 7 ||
              planStr.includes("week") ||
              planStr.includes("7 day");
            const isMonthly =
              rec.plan_type === "monthly" ||
              m.total_days === 30 ||
              planStr.includes("month") ||
              planStr.includes("30 day");

            const rName = String(rec.reseller_name || "").trim();
            if (!m.is_expired) {
              if (isWeekly) weeklyCount++;
              if (isMonthly) monthlyCount++;
              if (rName) {
                resellerCounts[rName] = (resellerCounts[rName] || 0) + 1;
              }
            }

            const merged = {
              ...rec,
              ...m,
              plan_type: isWeekly ? "weekly" : isMonthly ? "monthly" : "custom",
            };
            if (m.is_expired) expiredList.push(merged);
            else activeList.push(merged);
          }

          return jsonResponse({
            ok: true,
            summary: {
              weekly_active: weeklyCount,
              monthly_active: monthlyCount,
              total_active: activeList.length,
              total_expired: expiredList.length,
              resellers: resellerCounts,
            },
            active: activeList,
            expired: expiredList,
          });
        }

        if (action === "create") {
          const days = Math.max(1, parseInt(body.days || "30", 10));
          const plan = String(body.plan || `${days} Days Pro`);
          const targetDevice = body.device_id ? String(body.device_id).trim() : null;
          const resellerName = body.reseller_name ? String(body.reseller_name).trim() : "";
          const customKey = body.license_key
            ? String(body.license_key).trim().toUpperCase()
            : "SF-" +
              Math.random().toString(36).substring(2, 6).toUpperCase() +
              "-" +
              Math.random().toString(36).substring(2, 6).toUpperCase();

          const nowIso = new Date().toISOString();
          const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
          const record = {
            license_key: customKey,
            plan,
            status: "active",
            device_id: targetDevice || null,
            reseller_name: resellerName,
            total_days: days,
            activation_date: nowIso,
            expires_at: expiresAt,
            created_at: nowIso,
          };

          await env.LICENSES_KV.put(`lic:${customKey}`, JSON.stringify(record));
          return jsonResponse({ ok: true, license: { ...record, ...computeMembershipMetrics(record) } });
        }

        if (action === "extend") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const addDays = Math.max(1, parseInt(body.days || "30", 10));
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) return jsonResponse({ ok: false, message: "Key not found" }, 404);
          const record = JSON.parse(raw);
          const baseMs = record.expires_at ? Math.max(Date.now(), Date.parse(record.expires_at)) : Date.now();
          record.expires_at = new Date(baseMs + addDays * 86400000).toISOString();
          record.total_days = (record.total_days || 0) + addDays;
          record.status = "active";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({ ok: true, message: `Extended by ${addDays} days`, license: { ...record, ...computeMembershipMetrics(record) } });
        }

        if (action === "renew") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const days = Math.max(1, parseInt(body.days || "30", 10));
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) return jsonResponse({ ok: false, message: "Key not found" }, 404);
          const record = JSON.parse(raw);
          const nowIso = new Date().toISOString();
          record.activation_date = nowIso;
          record.expires_at = new Date(Date.now() + days * 86400000).toISOString();
          record.total_days = days;
          record.status = "active";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({ ok: true, message: `Renewed for ${days} days`, license: { ...record, ...computeMembershipMetrics(record) } });
        }

        if (action === "reset_device") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) return jsonResponse({ ok: false, message: "Key not found" }, 404);
          const record = JSON.parse(raw);
          record.device_id = null;
          if (record.status !== "revoked") record.status = "active";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({ ok: true, message: "Device unbound", license: record });
        }

        if (action === "revoke") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) return jsonResponse({ ok: false, message: "Key not found" }, 404);
          const record = JSON.parse(raw);
          record.status = "revoked";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({ ok: true, message: "Key revoked", license: record });
        }

        return jsonResponse({ ok: false, message: "Unsupported action" }, 400);
      } catch (e) {
        return jsonResponse({ ok: false, message: "Invalid JSON payload" }, 400);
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
<title>ShanFlow — Admin Membership Manager</title>
<style>
  *, *::before, *::after { box-sizing: border-box; min-width: 0; }
  html, body {
    margin: 0; padding: 0; width: 100%; max-width: 100%; overflow-x: hidden;
    background: #090d16; color: #f8fafc;
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .wrap { max-width: 640px; margin: 0 auto; padding: 18px 14px 48px; }
  .card {
    background: #131c31; border: 1px solid rgba(148, 163, 184, 0.18);
    border-radius: 18px; padding: 18px 16px; margin-bottom: 14px;
  }
  h1 { font-size: 20px; font-weight: 850; margin: 0 0 6px; }
  h2 { font-size: 15px; font-weight: 800; margin: 0 0 10px; color: #a78bfa; }
  p { font-size: 13px; color: #94a3b8; margin: 0 0 14px; line-height: 1.5; }
  .grid { display: grid; gap: 12px; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .presets { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  label { display: block; font-size: 12px; color: #94a3b8; margin-bottom: 5px; font-weight: 600; }
  input, select {
    width: 100%; min-height: 44px; padding: 10px 12px; border-radius: 11px;
    border: 1px solid rgba(148, 163, 184, 0.25); background: #090d16;
    color: #f8fafc; font-size: 15px; outline: none;
  }
  button {
    width: 100%; min-height: 44px; padding: 10px 12px; border: 0; border-radius: 11px;
    font-weight: 750; font-size: 13px; cursor: pointer;
  }
  .chip { background: #1e293b; color: #e2e8f0; min-height: 38px; font-size: 12px; }
  .chip.active { background: #7c3aed; color: #fff; }
  .btn-primary { background: #7c3aed; color: #fff; }
  .btn-emerald { background: #10b981; color: #052e16; }
  .btn-amber { background: #f59e0b; color: #1c1917; }
  .btn-red { background: #ef4444; color: #fff; }
  .btn-slate { background: #334155; color: #fff; }
  pre {
    margin: 0; padding: 12px; border-radius: 11px; background: #090d16;
    border: 1px solid rgba(148, 163, 184, 0.16); color: #e2e8f0;
    font-size: 12px; line-height: 1.45; white-space: pre-wrap;
    word-break: break-word; overflow-wrap: anywhere;
  }
  .mem-item {
    padding: 10px 12px; border-radius: 12px; background: #090d16;
    border: 1px solid rgba(148, 163, 184, 0.16); margin-bottom: 8px;
    font-size: 12px; line-height: 1.5;
  }
</style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>ShanFlow Pro Membership Admin</h1>
      <p>7, 15, 30, 90, 180, 365 ya Custom Days ke saath Pro membership activate, extend, renew, revoke aur track karein.</p>
      <div class="grid">
        <div>
          <label for="secret">Admin Secret</label>
          <input id="secret" type="password" placeholder="Enter admin secret" autocomplete="off" />
        </div>
        <div>
          <label>Quick Duration Presets</label>
          <div class="presets">
            <button type="button" class="chip" onclick="setDuration(7, 'Weekly Pass', this)">7 Days</button>
            <button type="button" class="chip" onclick="setDuration(15, 'Pro 15 Days', this)">15 Days</button>
            <button type="button" class="chip active" onclick="setDuration(30, 'Monthly Pro', this)">30 Days</button>
            <button type="button" class="chip" onclick="setDuration(90, 'Pro Quarterly', this)">90 Days</button>
            <button type="button" class="chip" onclick="setDuration(180, 'Pro 6 Months', this)">180 Days</button>
            <button type="button" class="chip" onclick="setDuration(365, 'Pro Yearly', this)">365 Days</button>
            <button type="button" class="chip" onclick="focusCustomDays(this)">Custom</button>
          </div>
        </div>
        <div class="two">
          <div>
            <label for="days">Total Membership Days</label>
            <input id="days" type="number" value="30" min="1" />
          </div>
          <div>
            <label for="plan">Plan Name</label>
            <input id="plan" type="text" value="Monthly Pro" />
          </div>
        </div>
        <div class="two">
          <div>
            <label for="devId">Device ID (Optional)</label>
            <input id="devId" type="text" placeholder="e.g. DEV-A35C9ECC" />
          </div>
          <div>
            <label for="resellerInput">Reseller Name (Optional)</label>
            <input id="resellerInput" type="text" placeholder="e.g. Ali" />
          </div>
        </div>
        <button class="btn-primary" id="createBtn" type="button">Activate / Generate Membership Key</button>
        <div>
          <label for="keyField">Existing / Generated License Key</label>
          <input id="keyField" type="text" placeholder="SF-XXXX-YYYY" />
        </div>
        <div class="two">
          <button class="btn-emerald" id="copyBtn" type="button">Copy Key</button>
          <button class="btn-amber" id="extendBtn" type="button">Extend (+Days)</button>
        </div>
        <div class="two">
          <button class="btn-primary" id="renewBtn" type="button">Renew Membership</button>
          <button class="btn-slate" id="resetBtn" type="button">Reset Device</button>
        </div>
        <div class="two">
          <button class="btn-red" id="revokeBtn" type="button">Revoke Membership</button>
          <button class="btn-emerald" id="listBtn" type="button">View Active / Expired</button>
        </div>
        <pre id="out">Ready...</pre>
      </div>
    </div>
    <div class="card" id="listsCard" style="display:none;">
      <h2>Active &amp; Expired Memberships</h2>
      <div id="listsContainer"></div>
    </div>
  </div>
  <script>
    const secretEl = document.getElementById("secret");
    const daysEl = document.getElementById("days");
    const planEl = document.getElementById("plan");
    const devIdEl = document.getElementById("devId");
    const resellerEl = document.getElementById("resellerInput");
    const keyEl = document.getElementById("keyField");
    const outEl = document.getElementById("out");

    function setDuration(d, label, btn) {
      daysEl.value = String(d);
      planEl.value = label;
      document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
      if (btn) btn.classList.add("active");
    }

    function focusCustomDays(btn) {
      document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
      if (btn) btn.classList.add("active");
      daysEl.focus();
    }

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
        days: Math.max(1, parseInt(daysEl.value || "30", 10)),
        plan: planEl.value.trim() || "Monthly Pro",
        device_id: devIdEl.value.trim(),
        reseller_name: resellerEl.value.trim()
      });
      const k = data?.license?.license_key || "";
      if (k) keyEl.value = k;
    });

    document.getElementById("copyBtn").addEventListener("click", async () => {
      const val = keyEl.value.trim();
      if (!val) return;
      try { await navigator.clipboard.writeText(val); } catch (_) {}
      outEl.textContent = "Copied: " + val;
    });

    document.getElementById("extendBtn").addEventListener("click", () => {
      const key = keyEl.value.trim();
      if (!key) return (outEl.textContent = "Key darj karein.");
      callAdmin({ action: "extend", license_key: key, days: Math.max(1, parseInt(daysEl.value || "30", 10)) });
    });

    document.getElementById("renewBtn").addEventListener("click", () => {
      const key = keyEl.value.trim();
      if (!key) return (outEl.textContent = "Key darj karein.");
      callAdmin({ action: "renew", license_key: key, days: Math.max(1, parseInt(daysEl.value || "30", 10)) });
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

    document.getElementById("listBtn").addEventListener("click", async () => {
      const data = await callAdmin({ action: "list" });
      if (!data || !data.ok) return;
      const box = document.getElementById("listsContainer");
      const card = document.getElementById("listsCard");
      card.style.display = "block";
      const s = data.summary || {};
      const resMap = s.resellers || {};
      const resText = Object.keys(resMap).length
        ? Object.entries(resMap).map(([k, v]) => k + ": " + v).join(" | ")
        : "None";

      const renderItems = (arr, badge) => arr.map(item =>
        '<div class="mem-item"><strong>' + item.license_key + '</strong> (' + badge + ' · ' + (item.plan_type || 'custom').toUpperCase() + ')<br/>' +
        'Plan: ' + (item.plan || '-') + ' | Reseller: ' + (item.reseller_name || 'Direct') + '<br/>' +
        'Device: ' + (item.device_id || 'Unbound') + ' | Remaining: ' + item.remaining_days + ' days</div>'
      ).join("") || '<div class="mem-item">None</div>';

      box.innerHTML =
        '<div class="mem-item"><strong>Weekly Active: ' + (s.weekly_active ?? 0) + '</strong> | <strong>Monthly Active: ' + (s.monthly_active ?? 0) + '</strong><br/>Resellers: ' + resText + '</div>' +
        '<strong>Active (' + data.active.length + ')</strong>' + renderItems(data.active, 'ACTIVE') +
        '<br/><strong>Expired / Revoked (' + data.expired.length + ')</strong>' + renderItems(data.expired, 'EXPIRED');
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
            </div>
            <ul class="feat-list">${featuresList}</ul>
          </div>
          <div class="card-footer-cta">${ctaHtml}</div>
        </article>
      `;
    })
    .join("");

  const latestRelease = APP_META.releases[0];
  const latestNotesHtml = latestRelease.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<title>${escapeHtml(APP_META.brand)} — Official Distribution Portal</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; min-width: 0; }
  body { background: #090d16; color: #f8fafc; font-family: Inter, system-ui, sans-serif; line-height: 1.55; }
  .wrap { max-width: 920px; margin: 0 auto; padding: 0 14px; }
  .topbar { position: sticky; top: 0; z-index: 30; background: #0f172a; border-bottom: 1px solid rgba(148,163,184,0.16); }
  .nav-inner { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 0; }
  .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }
  .brand-mark { width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(135deg, #6d28d9, #10b981); display: grid; place-items: center; font-weight: 900; }
  .tabs-bar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; padding-bottom: 10px; }
  .tab-btn { background: #131c31; color: #94a3b8; border: 1px solid rgba(148,163,184,0.16); border-radius: 11px; padding: 8px 6px; font-weight: 750; font-size: 12px; cursor: pointer; }
  .tab-btn.active { background: #6d28d9; color: #fff; border-color: #8b5cf6; }
  .tab-panel { display: none; flex-direction: column; gap: 14px; }
  .tab-panel.active { display: flex; }
  .btn-primary { background: #6d28d9; color: #fff; border: 0; border-radius: 12px; padding: 11px 14px; font-weight: 750; font-size: 13px; text-decoration: none; display: inline-flex; justify-content: center; align-items: center; cursor: pointer; }
  .btn-outline { background: #131c31; color: #fff; border: 1px solid #7c3aed; border-radius: 12px; padding: 11px 14px; font-weight: 750; font-size: 13px; text-decoration: none; display: inline-flex; justify-content: center; align-items: center; cursor: pointer; }
  .full-w { width: 100%; }
  main { padding: 18px 0 48px; }
  .card { background: #131c31; border: 1px solid rgba(148,163,184,0.16); border-radius: 18px; padding: 18px 15px; }
  .plans-grid { display: grid; grid-template-columns: 1fr; gap: 14px; }
  @media (min-width: 720px) {
    .plans-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  .price-card { display: flex; flex-direction: column; justify-content: space-between; background: #131c31; border: 1px solid rgba(148,163,184,0.16); border-radius: 18px; padding: 18px 15px; }
  .card-footer-cta { margin-top: 12px; }
  .selectable-card.is-selected { border-color: #7c3aed; box-shadow: 0 0 0 2px rgba(124,58,237,0.65); }
  .sel-indicator { display: none; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; background: #7c3aed; color: #fff; }
  .selectable-card.is-selected .sel-indicator { display: inline-block; }
  .card-top-row { display: flex; justify-content: space-between; align-items: center; }
  .mini-badge { font-size: 10px; font-weight: 800; padding: 4px 10px; border-radius: 999px; background: #090d16; color: #94a3b8; }
  .badge-pop { background: rgba(124,58,237,0.2); color: #c4b5fd; }
  h1 { font-size: 24px; font-weight: 850; margin: 10px 0 6px; }
  h3 { font-size: 18px; font-weight: 800; margin-top: 8px; }
  .plan-sub, .muted { font-size: 13px; color: #94a3b8; }
  .price-main { font-size: 24px; font-weight: 900; color: #10b981; margin: 10px 0; display: block; }
  .feat-list { list-style: none; display: flex; flex-direction: column; gap: 7px; font-size: 13px; color: #cbd5e1; margin-bottom: 14px; }
  .feat-list li { display: flex; gap: 8px; }
  .check { color: #10b981; font-weight: 800; }
  input { width: 100%; min-height: 44px; padding: 10px 12px; border-radius: 11px; border: 1px solid #334155; background: #090d16; color: #fff; font-size: 15px; margin-top: 8px; }
</style>
</head>
<body>
  <header class="topbar">
    <div class="wrap">
      <div class="nav-inner">
        <a class="brand" href="/" onclick="switchTab('overview', this); return false;">
          <div class="brand-mark">${escapeHtml(APP_META.badgeText)}</div>
          <div>
            <strong>${escapeHtml(APP_META.brand)}</strong>
            <div class="muted" style="font-size:11px;">Official Distribution Portal</div>
          </div>
        </a>
        <a class="btn-primary" href="/download" onclick="bumpCount()">⬇ Download APK</a>
      </div>
      <div class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn active" data-tab="overview" onclick="switchTab('overview', this)">Overview</button>
        <button type="button" class="tab-btn" data-tab="plans" onclick="switchTab('plans', this)">Plans</button>
        <button type="button" class="tab-btn" data-tab="releases" onclick="switchTab('releases', this)">Releases</button>
        <button type="button" class="tab-btn" data-tab="support" onclick="switchTab('support', this)">Support</button>
      </div>
    </div>
  </header>
  <main class="wrap">
    <section id="tab-overview" class="tab-panel active">
      <div class="card">
        <h1>${escapeHtml(APP_META.brand)} ${escapeHtml(APP_META.version)} Official APK</h1>
        <p class="muted">${escapeHtml(APP_META.description)}</p>
        <p class="muted" style="margin-top:8px;">Downloads: <strong id="dl-count">${downloads}</strong> • OS: ${escapeHtml(APP_META.minOs)}</p>
        <div style="margin-top:12px;">
          <a class="btn-primary full-w" href="/download" onclick="bumpCount()">⬇ Download ${escapeHtml(APP_META.brand)} APK</a>
        </div>
      </div>
      <div class="card">
        <label for="device-id-input"><strong>Link Your Device ID (Optional)</strong></label>
        <input id="device-id-input" type="text" placeholder="e.g. DEV-A35C9ECC" oninput="syncWhatsAppOrders()" />
      </div>
    </section>

    <section id="tab-plans" class="tab-panel">
      <div class="plans-grid">
        ${planCardsHtml}
      </div>
    </section>

    <section id="tab-releases" class="tab-panel">
      <div class="card">
        <h3>Release Notes (${escapeHtml(latestRelease.version)})</h3>
        <p class="muted" style="margin-top:4px;">${escapeHtml(latestRelease.build)} • ${escapeHtml(latestRelease.date)} • ${escapeHtml(latestRelease.size)}</p>
        <ul style="padding-left:18px; margin-top:8px; color:#94a3b8; font-size:13px;">${latestNotesHtml}</ul>
      </div>
    </section>

    <section id="tab-support" class="tab-panel">
      <div class="card">
        <h3>Support &amp; Activation</h3>
        <p class="muted" style="margin-top:6px;">Publisher: ${escapeHtml(APP_META.publisher)} • Hours: ${escapeHtml(APP_META.supportHours)}</p>
        <div style="margin-top:12px;">
          <a class="btn-primary full-w order-wa-btn" data-plan="Pro Membership" data-price="" href="${buildWaUrl(
            `Hello ${APP_META.brand}, I need help with activation.`
          )}" target="_blank" rel="noopener">Chat on WhatsApp →</a>
        </div>
      </div>
    </section>
  </main>
  <script>
    const WA_NUM = ${JSON.stringify(APP_META.whatsappNumber)};
    const BRAND = ${JSON.stringify(APP_META.brand)};
    function switchTab(tabName, btnEl) {
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      const targetPanel = document.getElementById('tab-' + tabName);
      if (targetPanel) targetPanel.classList.add('active');
      if (btnEl && btnEl.classList.contains('tab-btn')) {
        btnEl.classList.add('active');
      } else {
        const matchBtn = document.querySelector('.tab-btn[data-tab="' + tabName + '"]');
        if (matchBtn) matchBtn.classList.add('active');
      }
    }
    function selectCard(el) {
      document.querySelectorAll('.selectable-card').forEach(c => c.classList.remove('is-selected'));
      if (el) el.classList.add('is-selected');
    }
    function selectAction(el) {
      if (el) el.style.opacity = '0.92';
    }
    function bumpCount() {
      const el = document.getElementById('dl-count');
      if (el) el.textContent = String(parseInt(el.textContent || '0', 10) + 1);
    }
    function syncWhatsAppOrders() {
      const devId = (document.getElementById('device-id-input')?.value || '').trim();
      document.querySelectorAll('.order-wa-btn').forEach(btn => {
        const plan = btn.getAttribute('data-plan') || 'Plan';
        const price = btn.getAttribute('data-price') || '';
        let msg = 'Hello ' + BRAND + ', I want to order ' + plan + (price ? ' (' + price + ')' : '') + '.';
        if (devId) msg += ' Device ID: ' + devId;
        btn.href = 'https://wa.me/' + WA_NUM + '?text=' + encodeURIComponent(msg);
      });
    }
  </script>
</body>
</html>`;
}

function buildWaUrl(text) {
  return `https://wa.me/${APP_META.whatsappNumber}?text=${encodeURIComponent(text)}`;
}
