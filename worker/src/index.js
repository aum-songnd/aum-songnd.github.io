const ALLOWED_CATEGORIES = new Set(["Đời thường", "Hành trình", "Con người", "Thiên nhiên"]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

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

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/stories" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          "SELECT id, title, category, location, author, date, image, content FROM stories ORDER BY created_at DESC, id DESC LIMIT 100"
        ).all();
        return jsonResponse({ stories: results });
      } catch (err) {
        return jsonResponse({ error: "Không thể tải danh sách câu chuyện" }, 500);
      }
    }

    if (url.pathname === "/api/stories" && request.method === "POST") {
      try {
        const body = await request.json();
        const title = String(body.title || "").trim().slice(0, 140);
        const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : "Đời thường";
        const location = String(body.location || "Việt Nam").trim().slice(0, 80) || "Việt Nam";
        const author = String(body.author || "").trim().slice(0, 60);
        const content = String(body.content || "").trim().slice(0, 4000);
        const rawImage = String(body.image || "").trim();

        if (!title || !author || !content) {
          return jsonResponse({ error: "Vui lòng nhập đầy đủ tiêu đề, tác giả và nội dung." }, 400);
        }

        const image =
          rawImage && /^https?:\/\//i.test(rawImage)
            ? rawImage
            : `https://picsum.photos/seed/story-${Date.now()}/800/560`;
        const date = formatToday();

        const result = await env.DB.prepare(
          "INSERT INTO stories (title, category, location, author, date, image, content) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id, title, category, location, author, date, image, content"
        )
          .bind(title, category, location, author, date, image, content)
          .first();

        return jsonResponse({ story: result }, 201);
      } catch (err) {
        return jsonResponse({ error: "Dữ liệu gửi lên không hợp lệ" }, 400);
      }
    }

    return jsonResponse({ error: "Not found" }, 404);
  }
};
