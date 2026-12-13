const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029VbDvJtl5a242cAW6DF2s";
const DEFAULT_HIGHLIGHTS_LINE =
  "Highlights: Daily New Updates & Offers · Follow the Shanflow Updates channel on WhatsApp";

const APP_META = {
  brand: "ShanFlow",
  badgeText: "SF",
  publisher: "Shanora Digital Technology",
  updatedAt: "2026-11-30",
  tagline: "Smart Automation for TikTok & TikTok Lite Growth",
  description:
    "Grow your audience, save time, and run safe, human-paced workflows automatically. ShanFlow supports TikTok and TikTok Lite with configurable speed limits, cooldown guards, and device-bound license keys.",
  version: "v1.0.3",
  build: "Build #1",
  fileName: "ShanFlow-1.0.3.apk",
  fileSize: "18.4 MB",
  minOs: "Android 8.0+",
  arch: "ARM64 / Universal",
  ramReq: "2 GB RAM minimum",
  storageReq: "50 MB free storage",
  permissionsReq: "Accessibility & Overlay",
  securitySpec: "Device-Bound + Offline Grace",
  sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  apkUrl:
    "https://github.com/Amanbhatti786/shanflow-portal/releases/download/v1.0.3/app-release.apk",
  whatsappNumber: "923273301853",
  whatsappChannelUrl: WHATSAPP_CHANNEL_URL,
  supportHours: "10:00 AM – 11:00 PM PKT",
  plans: [
    {
      id: "trial",
      name: "Free Starter",
      subtitle: "Built into APK • No Card Needed",
      priceLabel: "FREE",
      comparePrice: "",
      badge: "STARTER",
      popular: false,
      isTrial: true,
      features: [
        "Built-in starter actions out of the box",
        "Speed presets & cooldown guard preview",
        "Upgrade to a paid key anytime",
      ],
    },
    {
      id: "7d",
      name: "7 Days Pass",
      subtitle: "7 Days • Short-Term Growth",
      priceLabel: "PKR 250",
      comparePrice: "PKR 300",
      badge: "FLEXIBLE",
      popular: false,
      isTrial: false,
      features: [
        "1 Android Device Lock",
        "Auto Follow / Unfollow & workflow presets",
        "TikTok & TikTok Lite compatibility",
        "Standard WhatsApp activation support",
      ],
    },
    {
      id: "30d",
      name: "30 Days Pro",
      subtitle: "30 Days • Full Monthly Access",
      priceLabel: "PKR 800",
      comparePrice: "PKR 1000",
      badge: "MOST POPULAR",
      popular: true,
      isTrial: false,
      features: [
        "1 Android Device Lock",
        "Full automation console & safety pacing",
        "TikTok & TikTok Lite support",
        "Priority WhatsApp & device reset help",
      ],
    },
  ],
  releases: [
    {
      version: "v1.0.3",
      build: "Build #1",
      date: "2026-11-30",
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

function getAdminSecret(env) {
  return String((env && env.ADMIN_SECRET) || "").trim();
}

function isAuthorizedAdmin(request, env) {
  const secret = getAdminSecret(env);
  if (!secret) return false;
  const auth = request.headers.get("Authorization") || "";
  return auth === `Bearer ${secret}`;
}

async function getHighlightsLine(env) {
  try {
    const saved = await env.LICENSES_KV.get("highlights_line");
    if (saved && saved.trim()) return saved.trim();
  } catch (_) {}
  return DEFAULT_HIGHLIGHTS_LINE;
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
      const highlightsLine = await getHighlightsLine(env);
      return new Response(renderAdminHtml(highlightsLine), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Robots-Tag": "noindex, no-follow",
        },
      });
    }

    if (url.pathname === "/config.json") {
      const downloads = parseInt(
        (await env.LICENSES_KV.get("downloads_count")) || "0",
        10
      );
      const highlightsLine = await getHighlightsLine(env);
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
        whatsappChannelUrl: APP_META.whatsappChannelUrl,
        highlightsLine,
        downloads,
        plans: APP_META.plans,
        releases: APP_META.releases,
      });
    }

    if (url.pathname === "/download" || url.pathname === "/download/shanflow") {
      const current = parseInt(
        (await env.LICENSES_KV.get("downloads_count")) || "0",
        10
      );
      const nextCount = current + 1;
      await env.LICENSES_KV.put("downloads_count", String(nextCount));
      return Response.redirect(APP_META.apkUrl, 302);
    }

    if (url.pathname === "/api/stats") {
      const downloads = parseInt(
        (await env.LICENSES_KV.get("downloads_count")) || "0",
        10
      );
      const highlightsLine = await getHighlightsLine(env);
      return jsonResponse({
        downloads,
        version: APP_META.version,
        build: APP_META.build,
        highlightsLine,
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
          record.status = "expired";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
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
          expires_at: record.expires_at,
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
      if (!isAuthorizedAdmin(request, env)) {
        return jsonResponse({ ok: false, error: "Unauthorized" }, 401);
      }

      try {
        const body = await request.json();
        const action = body.action || "create";

        if (action === "get_highlights") {
          const highlightsLine = await getHighlightsLine(env);
          return jsonResponse({ ok: true, highlights_line: highlightsLine });
        }

        if (action === "set_highlights") {
          const nextText = String(body.highlights_line || "").trim();
          if (!nextText) {
            return jsonResponse(
              { ok: false, message: "Highlights text khali nahi ho sakta." },
              400
            );
          }
          await env.LICENSES_KV.put("highlights_line", nextText);
          return jsonResponse({
            ok: true,
            message: "Daily highlights updated",
            highlights_line: nextText,
          });
        }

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
          const expiresAt = new Date(
            Date.now() + days * 24 * 60 * 60 * 1000
          ).toISOString();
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
          return jsonResponse({
            ok: true,
            license: { ...record, ...computeMembershipMetrics(record) },
          });
        }

        if (action === "extend") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const addDays = Math.max(1, parseInt(body.days || "30", 10));
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) {
            return jsonResponse({ ok: false, message: "Key not found" }, 404);
          }
          const record = JSON.parse(raw);
          const baseMs = record.expires_at
            ? Math.max(Date.now(), Date.parse(record.expires_at))
            : Date.now();
          record.expires_at = new Date(baseMs + addDays * 86400000).toISOString();
          record.total_days = (record.total_days || 0) + addDays;
          record.status = "active";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({
            ok: true,
            message: `Extended by ${addDays} days`,
            license: { ...record, ...computeMembershipMetrics(record) },
          });
        }

        if (action === "renew") {
          const key = String(body.license_key || "").trim().toUpperCase();
          const days = Math.max(1, parseInt(body.days || "30", 10));
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) {
            return jsonResponse({ ok: false, message: "Key not found" }, 404);
          }
          const record = JSON.parse(raw);
          const nowIso = new Date().toISOString();
          record.activation_date = nowIso;
          record.expires_at = new Date(Date.now() + days * 86400000).toISOString();
          record.total_days = days;
          record.status = "active";
          await env.LICENSES_KV.put(`lic:${key}`, JSON.stringify(record));
          return jsonResponse({
            ok: true,
            message: `Renewed for ${days} days`,
            license: { ...record, ...computeMembershipMetrics(record) },
          });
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

        if (action === "delete") {
          const key = String(body.license_key || "").trim().toUpperCase();
          if (!key) {
            return jsonResponse({ ok: false, message: "Key is required" }, 400);
          }
          const raw = await env.LICENSES_KV.get(`lic:${key}`);
          if (!raw) {
            return jsonResponse({ ok: false, message: "Key not found" }, 404);
          }
          await env.LICENSES_KV.delete(`lic:${key}`);
          return jsonResponse({
            ok: true,
            message: "Key permanently deleted",
            license_key: key,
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

    const downloads = parseInt(
      (await env.LICENSES_KV.get("downloads_count")) || "0",
      10
    );
    const highlightsLine = await getHighlightsLine(env);
    return new Response(renderPortalHtml(downloads, highlightsLine), {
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

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderAdminHtml(highlightsLine) {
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
    background: #09090f; color: #f8fafc;
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .top-ticker-link {
    display: block; text-decoration: none; width: 100%; overflow: hidden;
    background: linear-gradient(90deg, #1b1035, #121524, #0b291e);
    border-bottom: 1px solid rgba(192, 132, 252, 0.35); padding: 8px 0;
  }
  .ticker-track {
    display: flex; width: max-content; white-space: nowrap;
    animation: tickerScroll 20s linear infinite; font-size: 12px; font-weight: 700; color: #f3e8ff;
  }
  .ticker-track span { padding-right: 48px; }
  .top-ticker-link:hover .ticker-track { animation-play-state: paused; }
  @keyframes tickerScroll {
    0% { transform: translateX(0); }
    100% { transform: translateX(-50%); }
  }
  .wrap { max-width: 640px; margin: 0 auto; padding: 18px 14px 48px; }
  .card {
    background: linear-gradient(180deg, rgba(24, 19, 44, 0.96), rgba(16, 20, 34, 0.96));
    border: 1px solid rgba(168, 85, 247, 0.28);
    border-radius: 20px; padding: 18px 16px; margin-bottom: 14px;
    box-shadow: 0 20px 44px -22px rgba(147, 51, 234, 0.42);
  }
  h1 {
    font-size: 20px; font-weight: 850; margin: 0 0 6px;
    background: linear-gradient(90deg, #c084fc, #38bdf8, #4ade80);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  h2 { font-size: 15px; font-weight: 800; margin: 0 0 10px; color: #c084fc; }
  p { font-size: 13px; color: #94a3b8; margin: 0 0 14px; line-height: 1.5; }
  .grid { display: grid; gap: 12px; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .presets { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  label { display: block; font-size: 12px; color: #cbd5e1; margin-bottom: 5px; font-weight: 600; }
  input, select {
    width: 100%; min-height: 44px; padding: 10px 12px; border-radius: 12px;
    border: 1px solid rgba(168, 85, 247, 0.3); background: #09090f;
    color: #f8fafc; font-size: 15px; outline: none;
  }
  button {
    width: 100%; min-height: 44px; padding: 10px 12px; border: 0; border-radius: 12px;
    font-weight: 750; font-size: 13px; cursor: pointer;
  }
  .chip { background: #1a1f35; color: #e2e8f0; border: 1px solid rgba(168, 85, 247, 0.25); min-height: 38px; font-size: 12px; }
  .chip.active { background: linear-gradient(135deg, #9333ea, #6d28d9); color: #fff; }
  .btn-primary { background: linear-gradient(135deg, #9333ea, #6d28d9); color: #fff; }
  .btn-emerald { background: linear-gradient(135deg, #22c55e, #10b981); color: #052e16; }
  .btn-amber { background: #f59e0b; color: #1c1917; }
  .btn-red { background: #ef4444; color: #fff; }
  .btn-dark-red { background: #991b1b; color: #fff; border: 1px solid rgba(248, 113, 113, 0.45); }
  .btn-slate { background: #262d47; color: #fff; }
  pre {
    margin: 0; padding: 12px; border-radius: 12px; background: #09090f;
    border: 1px solid rgba(168, 85, 247, 0.2); color: #e2e8f0;
    font-size: 12px; line-height: 1.45; white-space: pre-wrap;
    word-break: break-word; overflow-wrap: anywhere;
  }
  .mem-item {
    padding: 10px 12px; border-radius: 14px; background: #09090f;
    border: 1px solid rgba(168, 85, 247, 0.2); margin-bottom: 8px;
    font-size: 12px; line-height: 1.5;
  }
</style>
</head>
<body>
  <a class="top-ticker-link" href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener">
    <div class="ticker-track">
      <span>✦ ${escapeHtml(highlightsLine)}</span>
      <span>✦ ${escapeHtml(highlightsLine)}</span>
    </div>
  </a>
  <div class="wrap">
    <div class="card">
      <h1>ShanFlow Pro Membership Admin</h1>
      <p>7, 15, 30, 90, 180, 365 ya Custom Days ke saath Pro membership activate, extend, renew, revoke, delete aur track karein.</p>
      <div class="grid">
        <div>
          <label for="secret">Admin Secret</label>
          <input id="secret" type="password" placeholder="Enter admin secret" autocomplete="off" />
        </div>
        <div>
          <label for="highlightsInput">Daily Highlights Line (Live Marquee)</label>
          <input id="highlightsInput" type="text" value="${escapeHtml(highlightsLine)}" placeholder="Aaj ka naya update ya offer likhein..." />
        </div>
        <button class="btn-emerald" id="saveHighlightsBtn" type="button">Update Daily Highlights</button>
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
          <button class="btn-dark-red" id="deleteBtn" type="button">Delete Key</button>
        </div>
        <button class="btn-emerald" id="listBtn" type="button">View Active / Expired</button>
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
    const highlightsEl = document.getElementById("highlightsInput");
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

    document.getElementById("saveHighlightsBtn").addEventListener("click", async () => {
      const val = highlightsEl.value.trim();
      if (!val) return (outEl.textContent = "Pehle Highlights text likhein.");
      const data = await callAdmin({ action: "set_highlights", highlights_line: val });
      if (data && data.ok) {
        document.querySelectorAll(".ticker-track span").forEach(el => {
          el.textContent = "✦ " + val;
        });
      }
    });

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

    document.getElementById("deleteBtn").addEventListener("click", () => {
      const key = keyEl.value.trim().toUpperCase();
      if (!key) return (outEl.textContent = "Key darj karein.");
      if (!confirm("Kya aap waqai " + key + " ko hamesha ke liye delete karna chahte hain?")) return;
      callAdmin({ action: "delete", license_key: key });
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

function renderPortalHtml(downloads, highlightsLine) {
  const planCardsHtml = APP_META.plans
    .map((p) => {
      const featuresList = p.features
        .map((f) => `<li><span class="check">✓</span><span>${escapeHtml(f)}</span></li>`)
        .join("");

      const ctaHtml = p.isTrial
        ? `<a class="btn-outline full-w" href="/download" onclick="bumpCount()">Download &amp; Start Free</a>`
        : `<a class="btn-primary full-w order-wa-btn" data-plan="${escapeHtml(
            p.name
          )}" data-price="${escapeHtml(p.priceLabel)}" href="${buildWaUrl(
            `Hello ${APP_META.brand}, I want to order ${p.name} (${p.priceLabel}).`
          )}" target="_blank" rel="noopener">Buy ${escapeHtml(
            p.name
          )} (${escapeHtml(p.priceLabel)}) on WhatsApp →</a>`;

      return `
        <article class="price-card ${p.popular ? "featured" : ""}">
          <div class="card-top-row">
            <span class="mini-badge ${p.popular ? "badge-pop" : ""}">${escapeHtml(
        p.badge
      )}</span>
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
          <div class="muted-xs">${escapeHtml(r.build)} • ${escapeHtml(
        r.date
      )}</div>
        </td>
        <td>${escapeHtml(r.size)}</td>
        <td><a class="table-dl" href="${escapeHtml(
          r.url
        )}" onclick="bumpCount()">Download</a></td>
      </tr>
    `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(APP_META.brand)} — Official Distribution Portal</title>
<style>
  :root {
    --bg: #09090f;
    --bg-elev: #11131e;
    --card: linear-gradient(180deg, rgba(24, 19, 44, 0.94), rgba(16, 20, 34, 0.96));
    --card-solid: #151929;
    --border: rgba(168, 85, 247, 0.24);
    --border-strong: rgba(192, 132, 252, 0.48);
    --text: #f8fafc;
    --muted: #94a3b8;
    --muted-2: #64748b;
    --primary: #9333ea;
    --primary-hover: #c084fc;
    --primary-soft: rgba(147, 51, 234, 0.16);
    --emerald: #22c55e;
    --emerald-soft: rgba(34, 197, 94, 0.15);
    --glow: 0 22px 52px -16px rgba(147, 51, 234, 0.32);
  }

  body.light {
    --bg: #f6f8fc;
    --bg-elev: #ffffff;
    --card: #ffffff;
    --card-solid: #ffffff;
    --border: rgba(15, 23, 42, 0.1);
    --border-strong: rgba(126, 34, 206, 0.35);
    --text: #0f172a;
    --muted: #475569;
    --muted-2: #64748b;
    --primary: #7e22ce;
    --primary-hover: #6b21a8;
    --primary-soft: rgba(126, 34, 206, 0.09);
    --emerald: #16a34a;
    --emerald-soft: rgba(22, 163, 74, 0.12);
    --glow: 0 14px 34px -12px rgba(126, 34, 206, 0.14);
  }

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; min-width: 0; }
  html, body { width: 100%; max-width: 100%; overflow-x: hidden; }
  body {
    background:
      radial-gradient(circle at 16% 0%, rgba(168, 85, 247, 0.2), transparent 44%),
      radial-gradient(circle at 88% 8%, rgba(34, 197, 94, 0.14), transparent 40%),
      var(--bg);
    color: var(--text);
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    min-height: 100vh;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
  }

  .top-ticker-link {
    display: block; text-decoration: none; width: 100%; overflow: hidden;
    background: linear-gradient(90deg, #1b1035, #121524, #0b291e);
    border-bottom: 1px solid var(--border); padding: 8px 0;
  }
  .ticker-track {
    display: flex; width: max-content; white-space: nowrap;
    animation: tickerScroll 20s linear infinite;
    font-size: 12px; font-weight: 700; color: #f3e8ff;
  }
  .ticker-track span { padding-right: 48px; }
  .top-ticker-link:hover .ticker-track { animation-play-state: paused; }
  body.light .top-ticker-link {
    background: linear-gradient(90deg, #f3e8ff, #f8fafc, #dcfce7);
  }
  body.light .ticker-track { color: #581c87; }
  @keyframes tickerScroll {
    0% { transform: translateX(0); }
    100% { transform: translateX(-50%); }
  }

  .wrap { max-width: 980px; margin: 0 auto; padding: 0 12px; }
  .topbar {
    position: sticky; top: 0; z-index: 30; backdrop-filter: blur(14px);
    background: rgba(9, 9, 15, 0.9); border-bottom: 1px solid var(--border);
  }
  body.light .topbar { background: rgba(255, 255, 255, 0.92); }
  .nav-inner { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 0; }
  .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; color: inherit; min-width: 0; }
  .brand-mark {
    width: 36px; height: 36px; flex-shrink: 0; border-radius: 12px;
    background: linear-gradient(135deg, #a855f7, #22c55e);
    color: #ffffff; font-weight: 900; font-size: 14px; display: grid; place-items: center;
  }
  .brand-title { font-weight: 800; font-size: 15px; line-height: 1.15; }
  .brand-sub { font-size: 10px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nav-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .icon-btn {
    width: 34px; height: 34px; border-radius: 11px; border: 1px solid var(--border);
    background: var(--card-solid); color: var(--text); cursor: pointer; font-size: 14px;
    display: grid; place-items: center;
  }
  .btn-primary {
    background: linear-gradient(135deg, #9333ea, #6d28d9); color: #ffffff;
    border: none; border-radius: 12px; padding: 9px 12px; font-weight: 700; font-size: 12px;
    white-space: nowrap; cursor: pointer; text-decoration: none; display: inline-flex;
    align-items: center; justify-content: center; gap: 5px;
  }
  /* Google Play Store style Install button */
  .play-install-btn {
    flex: 1 1 230px;
    background: #01875f;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    padding: 11px 22px;
    min-height: 48px;
    font-weight: 600;
    font-size: 14.5px;
    letter-spacing: 0.2px;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    box-shadow: 0 2px 6px rgba(1, 135, 95, 0.38);
    transition: background 0.16s ease, transform 0.1s ease, box-shadow 0.16s ease;
  }
  .play-install-btn:hover {
    background: #056f4f;
    box-shadow: 0 4px 12px rgba(1, 135, 95, 0.45);
  }
  .play-install-btn:active {
    transform: scale(0.985);
  }
  .play-install-meta {
    font-size: 11.5px;
    font-weight: 500;
    opacity: 0.9;
  }
  .btn-emerald-cta {
    background: linear-gradient(135deg, #22c55e, #10b981); color: #052e16;
    border: none; border-radius: 12px; padding: 11px 14px; font-weight: 800; font-size: 13px;
    cursor: pointer; text-decoration: none; display: inline-flex; align-items: center;
    justify-content: center; gap: 6px; width: 100%; margin-top: 12px;
  }
  .btn-outline {
    background: transparent; color: var(--text); border: 1px solid var(--border-strong);
    border-radius: 12px; padding: 10px 14px; font-weight: 700; font-size: 13px;
    cursor: pointer; text-decoration: none; display: inline-flex; align-items: center;
    justify-content: center; gap: 7px;
  }
  .full-w { width: 100%; }
  .tabs-bar {
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px; padding: 4px 0 10px; width: 100%;
  }
  .tab-btn {
    width: 100%; background: var(--card-solid); border: 1px solid var(--border);
    color: var(--muted); padding: 7px 3px; border-radius: 11px; font-size: 10px;
    font-weight: 700; text-align: center; cursor: pointer; line-height: 1.15;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tab-btn.active {
    background: linear-gradient(135deg, #9333ea, #6d28d9); color: #ffffff;
    border-color: var(--primary-hover);
    box-shadow: 0 6px 18px -6px var(--primary), inset 0 -2px 0 var(--emerald);
  }
  @media (min-width: 640px) {
    .wrap { padding: 0 18px; }
    .tabs-bar { display: flex; justify-content: flex-start; gap: 8px; padding: 6px 0 12px; }
    .tab-btn { width: auto; padding: 8px 16px; font-size: 13px; }
    .btn-primary { padding: 10px 15px; font-size: 13px; }
  }
  main { padding: 18px 0 56px; }
  .panel { display: none; }
  .panel.active { display: block; }
  .hero-card {
    background: var(--card); border: 1px solid var(--border); border-radius: 20px;
    padding: 18px; box-shadow: var(--glow); display: grid;
    grid-template-columns: 1.35fr 0.9fr; gap: 20px; align-items: center;
  }
  @media (max-width: 820px) { .hero-card { grid-template-columns: 1fr; padding: 15px; } }
  .pill-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .pill-verified {
    font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px;
    background: var(--emerald-soft); color: var(--emerald); border: 1px solid rgba(34, 197, 94, 0.32);
  }
  .pill-os {
    font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px;
    background: var(--primary-soft); color: var(--primary-hover); border: 1px solid var(--border-strong);
  }
  h1 {
    font-size: clamp(22px, 4vw, 32px); line-height: 1.18; margin-top: 12px; font-weight: 850;
    background: linear-gradient(90deg, #c084fc, #38bdf8, #4ade80);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  .meta-line { font-size: 12px; color: var(--muted); margin-top: 6px; }
  .hero-tagline { font-size: 15px; font-weight: 700; margin-top: 14px; color: #e9d5ff; }
  body.light .hero-tagline { color: var(--text); }
  .hero-desc { font-size: 13.5px; color: var(--muted); margin-top: 6px; }
  .metrics-4 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
  .metric-box { background: var(--bg-elev); border: 1px solid var(--border); border-radius: 15px; padding: 12px 14px; }
  .metric-lbl { font-size: 10px; text-transform: uppercase; color: var(--muted-2); font-weight: 700; }
  .metric-val { font-size: 16px; font-weight: 800; margin-top: 3px; color: #f3e8ff; }
  body.light .metric-val { color: var(--text); }
  .metric-sub { font-size: 11px; color: var(--muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cta-stack { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
  .hash-bar {
    margin-top: 14px; padding: 10px 12px; border-radius: 14px;
    background: var(--bg-elev); border: 1px solid var(--border);
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
  }
  .hash-text { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: var(--muted); word-break: break-all; }
  .mini-actions { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip-btn {
    padding: 6px 10px; border-radius: 10px; border: 1px solid var(--border);
    background: var(--card-solid); color: var(--text); font-size: 11px; font-weight: 600; cursor: pointer;
  }
  .console-frame { background: var(--bg-elev); border: 1px solid var(--border-strong); border-radius: 20px; padding: 15px; }
  .console-head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
  .console-brand { font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 8px; }
  .live-pill { font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; background: var(--emerald-soft); color: var(--emerald); }
  .console-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
  .c-stat { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 11px; }
  .c-stat-k { font-size: 10px; color: var(--muted); text-transform: uppercase; }
  .c-stat-v { font-size: 16px; font-weight: 800; margin-top: 4px; color: #4ade80; }
  .c-stat-s { font-size: 11px; color: var(--muted); margin-top: 2px; }
  .c-row { margin-top: 10px; padding: 10px 12px; border-radius: 14px; background: var(--card); border: 1px solid var(--border); display: flex; justify-content: space-between; font-size: 12px; }
  .c-status-bar { margin-top: 12px; padding: 10px 12px; border-radius: 14px; background: var(--primary-soft); border: 1px solid var(--border-strong); text-align: center; font-size: 12px; font-weight: 700; color: #e9d5ff; }
  body.light .c-status-bar { color: var(--text); }
  .sec-head { margin-top: 28px; margin-bottom: 12px; }
  .sec-kicker { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #c084fc; }
  .sec-title {
    font-size: 20px; font-weight: 800; margin-top: 3px;
    background: linear-gradient(90deg, #e9d5ff, #4ade80);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  body.light .sec-title { background: none; -webkit-text-fill-color: var(--text); }
  .sec-sub { font-size: 13px; color: var(--muted); margin-top: 4px; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  @media (max-width: 780px) { .grid-3, .grid-2 { grid-template-columns: 1fr; } }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 16px; }
  .channel-highlight { border-color: rgba(34, 197, 94, 0.38); box-shadow: 0 18px 40px -22px rgba(34, 197, 94, 0.35); }
  .card h3, .card h4 { font-size: 15px; font-weight: 750; margin-top: 10px; color: #f8fafc; }
  body.light .card h3, body.light .card h4 { color: var(--text); }
  .card p { font-size: 13px; color: var(--muted); margin-top: 5px; }
  .step-num { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 10px; background: var(--primary-soft); color: var(--primary-hover); font-size: 12px; font-weight: 800; border: 1px solid var(--border-strong); }
  .nav-jump-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer; text-align: left; }
  .jump-arrow { font-size: 18px; color: #4ade80; font-weight: 800; }
  .device-box { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 16px; margin-bottom: 16px; }
  .device-label { font-size: 13px; font-weight: 700; display: block; }
  .device-hint { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .device-input-wrap { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .device-input { flex: 1 1 220px; padding: 10px 13px; border-radius: 12px; border: 1px solid var(--border-strong); background: var(--bg-elev); color: var(--text); font-size: 13px; }
  .attach-tag { font-size: 11px; font-weight: 700; padding: 6px 10px; border-radius: 10px; background: var(--emerald-soft); color: var(--emerald); }
  .pricing-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  @media (max-width: 780px) { .pricing-grid { grid-template-columns: 1fr; } }
  .price-card { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 18px; display: flex; flex-direction: column; justify-content: space-between; }
  .price-card.featured { border-color: #c084fc; box-shadow: var(--glow); }
  .mini-badge { font-size: 10px; font-weight: 800; padding: 3px 9px; border-radius: 999px; background: rgba(148, 163, 184, 0.14); color: #e2e8f0; }
  .badge-pop { background: var(--primary-soft); color: #e9d5ff; border: 1px solid var(--border-strong); }
  .price-card h3 { font-size: 18px; font-weight: 800; margin-top: 10px; }
  .plan-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .price-row { display: flex; align-items: baseline; gap: 8px; margin: 14px 0; }
  .price-main { font-size: 24px; font-weight: 900; color: #4ade80; }
  .price-old { font-size: 13px; color: var(--muted-2); text-decoration: line-through; }
  .feat-list { list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--muted); }
  .feat-list li { display: flex; align-items: flex-start; gap: 8px; }
  .check { color: #4ade80; font-weight: 800; }
  .card-footer-cta { margin-top: 16px; }
  .specs-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
  @media (max-width: 860px) { .specs-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .spec-item { background: var(--card); border: 1px solid var(--border); border-radius: 15px; padding: 12px; }
  .spec-k { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--muted-2); }
  .spec-v { font-size: 13px; font-weight: 800; margin-top: 4px; color: #f3e8ff; }
  body.light .spec-v { color: var(--text); }
  .notes-list { padding-left: 18px; font-size: 13px; color: var(--muted); display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { text-align: left; padding: 11px 8px; border-bottom: 1px solid var(--border); }
  th { font-size: 11px; text-transform: uppercase; color: var(--muted-2); }
  .tag-latest { margin-left: 6px; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: var(--emerald-soft); color: var(--emerald); }
  .muted-xs { font-size: 11px; color: var(--muted); }
  .table-dl { color: #4ade80; font-weight: 700; text-decoration: none; }
  .support-layout { display: grid; grid-template-columns: 1fr 1.25fr; gap: 16px; }
  @media (max-width: 780px) { .support-layout { grid-template-columns: 1fr; } }
  .admin-badge { display: flex; align-items: center; gap: 12px; }
  .avatar { width: 44px; height: 44px; flex-shrink: 0; border-radius: 14px; background: var(--primary-soft); color: #c084fc; border: 1px solid var(--border-strong); font-weight: 900; display: grid; place-items: center; }
  .faq-item { background: var(--card); border: 1px solid var(--border); border-radius: 16px; margin-bottom: 10px; overflow: hidden; }
  .faq-q { width: 100%; background: transparent; border: none; color: var(--text); padding: 15px 16px; font-size: 14px; font-weight: 700; text-align: left; display: flex; justify-content: space-between; align-items: center; gap: 10px; cursor: pointer; }
  .faq-a { display: none; padding: 0 16px 15px; font-size: 13px; color: var(--muted); }
  .faq-item.open .faq-a { display: block; }
  .faq-item.open .faq-plus { transform: rotate(45deg); }
  .faq-plus { font-size: 18px; color: #4ade80; }
  footer { border-top: 1px solid var(--border); padding: 20px 0 32px; font-size: 12px; color: var(--muted); }
  .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  .foot-links { display: flex; flex-wrap: wrap; gap: 14px; }
  .foot-links a, .foot-links button { background: none; border: none; color: var(--muted); font-size: 12px; cursor: pointer; text-decoration: none; }
  .toast { position: fixed; bottom: 20px; right: 20px; background: var(--card-solid); color: var(--text); border: 1px solid var(--border-strong); padding: 10px 15px; border-radius: 12px; font-size: 12px; font-weight: 700; opacity: 0; transform: translateY(10px); transition: all 0.22s; pointer-events: none; z-index: 50; }
  .toast.show { opacity: 1; transform: translateY(0); }
</style>
</head>
<body>
  <a class="top-ticker-link" href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener">
    <div class="ticker-track">
      <span>✦ ${escapeHtml(highlightsLine)}</span>
      <span>✦ ${escapeHtml(highlightsLine)}</span>
    </div>
  </a>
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
          <button class="icon-btn" id="theme-btn" onclick="toggleTheme()" title="Toggle Theme">☀</button>
        </div>
      </div>
      <nav class="tabs-bar" aria-label="Primary Sections">
        <button class="tab-btn active" data-tab="overview" onclick="openTab('overview')">Overview</button>
        <button class="tab-btn" data-tab="pricing" onclick="openTab('pricing')">Pricing</button>
        <button class="tab-btn" data-tab="releases" onclick="openTab('releases')">Releases &amp; Specs</button>
        <button class="tab-btn" data-tab="support" onclick="openTab('support')">Support &amp; FAQ</button>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <section id="tab-overview" class="panel active">
      <div class="hero-card">
        <div>
          <div class="pill-row">
            <span class="pill-verified">✔ OFFICIAL VERIFIED RELEASE</span>
            <span class="pill-os">ANDROID</span>
          </div>
          <h1>${escapeHtml(APP_META.brand)} ${escapeHtml(
    APP_META.version
  )} Official APK</h1>
          <div class="meta-line">${escapeHtml(
            APP_META.publisher
          )} • Updated ${escapeHtml(APP_META.updatedAt)}</div>

          <p class="hero-tagline">${escapeHtml(APP_META.tagline)}</p>
          <p class="hero-desc">${escapeHtml(APP_META.description)}</p>

          <div class="metrics-4">
            <div class="metric-box">
              <div class="metric-lbl">Release</div>
              <div class="metric-val">${escapeHtml(APP_META.version)}</div>
              <div class="metric-sub">${escapeHtml(APP_META.build)}</div>
            </div>
            <div class="metric-box">
              <div class="metric-lbl">Package Size</div>
              <div class="metric-val">${escapeHtml(APP_META.fileSize)}</div>
              <div class="metric-sub">${escapeHtml(APP_META.fileName)}</div>
            </div>
            <div class="metric-box">
              <div class="metric-lbl">Minimum OS</div>
              <div class="metric-val">${escapeHtml(APP_META.minOs)}</div>
              <div class="metric-sub">${escapeHtml(APP_META.arch)}</div>
            </div>
            <div class="metric-box">
              <div class="metric-lbl">Downloads</div>
              <div class="metric-val" id="dl-count">${downloads}</div>
              <div class="metric-sub">Device-Key Protected</div>
            </div>
          </div>

          <div class="cta-stack">
            <a class="play-install-btn" href="/download" onclick="bumpCount()">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 20.5v-17c0-.83.94-1.3 1.6-.8l14 8.5c.6.37.6 1.23 0 1.6l-14 8.5c-.66.5-1.6.03-1.6-.8z"/>
              </svg>
              <span>Install</span>
              <span class="play-install-meta">(${escapeHtml(APP_META.version)} • ${escapeHtml(APP_META.fileSize)})</span>
            </a>
            <button class="btn-outline" onclick="openTab('pricing')">View Pricing Plans →</button>
          </div>

          <div class="hash-bar">
            <div class="hash-text" id="sha-display">SHA-256: ${escapeHtml(
              APP_META.sha256
            )}</div>
            <div class="mini-actions">
              <button class="chip-btn" onclick="copySha()">Copy SHA-256</button>
              <button class="chip-btn" onclick="copyShare()">Copy Share Link</button>
            </div>
          </div>
        </div>

        <div class="console-frame">
          <div class="console-head">
            <div class="console-brand">
              <span class="step-num">${escapeHtml(APP_META.badgeText)}</span>
              <span>${escapeHtml(APP_META.brand)} Console</span>
            </div>
            <span class="live-pill">READY</span>
          </div>
          <div class="console-grid">
            <div class="c-stat">
              <div class="c-stat-k">Action Pace</div>
              <div class="c-stat-v">Configurable</div>
              <div class="c-stat-s">Safe interval presets</div>
            </div>
            <div class="c-stat">
              <div class="c-stat-k">Safety Guard</div>
              <div class="c-stat-v">Active</div>
              <div class="c-stat-s">Cooldown &amp; jitter</div>
            </div>
          </div>
          <div class="c-row">
            <span>Target Apps</span>
            <strong>TikTok &amp; TikTok Lite</strong>
          </div>
          <div class="c-row">
            <span>License Binding</span>
            <strong>1 Device Lock</strong>
          </div>
          <div class="c-status-bar">
            Workflow Engine • Tap to Start / Pause
          </div>
        </div>
      </div>

      <div class="sec-head">
        <div class="sec-kicker">01 / Workflow Preview</div>
        <h2 class="sec-title">Engineered for Speed, Control &amp; Account Safety</h2>
        <p class="sec-sub">Clean automation controls, flexible license passes, and device-locked activation.</p>
      </div>
      <div class="grid-3">
        <div class="card">
          <span class="step-num">01</span>
          <h3>Smart Automation Console</h3>
          <p>Start or pause workflows quickly with configurable intervals, cooldown protection, and clear run status.</p>
        </div>
        <div class="card">
          <span class="step-num">02</span>
          <h3>Flexible Keys &amp; Plans</h3>
          <p>Start with the starter option or unlock 7-Day or 30-Day Pro keys directly via WhatsApp.</p>
        </div>
        <div class="card channel-highlight">
          <span class="step-num">03</span>
          <h3>ShanFlow Updates Channel</h3>
          <p>Latest updates, offers, aur new builds ke liye hamara WhatsApp channel follow karein.</p>
          <a class="btn-emerald-cta" href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener">
            Follow ShanFlow Updates Channel →
          </a>
        </div>
      </div>

      <div class="sec-head">
        <div class="sec-kicker">02 / Quick Navigation</div>
        <h2 class="sec-title">Explore Plans, Specs &amp; Setup Guide</h2>
      </div>
      <div class="grid-2">
        <div class="card nav-jump-card" onclick="openTab('pricing')">
          <div>
            <div class="sec-kicker">Licensing</div>
            <h4>Compare 7-Day &amp; 30-Day Pro Keys</h4>
            <p>Attach your optional Device ID and order on WhatsApp in seconds.</p>
          </div>
          <span class="jump-arrow">→</span>
        </div>
        <div class="card nav-jump-card" onclick="openTab('releases')">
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
      <div class="sec-kicker">Official Licensing</div>
      <h2 class="sec-title">Simple, Transparent Plans</h2>
      <p class="sec-sub">Each license key activates on 1 Android device for TikTok &amp; TikTok Lite automation.</p>

      <div class="device-box" style="margin-top: 16px;">
        <label class="device-label" for="device-id-input">Link Your ${escapeHtml(
          APP_META.brand
        )} Device ID (Optional)</label>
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

      <div class="pricing-grid">
        ${planCardsHtml}
      </div>

      <div class="grid-3" style="margin-top: 16px;">
        <div class="card">
          <h4>Hardware-Bound Keys</h4>
          <p>Keys lock to a single device ID to prevent unauthorized sharing.</p>
        </div>
        <div class="card">
          <h4>Fast WhatsApp Orders</h4>
          <p>Pre-filled order messages make requesting keys quick and clear.</p>
        </div>
        <div class="card">
          <h4>Device Reset Support</h4>
          <p>Upgrading or resetting your phone? Contact support to unbind your key.</p>
        </div>
      </div>
    </section>

    <section id="tab-releases" class="panel">
      <div class="sec-kicker">Setup, Specifications &amp; Builds</div>
      <h2 class="sec-title">Quick Install &amp; Release Notes</h2>
      <p class="sec-sub">Follow the 3 steps below to install, enable permissions, and activate your license.</p>

      <div class="grid-3" style="margin-top: 16px;">
        <div class="card">
          <span class="step-num">01</span>
          <h3>Download Official APK</h3>
          <p>Download <strong>${escapeHtml(
            APP_META.fileName
          )}</strong> (${escapeHtml(APP_META.fileSize)}) and allow install from browser.</p>
        </div>
        <div class="card">
          <span class="step-num">02</span>
          <h3>Enable Permissions</h3>
          <p>Grant Accessibility &amp; Overlay permissions in Android settings so workflows can run.</p>
        </div>
        <div class="card">
          <span class="step-num">03</span>
          <h3>Verify License Key</h3>
          <p>Open ${escapeHtml(
            APP_META.brand
          )}, enter your license key, and start automating safely.</p>
        </div>
      </div>

      <div class="specs-5">
        <div class="spec-item">
          <div class="spec-k">Operating System</div>
          <div class="spec-v">${escapeHtml(APP_META.minOs)}</div>
        </div>
        <div class="spec-item">
          <div class="spec-k">Memory (RAM)</div>
          <div class="spec-v">${escapeHtml(APP_META.ramReq)}</div>
        </div>
        <div class="spec-item">
          <div class="spec-k">Disk Space</div>
          <div class="spec-v">${escapeHtml(APP_META.storageReq)}</div>
        </div>
        <div class="spec-item">
          <div class="spec-k">Permissions</div>
          <div class="spec-v">${escapeHtml(APP_META.permissionsReq)}</div>
        </div>
        <div class="spec-item">
          <div class="spec-k">Key Security</div>
          <div class="spec-v">${escapeHtml(APP_META.securitySpec)}</div>
        </div>
      </div>

      <div class="grid-2" style="margin-top: 16px;">
        <div class="card">
          <div class="sec-kicker">Changelog</div>
          <h3>What's New in ${escapeHtml(latestRelease.version)}</h3>
          <div class="muted-xs">Released ${escapeHtml(latestRelease.date)}</div>
          <ul class="notes-list">${latestNotesHtml}</ul>
        </div>
        <div class="card">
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
      </div>
    </section>

    <section id="tab-support" class="panel">
      <div class="sec-kicker">Official Help Center</div>
      <h2 class="sec-title">Customer Support &amp; FAQ</h2>
      <p class="sec-sub">Reach out for license activation, renewals, or device resets.</p>

      <div class="support-layout" style="margin-top: 16px;">
        <div class="card channel-highlight">
          <div class="admin-badge">
            <div class="avatar">${escapeHtml(APP_META.badgeText)}</div>
            <div>
              <h3 style="margin-top:0;">${escapeHtml(APP_META.publisher)}</h3>
              <div class="muted-xs">Official License &amp; Support • ${escapeHtml(
                APP_META.supportHours
              )}</div>
            </div>
          </div>
          <p style="margin-top:12px;">
            Send your selected plan and Device ID on WhatsApp for quick assistance with key activation or transfers.
          </p>
          <a
            class="btn-primary full-w"
            style="margin-top: 16px;"
            href="${buildWaUrl(
              `Hello ${APP_META.brand} Support, I need help with ShanFlow.`
            )}"
            target="_blank"
            rel="noopener"
          >
            Chat on WhatsApp (+${escapeHtml(APP_META.whatsappNumber)})
          </a>
          <a
            class="btn-emerald-cta"
            href="${escapeHtml(WHATSAPP_CHANNEL_URL)}"
            target="_blank"
            rel="noopener"
          >
            Follow ShanFlow Updates Channel →
          </a>
        </div>

        <div>
          <div class="faq-item open">
            <button class="faq-q" onclick="toggleFaq(this)">
              <span>How do I activate my ${escapeHtml(APP_META.brand)} license?</span>
              <span class="faq-plus">+</span>
            </button>
            <div class="faq-a">
              Install the APK, open ${escapeHtml(
                APP_META.brand
              )}, copy your Device ID, and request a key on the Pricing tab. Once activated, enter your key inside the app.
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
              ${escapeHtml(
                APP_META.brand
              )} is designed for Android 8.0+ devices and supports both TikTok and TikTok Lite workflows.
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap foot-inner">
      <div>© ${new Date().getFullYear()} ${escapeHtml(
    APP_META.brand
  )} by ${escapeHtml(APP_META.publisher)}. All rights reserved.</div>
      <div class="foot-links">
        <button onclick="openTab('overview')">Overview</button>
        <button onclick="openTab('pricing')">Pricing</button>
        <button onclick="openTab('releases')">Releases &amp; Specs</button>
        <button onclick="openTab('support')">Support &amp; FAQ</button>
        <a href="${escapeHtml(WHATSAPP_CHANNEL_URL)}" target="_blank" rel="noopener">Updates Channel</a>
        <a href="/config.json" target="_blank" rel="noopener">Config JSON</a>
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
      if (item) item.classList.toggle('open');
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
