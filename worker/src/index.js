const ALLOWED_CATEGORIES = new Set(["Đời thường", "Hành trình", "Con người", "Thiên nhiên"]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Delete-Password, X-Admin-Password"
};

function requireSecretPassword(request, env) {
  const provided =
    request.headers.get("X-Admin-Password") ||
    request.headers.get("X-Delete-Password") ||
    "";
  if (!env.DELETE_PASSWORD || provided !== env.DELETE_PASSWORD) {
    return jsonResponse({ error: "Mật khẩu không đúng." }, 403);
  }
  return null;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}

function formatToday() {
  const now = new Date();
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = now.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeImageUrl(value) {
  const raw = String(value || "").trim();
  if (/^https?:\/\//i.test(raw) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(raw)) {
    return raw;
  }
  return "https://picsum.photos/seed/fallback/160/112";
}

function renderDashboardHtml(stories, dbError = "") {
  const rows = stories
    .map((story) => {
      const snippet = String(story.content || "").trim().slice(0, 90);
      const ellipsis = String(story.content || "").trim().length > 90 ? "..." : "";
      return `
        <tr>
          <td class="mono">#${escapeHtml(story.id)}</td>
          <td><img class="thumb" src="${escapeHtml(safeImageUrl(story.image))}" alt="${escapeHtml(story.title)}" loading="lazy" /></td>
          <td>
            <div class="story-title">${escapeHtml(story.title)}</div>
            <div class="story-snippet">${escapeHtml(snippet + ellipsis)}</div>
          </td>
          <td><span class="badge">${escapeHtml(story.category)}</span></td>
          <td>${escapeHtml(story.author)}</td>
          <td>${escapeHtml(story.province || story.location)}</td>
          <td class="mono">${escapeHtml(story.date)}</td>
          <td><button class="btn btn-danger" onclick="deleteStory(${Number(story.id)})">Xóa</button></td>
        </tr>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kể Bằng Ảnh — Backend Dashboard (Cloudflare D1)</title>
  <style>
    :root {
      --bg: #0b1020;
      --panel: #131a2e;
      --border: #253052;
      --text: #e8ecf7;
      --muted: #98a4c7;
      --accent: #f59e0b;
      --green: #22c55e;
      --red: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    .wrap {
      max-width: 1120px;
      margin: 0 auto;
      padding: 28px 20px 56px;
    }
    .topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 24px;
    }
    h1 {
      margin: 0 0 4px;
      font-size: 24px;
    }
    .subtitle {
      color: var(--muted);
      font-size: 14px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--panel);
      color: var(--text);
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { border-color: var(--accent); }
    .btn-danger {
      padding: 6px 10px;
      font-size: 12px;
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.35);
      background: rgba(239, 68, 68, 0.12);
    }
    .btn-danger:hover { border-color: var(--red); background: rgba(239, 68, 68, 0.24); }
    .btn-primary {
      background: var(--accent);
      color: #111827;
      border-color: var(--accent);
    }
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      background: rgba(34, 197, 94, 0.14);
      color: #86efac;
      border: 1px solid rgba(34, 197, 94, 0.35);
    }
    .status-pill.error {
      background: rgba(239, 68, 68, 0.14);
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.35);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: currentColor;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
      margin-bottom: 24px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px 18px;
    }
    .card-label {
      color: var(--muted);
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin-bottom: 6px;
    }
    .card-value {
      font-size: 22px;
      font-weight: 700;
    }
    .card-value.mono {
      font-size: 15px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      word-break: break-all;
    }
    .table-wrap {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow-x: auto;
      margin-bottom: 24px;
    }
    .table-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 18px;
      border-bottom: 1px solid var(--border);
    }
    .table-head h2 {
      margin: 0;
      font-size: 16px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      min-width: 760px;
    }
    th, td {
      text-align: left;
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
      font-size: 14px;
    }
    th {
      color: var(--muted);
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    tr:last-child td { border-bottom: none; }
    .thumb {
      width: 72px;
      height: 50px;
      object-fit: cover;
      border-radius: 8px;
      background: #1e293b;
      display: block;
    }
    .story-title {
      font-weight: 600;
      margin-bottom: 4px;
    }
    .story-snippet {
      color: var(--muted);
      font-size: 13px;
    }
    .badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 12px;
      background: rgba(245, 158, 11, 0.15);
      color: #fcd34d;
      border: 1px solid rgba(245, 158, 11, 0.3);
      white-space: nowrap;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      color: var(--muted);
      white-space: nowrap;
    }
    .api-box pre {
      margin: 12px 0 0;
      padding: 14px;
      background: #070b16;
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow-x: auto;
      font-size: 12px;
      color: #cbd5e1;
      max-height: 260px;
    }
    .empty {
      padding: 28px;
      text-align: center;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <div>
        <h1>Kể Bằng Ảnh — Backend Dashboard</h1>
        <div class="subtitle">Cloudflare Workers + D1 SQLite (Free Tier)</div>
      </div>
      <div class="actions">
        <span class="status-pill ${dbError ? "error" : ""}">
          <span class="dot"></span>
          ${dbError ? "Lỗi kết nối D1" : "D1 Đã kết nối"}
        </span>
        <a class="btn" href="/api/stories" target="_blank" rel="noopener">Xem JSON (/api/stories)</a>
        <a class="btn btn-primary" href="https://aum-songnd.github.io/" target="_blank" rel="noopener">Mở trang GitHub Pages</a>
      </div>
    </div>

    <div class="stats">
      <div class="card">
        <div class="card-label">Tổng số câu chuyện</div>
        <div class="card-value">${stories.length}</div>
      </div>
      <div class="card">
        <div class="card-label">Database</div>
        <div class="card-value mono">fl-me-db (Cloudflare D1)</div>
      </div>
      <div class="card">
        <div class="card-label">API Endpoints</div>
        <div class="card-value mono">GET / POST /api/stories</div>
      </div>
    </div>

    <div class="table-wrap">
      <div class="table-head">
        <h2>Dữ liệu trong bảng stories</h2>
        <button class="btn" onclick="location.reload()">Làm mới</button>
      </div>
      ${
        dbError
          ? `<div class="empty">${escapeHtml(dbError)}</div>`
          : stories.length === 0
            ? `<div class="empty">Chưa có câu chuyện nào trong D1.</div>`
            : `<table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Ảnh</th>
                    <th>Câu chuyện</th>
                    <th>Chủ đề</th>
                    <th>Tác giả</th>
                    <th>Địa điểm</th>
                    <th>Ngày</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>`
      }
    </div>

    <div class="card api-box">
      <div class="actions" style="justify-content: space-between;">
        <div>
          <strong>Kiểm tra nhanh API</strong>
          <div class="subtitle">Gọi trực tiếp <code>GET /api/stories</code> từ Worker</div>
        </div>
        <button class="btn" id="testApiBtn">Test GET /api/stories</button>
      </div>
      <pre id="apiOutput">Bấm "Test GET /api/stories" để xem phản hồi JSON thực tế...</pre>
    </div>
  </div>

  <script>
    document.getElementById("testApiBtn").addEventListener("click", async () => {
      const out = document.getElementById("apiOutput");
      out.textContent = "Đang tải...";
      try {
        const res = await fetch("/api/stories");
        const data = await res.json();
        out.textContent = JSON.stringify(data, null, 2);
      } catch (err) {
        out.textContent = "Lỗi: " + err.message;
      }
    });

    async function deleteStory(id) {
      const password = prompt("Nhập mật khẩu để xóa bài viết #" + id + ":");
      if (password === null) return;
      try {
        const res = await fetch("/api/stories/" + id, {
          method: "DELETE",
          headers: { "X-Delete-Password": password }
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          alert(data.error || "Không thể xóa bài viết.");
          return;
        }
        location.reload();
      } catch (err) {
        alert("Lỗi kết nối: " + err.message);
      }
    }
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    if ((url.pathname === "/" || url.pathname === "") && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          "SELECT id, title, category, location, province, lat, lng, author, date, image, content FROM stories ORDER BY created_at DESC, id DESC LIMIT 100"
        ).all();
        return new Response(renderDashboardHtml(results), {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8"
          }
        });
      } catch (err) {
        return new Response(renderDashboardHtml([], "Không thể đọc dữ liệu từ D1."), {
          status: 500,
          headers: {
            "Content-Type": "text/html; charset=utf-8"
          }
        });
      }
    }

function isValidImageString(raw) {
  return /^https?:\/\//i.test(raw) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(raw);
}

function normalizeStoryRow(row) {
  if (!row) return row;
  let parsedImages = [];
  try {
    const arr = JSON.parse(row.images || "[]");
    if (Array.isArray(arr)) {
      parsedImages = arr.filter((x) => typeof x === "string" && isValidImageString(x));
    }
  } catch {
    parsedImages = [];
  }
  if (!parsedImages.length && row.image) {
    parsedImages = [row.image];
  }
  return {
    ...row,
    images: parsedImages
  };
}

    if (url.pathname === "/api/stories" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          "SELECT id, title, category, location, province, lat, lng, author, date, image, images, content FROM stories ORDER BY created_at DESC, id DESC LIMIT 100"
        ).all();
        return jsonResponse({ stories: results.map(normalizeStoryRow) });
      } catch (err) {
        return jsonResponse({ error: "Không thể tải danh sách câu chuyện" }, 500);
      }
    }

    if (url.pathname === "/api/stories" && request.method === "POST") {
      try {
        const authErr = requireSecretPassword(request, env);
        if (authErr) return authErr;

        const body = await request.json();
        const title = String(body.title || "").trim().slice(0, 140);
        const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : "Đời thường";
        const province = String(body.province || "").trim().slice(0, 80);
        const location = String(body.location || province || "Việt Nam").trim().slice(0, 80) || "Việt Nam";
        const latNum = Number(body.lat);
        const lngNum = Number(body.lng);
        const lat = Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : null;
        const lng = Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : null;
        const author = String(body.author || "").trim().slice(0, 60);
        const content = String(body.content || "").trim().slice(0, 4000);
        const rawImagesInput = Array.isArray(body.images) ? body.images : [];
        const rawImage = String(body.image || "").trim();
        const candidateImages = [
          ...rawImagesInput.map((x) => String(x || "").trim()).filter(Boolean),
          ...(rawImage ? [rawImage] : [])
        ];
        const uniqueImages = [...new Set(candidateImages)].slice(0, 10);

        for (const img of uniqueImages) {
          if (!isValidImageString(img)) {
            return jsonResponse({ error: "Định dạng ảnh không hợp lệ (chỉ hỗ trợ link http/https hoặc ảnh tải lên)." }, 400);
          }
        }
        const totalSize = uniqueImages.reduce((acc, s) => acc + s.length, 0);
        if (totalSize > 900000) {
          return jsonResponse({ error: "Tổng dung lượng các ảnh quá lớn. Vui lòng giảm số lượng ảnh." }, 413);
        }

        const image = uniqueImages[0] || `https://picsum.photos/seed/story-${Date.now()}/800/560`;
        const imagesJson = JSON.stringify(uniqueImages.length ? uniqueImages : [image]);
        const rawDate = String(body.date || "").trim();
        let date = formatToday();
        const isoMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const vnMatch = rawDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (isoMatch) {
          date = `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
        } else if (vnMatch) {
          date = rawDate;
        }

        if (!title || !content) {
          return jsonResponse({ error: "Vui lòng nhập đầy đủ tiêu đề và nội dung." }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO stories (title, category, location, province, lat, lng, author, date, image, images, content) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, title, category, location, province, lat, lng, author, date, image, images, content"
        )
          .bind(title, category, location, province, lat, lng, author, date, image, imagesJson, content)
          .first();

        return jsonResponse({ story: normalizeStoryRow(result) }, 201);
      } catch (err) {
        return jsonResponse({ error: "Dữ liệu gửi lên không hợp lệ" }, 400);
      }
    }

    const itemMatch = url.pathname.match(/^\/api\/stories\/(\d+)$/);
    if (itemMatch && request.method === "PUT") {
      try {
        const authErr = requireSecretPassword(request, env);
        if (authErr) return authErr;

        const id = Number(itemMatch[1]);
        const body = await request.json();
        const title = String(body.title || "").trim().slice(0, 140);
        const province = String(body.province || "").trim().slice(0, 80);
        const location = String(body.location || province || "Việt Nam").trim().slice(0, 80) || "Việt Nam";
        const latNum = Number(body.lat);
        const lngNum = Number(body.lng);
        const lat = Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : null;
        const lng = Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : null;
        const content = String(body.content || "").trim().slice(0, 4000);

        if (!title || !content) {
          return jsonResponse({ error: "Vui lòng nhập đầy đủ tiêu đề và nội dung." }, 400);
        }

        const rawImagesInput = Array.isArray(body.images) ? body.images : [];
        const rawImage = String(body.image || "").trim();
        const candidateImages = [
          ...rawImagesInput.map((x) => String(x || "").trim()).filter(Boolean),
          ...(rawImage ? [rawImage] : [])
        ];
        const uniqueImages = [...new Set(candidateImages)].slice(0, 10);

        for (const img of uniqueImages) {
          if (!isValidImageString(img)) {
            return jsonResponse({ error: "Định dạng ảnh không hợp lệ." }, 400);
          }
        }
        const totalSize = uniqueImages.reduce((acc, s) => acc + s.length, 0);
        if (totalSize > 900000) {
          return jsonResponse({ error: "Tổng dung lượng các ảnh quá lớn. Vui lòng giảm số lượng ảnh." }, 413);
        }

        const image = uniqueImages[0] || `https://picsum.photos/seed/story-${Date.now()}/800/560`;
        const imagesJson = JSON.stringify(uniqueImages.length ? uniqueImages : [image]);

        const rawDate = String(body.date || "").trim();
        let date = formatToday();
        const isoMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const vnMatch = rawDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (isoMatch) {
          date = `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
        } else if (vnMatch) {
          date = rawDate;
        }

        const result = await env.DB.prepare(
          "UPDATE stories SET title = ?, location = ?, province = ?, lat = ?, lng = ?, date = ?, image = ?, images = ?, content = ? WHERE id = ? RETURNING id, title, category, location, province, lat, lng, author, date, image, images, content"
        )
          .bind(title, location, province, lat, lng, date, image, imagesJson, content, id)
          .first();

        if (!result) {
          return jsonResponse({ error: "Không tìm thấy bài viết để cập nhật" }, 404);
        }
        return jsonResponse({ story: normalizeStoryRow(result) });
      } catch (err) {
        return jsonResponse({ error: "Không thể cập nhật bài viết" }, 500);
      }
    }

    if (itemMatch && request.method === "DELETE") {
      try {
        const authErr = requireSecretPassword(request, env);
        if (authErr) return authErr;

        const id = Number(itemMatch[1]);
        const result = await env.DB.prepare("DELETE FROM stories WHERE id = ?")
          .bind(id)
          .run();
        if (!result.meta?.changes) {
          return jsonResponse({ error: "Không tìm thấy câu chuyện để xóa" }, 404);
        }
        return jsonResponse({ deleted: true, id });
      } catch (err) {
        return jsonResponse({ error: "Không thể xóa câu chuyện" }, 500);
      }
    }

    return jsonResponse({ error: "Not found" }, 404);
  }
};
