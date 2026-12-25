(() => {
  // Dán URL Cloudflare Worker sau khi deploy (ví dụ: "https://fl-me-api.ten-cua-ban.workers.dev")
  // Để trống "" nếu muốn chạy tạm bằng dữ liệu mẫu + localStorage.
  const API_URL = "https://fl-me-api.nsong568.workers.dev";

  const DEFAULT_STORIES = [
    {
      id: "1",
      title: "Chuyến tàu sớm qua đèo Hải Vân",
      category: "Hành trình",
      location: "Huế – Đà Nẵng",
      author: "Minh Anh",
      date: "12/12/2026",
      image: "https://picsum.photos/seed/train-coast/800/560",
      content:
        "5 giờ sáng, toa tàu còn ngái ngủ bỗng bừng tỉnh khi ánh nắng đầu tiên chạm vào mặt biển. Qua ô cửa kính mở hé, gió biển mang theo vị mặn và tiếng sóng vỗ rì rào dưới chân núi.\n\nKhoảnh khắc đoàn tàu uốn lượn quanh triền đèo khiến ai cũng lặng im ngắm nhìn, quên cả việc giơ điện thoại lên chụp vội."
    },
    {
      id: "2",
      title: "Góc cà phê quen sau cơn mưa rào",
      category: "Đời thường",
      location: "Hà Nội",
      author: "Hoàng Nam",
      date: "08/12/2026",
      image: "https://picsum.photos/seed/rainy-cafe/800/560",
      content:
        "Cơn mưa bất chợt làm cả con phố chậm lại. Ngồi bên hiên quán nhỏ, nghe tiếng nước rơi trên mái tôn và mùi đất ẩm quyện với hương cà phê rang.\n\nĐôi khi một buổi chiều bị kẹt mưa lại là món quà để mình có cớ nghỉ ngơi và đọc nốt vài chương sách còn dang dở."
    },
    {
      id: "3",
      title: "Nụ cười ở phiên chợ vùng cao",
      category: "Con người",
      location: "Hà Giang",
      author: "Thu Hà",
      date: "02/12/2026",
      image: "https://picsum.photos/seed/mountain-market/800/560",
      content:
        "Sương sớm vẫn còn giăng kín lối đi nhưng phiên chợ đã rộn ràng tiếng nói cười. Những gùi rau tươi, sắc áo thổ cẩm rực rỡ làm ấm cả một góc núi.\n\nBà cụ bán mật ong dúi vào tay tôi quả táo mèo nhỏ, bảo ăn cho đỡ lạnh rồi cười hiền hậu."
    },
    {
      id: "4",
      title: "Rừng thông trong sương mù buổi sáng",
      category: "Thiên nhiên",
      location: "Đà Lạt",
      author: "Quốc Bảo",
      date: "27/11/2026",
      image: "https://picsum.photos/seed/pine-mist/800/560",
      content:
        "6 giờ sáng trên đồi thông, từng tia nắng xuyên qua màn sương dày đặc tạo thành những vệt sáng kỳ ảo. Không khí se lạnh khiến hơi thở cũng hóa thành làn khói mỏng.\n\nĐứng giữa rừng cây yên tĩnh, mọi ồn ào của thành phố dường như lùi lại phía sau."
    },
    {
      id: "5",
      title: "Đèn lồng phố cổ khi hoàng hôn buông",
      category: "Hành trình",
      location: "Hội An",
      author: "Lan Phương",
      date: "20/11/2026",
      image: "https://picsum.photos/seed/lantern-evening/800/560",
      content:
        "Khi bầu trời chuyển sang màu xanh thẫm, hàng trăm chiếc đèn lồng bắt đầu tỏa sáng dọc bờ sông Hoài. Ánh đèn phản chiếu xuống mặt nước lấp lánh như dải ngân hà thu nhỏ.\n\nMỗi bước chân trên nền gạch cũ đều mang cảm giác bình yên đến lạ."
    },
    {
      id: "6",
      title: "Bữa cơm chiều bên hiên nhà",
      category: "Đời thường",
      location: "Bến Tre",
      author: "Tuấn Kiệt",
      date: "14/11/2026",
      image: "https://picsum.photos/seed/countryside-sunset/800/560",
      content:
        "Trở về quê sau nhiều tháng bận rộn, điều khiến mình nhớ nhất vẫn là mâm cơm giản dị dưới rặng dừa xanh. Tiếng gió thổi xào xạc hòa cùng câu chuyện hỏi thăm rôm rả.\n\nHóa ra hạnh phúc đôi khi chỉ nằm gọn trong một bữa cơm đủ mặt người thân."
    }
  ];

  const STORAGE_KEY = "ke_bang_anh_stories_v1";
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const themeIcon = themeToggle?.querySelector(".theme-icon");
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  const yearEl = document.getElementById("year");
  const storiesGrid = document.getElementById("storiesGrid");
  const storyCountEl = document.getElementById("storyCount");
  const filterButtons = document.querySelectorAll(".filter-btn");
  const storyForm = document.getElementById("storyForm");
  const formStatus = document.getElementById("formStatus");

  const modal = document.getElementById("storyModal");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalClose = document.getElementById("modalClose");
  const modalImage = document.getElementById("modalImage");
  const modalCategory = document.getElementById("modalCategory");
  const modalInfo = document.getElementById("modalInfo");
  const modalTitle = document.getElementById("modalTitle");
  const modalText = document.getElementById("modalText");
  const modalAuthor = document.getElementById("modalAuthor");
  const modalDeleteBtn = document.getElementById("modalDeleteBtn");
  const searchInput = document.getElementById("searchInput");
  const storyImageFile = document.getElementById("storyImageFile");
  const imagePreviewWrap = document.getElementById("imagePreviewWrap");
  const imagePreview = document.getElementById("imagePreview");
  const clearImageBtn = document.getElementById("clearImageBtn");

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Theme
  const applyTheme = (theme) => {
    root.setAttribute("data-theme", theme);
    if (themeIcon) {
      themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    }
  };

  const savedTheme = localStorage.getItem("theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

  themeToggle?.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("theme", next);
  });

  menuToggle?.addEventListener("click", () => {
    navLinks?.classList.toggle("open");
  });

  navLinks?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => navLinks.classList.remove("open"));
  });

  // Stories State
  const loadLocalStories = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [...DEFAULT_STORIES];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_STORIES];
    } catch {
      return [...DEFAULT_STORIES];
    }
  };

  let stories = loadLocalStories();
  let activeFilter = "all";
  let searchQuery = "";
  let uploadedImageDataUrl = "";
  let imageCompressionPromise = null;
  let currentModalStory = null;

  const compressImageFile = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không thể đọc file ảnh."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("File không phải định dạng ảnh hợp lệ."));
        img.onload = () => {
          const maxWidth = 1000;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh."));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let dataUrl = canvas.toDataURL("image/webp", 0.78);
          if (!dataUrl.startsWith("data:image/webp")) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          }
          resolve(dataUrl);
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });

  const clearUploadedImage = () => {
    uploadedImageDataUrl = "";
    imageCompressionPromise = null;
    if (storyImageFile) storyImageFile.value = "";
    if (imagePreview) imagePreview.src = "";
    if (imagePreviewWrap) imagePreviewWrap.hidden = true;
  };

  storyImageFile?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      clearUploadedImage();
      return;
    }
    try {
      if (formStatus) formStatus.textContent = "Đang nén ảnh...";
      imageCompressionPromise = compressImageFile(file);
      const compressed = await imageCompressionPromise;
      uploadedImageDataUrl = compressed;
      if (imagePreview) imagePreview.src = compressed;
      if (imagePreviewWrap) imagePreviewWrap.hidden = false;
      if (formStatus) formStatus.textContent = "Ảnh đã sẵn sàng để đăng.";
    } catch (err) {
      clearUploadedImage();
      if (formStatus) formStatus.textContent = err.message || "Không thể xử lý ảnh.";
    } finally {
      imageCompressionPromise = null;
    }
  });

  clearImageBtn?.addEventListener("click", () => {
    clearUploadedImage();
    if (formStatus) formStatus.textContent = "";
  });

  const createExcerpt = (text) => {
    const clean = text.replace(/\s+/g, " ").trim();
    return clean.length > 105 ? `${clean.slice(0, 105)}...` : clean;
  };

  const openModal = (story) => {
    if (!modal) return;
    currentModalStory = story;
    modalImage.src = story.image;
    modalImage.alt = story.title;
    modalCategory.textContent = story.category;
    modalInfo.textContent = `${story.location || "Việt Nam"} · ${story.date}`;
    modalTitle.textContent = story.title;
    modalText.textContent = story.content;
    modalAuthor.textContent = `Ghi lại bởi ${story.author}`;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  };

  const closeModal = () => {
    if (!modal) return;
    currentModalStory = null;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };

  modalClose?.addEventListener("click", closeModal);
  modalBackdrop?.addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.hidden) {
      closeModal();
    }
  });

  const renderStories = () => {
    if (!storiesGrid) return;
    if (storyCountEl) {
      storyCountEl.textContent = String(stories.length);
    }

    const byCategory =
      activeFilter === "all"
        ? stories
        : stories.filter((s) => s.category === activeFilter);

    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? byCategory.filter((s) =>
          [s.title, s.author, s.location, s.content, s.category]
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
      : byCategory;

    storiesGrid.innerHTML = "";
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.style.gridColumn = "1 / -1";
      empty.style.textAlign = "center";
      empty.style.color = "var(--text-muted)";
      empty.textContent = "Không tìm thấy câu chuyện phù hợp.";
      storiesGrid.appendChild(empty);
      return;
    }
    filtered.forEach((story) => {
      const card = document.createElement("article");
      card.className = "story-card";
      card.tabIndex = 0;

      const img = document.createElement("img");
      img.className = "story-thumb";
      img.src = story.image;
      img.alt = story.title;
      img.loading = "lazy";

      const body = document.createElement("div");
      body.className = "story-body";

      const metaTop = document.createElement("div");
      metaTop.className = "story-meta-top";

      const tag = document.createElement("span");
      tag.className = "story-tag";
      tag.textContent = story.category;

      const loc = document.createElement("span");
      loc.textContent = story.location || "Việt Nam";
      metaTop.append(tag, loc);

      const title = document.createElement("h3");
      title.textContent = story.title;

      const excerpt = document.createElement("p");
      excerpt.className = "story-excerpt";
      excerpt.textContent = createExcerpt(story.content);

      const footer = document.createElement("div");
      footer.className = "story-footer";

      const author = document.createElement("span");
      author.textContent = `${story.author} · ${story.date}`;

      const readMore = document.createElement("span");
      readMore.className = "read-more";
      readMore.textContent = "Đọc tiếp →";
      footer.append(author, readMore);

      body.append(metaTop, title, excerpt, footer);
      card.append(img, body);

      card.addEventListener("click", () => openModal(story));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openModal(story);
        }
      });

      storiesGrid.appendChild(card);
    });
  };

  const fetchRemoteStories = async () => {
    if (!API_URL) return;
    try {
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/api/stories`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.stories) && data.stories.length) {
        stories = data.stories;
        renderStories();
      }
    } catch {
      // Giữ lại dữ liệu cục bộ nếu không kết nối được API
    }
  };

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.dataset.filter || "all";
      renderStories();
    });
  });

  searchInput?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    renderStories();
  });

  modalDeleteBtn?.addEventListener("click", async () => {
    if (!currentModalStory) return;
    const target = currentModalStory;
    if (!confirm(`Bạn chắc chắn muốn xóa câu chuyện "${target.title}"?`)) return;

    modalDeleteBtn.disabled = true;
    try {
      if (API_URL) {
        const res = await fetch(`${API_URL.replace(/\/$/, "")}/api/stories/${encodeURIComponent(target.id)}`, {
          method: "DELETE"
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Không thể xóa câu chuyện.");
        }
      }
      stories = stories.filter((s) => String(s.id) !== String(target.id));
      if (!API_URL) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
      }
      closeModal();
      renderStories();
    } catch (err) {
      alert(err.message || "Có lỗi khi xóa câu chuyện.");
    } finally {
      modalDeleteBtn.disabled = false;
    }
  });

  storyForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("storyTitle")?.value.trim();
    const category = document.getElementById("storyCategory")?.value || "Đời thường";
    const author = document.getElementById("storyAuthor")?.value.trim();
    const location = document.getElementById("storyLocation")?.value.trim() || "Việt Nam";
    const content = document.getElementById("storyContent")?.value.trim();

    if (!title || !author || !content) return;

    const submitBtn = storyForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    if (formStatus) formStatus.textContent = "Đang lưu câu chuyện...";

    try {
      if (imageCompressionPromise) {
        await imageCompressionPromise;
      }

      const imageUrlValue = document.getElementById("storyImage")?.value.trim() || "";
      if (storyImageFile?.files?.length && !uploadedImageDataUrl) {
        throw new Error("Ảnh bạn chọn chưa xử lý xong hoặc không hợp lệ. Vui lòng chọn lại ảnh.");
      }
      if (!uploadedImageDataUrl && imageUrlValue && !/^https?:\/\//i.test(imageUrlValue)) {
        throw new Error("Link ảnh phải bắt đầu bằng http:// hoặc https://");
      }
      const imageInput = uploadedImageDataUrl || imageUrlValue;

      let createdStory = null;

      if (API_URL) {
        const res = await fetch(`${API_URL.replace(/\/$/, "")}/api/stories`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            category,
            author,
            location,
            image: imageInput,
            content
          })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Không thể lưu câu chuyện lên máy chủ.");
        }
        createdStory = data.story;
      } else {
        const now = new Date();
        const date = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
        createdStory = {
          id: String(Date.now()),
          title,
          category,
          location,
          author,
          date,
          image: imageInput || `https://picsum.photos/seed/story-${Date.now()}/800/560`,
          content
        };
      }

      stories = [createdStory, ...stories];
      if (!API_URL) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
      }
      activeFilter = "all";
      filterButtons.forEach((b) => b.classList.toggle("active", b.dataset.filter === "all"));
      renderStories();
      storyForm.reset();
      clearUploadedImage();

      if (formStatus) {
        formStatus.textContent = "Đã đăng câu chuyện mới vào thư viện!";
      }
      document.getElementById("stories")?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      if (formStatus) {
        formStatus.textContent = err.message || "Có lỗi xảy ra, vui lòng thử lại.";
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  renderStories();
  fetchRemoteStories();
})();
