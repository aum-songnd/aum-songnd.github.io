(() => {
  const API_URL = "https://fl-me-api.nsong568.workers.dev";
  const STORAGE_KEY = "ke_bang_anh_vn_map_v1";

  const root = document.documentElement;
  const mapStatsEl = document.getElementById("mapStats");
  const searchBox = document.getElementById("searchBox");
  const searchInput = document.getElementById("searchInput");
  const searchResults = document.getElementById("searchResults");
  const storiesList = document.getElementById("storiesList");
  const workspaceEl = document.getElementById("workspace");
  const toggleSidebarBtn = document.getElementById("toggleSidebarBtn");
  const expandSidebarBtn = document.getElementById("expandSidebarBtn");
  const selectedProvinceTitle = document.getElementById("selectedProvinceTitle");
  const clearProvinceBtn = document.getElementById("clearProvinceBtn");
  const pinHereBtn = document.getElementById("pinHereBtn");
  const toggleTopbarBtn = document.getElementById("toggleTopbarBtn");
  const topbarEl = document.querySelector(".topbar");
  const resetViewBtn = document.getElementById("resetViewBtn");

  // Upload modal
  const uploadModal = document.getElementById("uploadModal");
  const uploadBackdrop = document.getElementById("uploadBackdrop");
  const uploadClose = document.getElementById("uploadClose");
  const uploadModalTitle = document.getElementById("uploadModalTitle");
  const storyForm = document.getElementById("storyForm");
  const storySubmitBtn = document.getElementById("storySubmitBtn");
  const storyProvince = document.getElementById("storyProvince");
  const storyLocation = document.getElementById("storyLocation");
  const storyDateInput = document.getElementById("storyDate");
  const storyImageFile = document.getElementById("storyImageFile");
  const imagePreviewGrid = document.getElementById("imagePreviewGrid");
  const formStatus = document.getElementById("formStatus");

  // Reader modal
  const modal = document.getElementById("storyModal");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalClose = document.getElementById("modalClose");
  const modalImage = document.getElementById("modalImage");
  const modalPrevBtn = document.getElementById("modalPrevBtn");
  const modalNextBtn = document.getElementById("modalNextBtn");
  const modalGalleryCount = document.getElementById("modalGalleryCount");
  const modalThumbs = document.getElementById("modalThumbs");
  const modalInfo = document.getElementById("modalInfo");
  const modalTitle = document.getElementById("modalTitle");
  const modalText = document.getElementById("modalText");
  const modalEditBtn = document.getElementById("modalEditBtn");
  const modalDeleteBtn = document.getElementById("modalDeleteBtn");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxClose = document.getElementById("lightboxClose");

  let stories = [];
  let geoFeatures = [];
  let provincesMeta = []; // [{ name, type, note, lat, lng }]
  let provinceCenterMap = new Map();
  let selectedProvince = "";
  let searchQuery = "";
  let sidebarQuery = "";
  let pendingCoords = null; // { lat, lng, province }
  let uploadedImages = [];
  let imageCompressionPromise = null;
  let currentModalStory = null;
  let editingStoryId = null;
  let currentGalleryImages = [];
  let currentGalleryIndex = 0;

  // Initialize Leaflet Map restricted to Vietnam (including Hoang Sa & Truong Sa)
  const isMobile = window.innerWidth <= 900;
  const vietnamBounds = L.latLngBounds([7.0, 101.5], [24.2, 118.2]);
  const map = L.map("vietnamMap", {
    center: isMobile ? [15.5, 109.2] : [15.8, 108.5],
    zoom: isMobile ? 5 : 6,
    minZoom: isMobile ? 5 : 6,
    maxZoom: 16,
    maxBounds: vietnamBounds,
    maxBoundsViscosity: 1.0
  });

  root.setAttribute("data-theme", "light");

  const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  // Seamless ocean-colored mask over Hoang Sa & Truong Sa to hide foreign OSM labels
  map.createPane("archipelagoMaskPane");
  map.getPane("archipelagoMaskPane").style.zIndex = 250;
  map.getPane("archipelagoMaskPane").style.pointerEvents = "none";

  const archipelagoMaskLayer = L.layerGroup([
    L.rectangle(
      [
        [15.5, 110.8],
        [17.4, 113.3]
      ],
      { pane: "archipelagoMaskPane", stroke: false, fillColor: "#aad3df", fillOpacity: 1, interactive: false }
    ),
    L.rectangle(
      [
        [7.2, 111.0],
        [12.1, 117.5]
      ],
      { pane: "archipelagoMaskPane", stroke: false, fillColor: "#aad3df", fillOpacity: 1, interactive: false }
    )
  ]).addTo(map);

  const applyTheme = (theme) => {
    root.setAttribute("data-theme", theme);
    if (themeIcon) themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  };

  const savedTheme = localStorage.getItem("theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

  themeToggle?.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("theme", next);
  });

  let geoJsonLayer = null;
  const markersLayer = L.layerGroup().addTo(map);
  const draftPinLayer = L.layerGroup().addTo(map);

  const pointInRing = (lng, lat, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = (yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const pointInPolygon = (lng, lat, rings) => {
    if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
    for (let i = 1; i < rings.length; i++) {
      if (pointInRing(lng, lat, rings[i])) return false;
    }
    return true;
  };

  const findProvinceByLatLng = (lat, lng) => {
    for (const f of geoFeatures) {
      const g = f.geometry;
      if (!g) continue;
      if (g.type === "Polygon" && pointInPolygon(lng, lat, g.coordinates)) {
        return f.properties.name;
      }
      if (g.type === "MultiPolygon") {
        for (const poly of g.coordinates) {
          if (pointInPolygon(lng, lat, poly)) return f.properties.name;
        }
      }
    }

    let bestName = "";
    let bestDistSq = 0.35 * 0.35;
    for (const f of geoFeatures) {
      const g = f.geometry;
      if (!g) continue;
      const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
      for (const poly of polys) {
        for (const ring of poly) {
          for (const pt of ring) {
            const dx = pt[0] - lng;
            const dy = pt[1] - lat;
            const dSq = dx * dx + dy * dy;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestName = f.properties.name;
            }
          }
        }
      }
    }
    return bestName;
  };

  const normalizeText = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  const resolveStoryProvince = (story) => {
    if (story.province && provinceCenterMap.has(story.province)) {
      return story.province;
    }
    const locNorm = normalizeText([story.province, story.location].join(" "));
    for (const p of provincesMeta) {
      if (locNorm.includes(normalizeText(p.name))) {
        return p.name;
      }
      if (p.sapNhap) {
        const parts = p.sapNhap.split(",").map((x) => normalizeText(x));
        if (parts.some((part) => part && locNorm.includes(part))) {
          return p.name;
        }
      }
    }
    return story.province || story.location || "";
  };

  const resolveStoryCoords = (story) => {
    if (Number.isFinite(Number(story.lat)) && Number.isFinite(Number(story.lng)) && story.lat !== null && story.lng !== null) {
      return [Number(story.lat), Number(story.lng)];
    }
    const prov = resolveStoryProvince(story);
    const center = provinceCenterMap.get(prov);
    if (center) {
      return [center.lat, center.lng];
    }
    return null;
  };

  const updateStatsAndStyles = () => {
    const covered = new Set();
    stories.forEach((s) => {
      const p = resolveStoryProvince(s);
      if (p) covered.add(p);
    });
    if (mapStatsEl) {
      mapStatsEl.textContent = `${stories.length} ảnh đã ghim · ${covered.size}/${provincesMeta.length || 36} tỉnh thành & quần đảo`;
    }
    if (geoJsonLayer) {
      geoJsonLayer.setStyle((feature) => {
        const name = feature.properties.name;
        const isSelected = selectedProvince && selectedProvince === name;
        const hasStories = covered.has(name);
        return {
          color: isSelected ? "#d97706" : hasStories ? "#d97706" : "#64748b",
          weight: isSelected ? 2.5 : feature.properties.type === "archipelago" ? 1.8 : 1,
          fillColor: isSelected ? "#f59e0b" : hasStories ? "#f59e0b" : "#94a3b8",
          fillOpacity: isSelected ? 0.36 : hasStories ? 0.22 : 0.08
        };
      });
    }
  };

  const renderMarkers = () => {
    markersLayer.clearLayers();
    const seen = new Map();
    stories.forEach((story) => {
      const coords = resolveStoryCoords(story);
      if (!coords) return;

      const key = `${coords[0].toFixed(4)},${coords[1].toFixed(4)}`;
      const dupCount = seen.get(key) || 0;
      seen.set(key, dupCount + 1);

      const lat = dupCount === 0 ? coords[0] : coords[0] + ((dupCount % 4) - 1.5) * 0.004;
      const lng = dupCount === 0 ? coords[1] : coords[1] + (((dupCount * 2) % 4) - 1.5) * 0.004;

      const icon = L.divIcon({
        className: "",
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        html: `<div class="photo-pin"><img src="${story.image}" alt="" /></div>`
      });

      const marker = L.marker([lat, lng], { icon });
      marker.bindTooltip(`${story.title} (${resolveStoryProvince(story) || story.location})`, { direction: "top", offset: [0, -18] });
      marker.on("click", () => openReaderModal(story));
      marker.addTo(markersLayer);
    });
  };

  const parseVnDateMs = (vnDate) => {
    const m = String(vnDate || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return 0;
    return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  };

  const sortStoriesByDateDesc = (arr) =>
    [...arr].sort((a, b) => {
      const diff = parseVnDateMs(b.date) - parseVnDateMs(a.date);
      if (diff !== 0) return diff;
      return Number(b.id || 0) - Number(a.id || 0);
    });

  const renderStoriesList = () => {
    if (!storiesList) return;

    if (selectedProvinceTitle) {
      selectedProvinceTitle.textContent = selectedProvince || "Toàn quốc (34 tỉnh thành & 2 quần đảo)";
    }
    if (clearProvinceBtn) {
      clearProvinceBtn.hidden = !selectedProvince;
    }

    let list = sortStoriesByDateDesc(stories);
    if (selectedProvince) {
      list = list.filter((s) => resolveStoryProvince(s) === selectedProvince);
    }
    const q = normalizeText(sidebarQuery);
    if (q) {
      list = list.filter((s) =>
        normalizeText([s.title, s.province, s.location, s.author, s.content, s.category].join(" ")).includes(q)
      );
    }

    storiesList.innerHTML = "";
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = selectedProvince
        ? `Chưa có ảnh nào được ghim tại ${selectedProvince}. Bấm "+ Ghim tại đây" để thêm!`
        : "Không tìm thấy ảnh hoặc câu chuyện phù hợp.";
      storiesList.appendChild(empty);
      return;
    }

    list.forEach((story) => {
      const item = document.createElement("article");
      item.className = "story-item";

      const img = document.createElement("img");
      img.className = "story-item-thumb";
      img.src = story.image;
      img.alt = story.title;
      img.loading = "lazy";

      const body = document.createElement("div");
      body.className = "story-item-body";

      const meta = document.createElement("div");
      meta.className = "story-item-meta";
      const place = document.createElement("span");
      place.className = "story-tag";
      place.textContent = resolveStoryProvince(story) || story.location || "Việt Nam";
      meta.append(place);

      const title = document.createElement("div");
      title.className = "story-item-title";
      title.textContent = story.title;

      const excerpt = document.createElement("div");
      excerpt.className = "story-item-excerpt";
      excerpt.textContent = story.content;

      const dateEl = document.createElement("div");
      dateEl.className = "story-item-date";
      const extraCount = Array.isArray(story.images) && story.images.length > 1 ? ` · ${story.images.length} ảnh` : "";
      dateEl.textContent = `Chụp ngày ${story.date}${extraCount}`;

      body.append(meta, title, excerpt, dateEl);
      item.append(img, body);

      item.addEventListener("click", () => {
        const coords = resolveStoryCoords(story);
        if (coords) {
          map.flyTo(coords, 9, { duration: 0.7 });
        }
        openReaderModal(story);
      });

      storiesList.appendChild(item);
    });
  };

  const refreshAll = () => {
    updateStatsAndStyles();
    renderMarkers();
    renderStoriesList();
  };

  const setPendingPin = (lat, lng, provinceName, placeLabel = "") => {
    pendingCoords = {
      lat: Number(lat.toFixed(4)),
      lng: Number(lng.toFixed(4)),
      province: provinceName || "",
      placeLabel: placeLabel || ""
    };
    draftPinLayer.clearLayers();
    const marker = L.circleMarker([pendingCoords.lat, pendingCoords.lng], {
      radius: 8,
      color: "#d97706",
      fillColor: "#f59e0b",
      fillOpacity: 0.9,
      weight: 2
    }).addTo(draftPinLayer);

    const label = placeLabel || provinceName || "Vị trí đã chọn";
    const popupEl = document.createElement("div");
    popupEl.style.fontFamily = "Inter, sans-serif";
    popupEl.style.fontSize = "13px";

    const titleEl = document.createElement("strong");
    titleEl.textContent = label;
    const brEl = document.createElement("br");
    const btnEl = document.createElement("button");
    btnEl.type = "button";
    btnEl.textContent = "+ Ghim ảnh tại đây";
    btnEl.style.cssText =
      "margin-top:6px;padding:4px 10px;border:none;border-radius:6px;background:#d97706;color:#fff;font-weight:600;cursor:pointer;";
    btnEl.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openUploadModal(pendingCoords.province, pendingCoords.lat, pendingCoords.lng, pendingCoords.placeLabel);
    });

    popupEl.append(titleEl, brEl, btnEl);
    marker.bindPopup(popupEl).openPopup();
  };

  const loadVietnamGeoJson = async () => {
    try {
      const res = await fetch("./vietnam-provinces.geojson");
      const geo = await res.json();

      geoFeatures = geo.features || [];
      provincesMeta = geoFeatures.map((f) => f.properties);
      provincesMeta.forEach((p) => {
        if (!provinceCenterMap.has(p.name)) {
          provinceCenterMap.set(p.name, { lat: p.lat, lng: p.lng });
        }
      });

      // Populate province select dropdown (unique sorted names, archipelagos highlighted)
      if (storyProvince) {
        const sorted = [...provincesMeta].sort((a, b) => a.name.localeCompare(b.name, "vi"));
        storyProvince.innerHTML = "";
        sorted.forEach((p) => {
          const opt = document.createElement("option");
          opt.value = p.name;
          opt.textContent = p.note ? `${p.name} (${p.note})` : p.name;
          storyProvince.appendChild(opt);
        });
      }

      geoJsonLayer = L.geoJSON(geo, {
        onEachFeature: (feature, layer) => {
          const { name, type, note, lat, lng } = feature.properties;

          if (type === "archipelago") {
            L.marker([lat, lng], {
              interactive: false,
              icon: L.divIcon({
                className: "",
                iconSize: null,
                html: `<div class="island-label">${name}</div>`
              })
            }).addTo(map);
          }

          layer.bindTooltip(
            () => {
              const count = stories.filter((s) => resolveStoryProvince(s) === name).length;
              const sub = note ? ` (${note})` : "";
              return `${name}${sub} · ${count} ảnh`;
            },
            { sticky: true }
          );

          layer.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            selectedProvince = name;
            sidebarQuery = "";
            setPendingPin(e.latlng.lat, e.latlng.lng, name);
            refreshAll();
          });
        }
      }).addTo(map);

      refreshAll();
    } catch (err) {
      if (mapStatsEl) mapStatsEl.textContent = "Không tải được bản đồ GeoJSON";
    }
  };

  map.on("click", (e) => {
    const prov = findProvinceByLatLng(e.latlng.lat, e.latlng.lng) || selectedProvince || "";
    if (prov) selectedProvince = prov;
    sidebarQuery = "";
    setPendingPin(e.latlng.lat, e.latlng.lng, prov);
    refreshAll();
  });

  clearProvinceBtn?.addEventListener("click", () => {
    selectedProvince = "";
    sidebarQuery = "";
    refreshAll();
  });

  resetViewBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    selectedProvince = "";
    const mobile = window.innerWidth <= 900;
    map.flyTo(mobile ? [15.5, 109.2] : [15.8, 108.5], mobile ? 5 : 6, { duration: 0.7 });
    refreshAll();
  });

  // Upload / Edit Modal Logic
  const formatVnToIsoDate = (vnDate) => {
    const m = String(vnDate || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
  };

  const openUploadModal = (provName = "", lat = null, lng = null, placeLabel = "") => {
    if (!uploadModal) return;
    editingStoryId = null;
    if (uploadModalTitle) uploadModalTitle.textContent = "Ghim ảnh & câu chuyện lên bản đồ";
    if (storySubmitBtn) storySubmitBtn.textContent = "Lưu & ghim lên bản đồ";
    storyForm?.reset();
    clearUploadedImage();

    const chosenProv = provName || pendingCoords?.province || selectedProvince || storyProvince?.value || "Hà Nội";
    if (storyProvince && provinceCenterMap.has(chosenProv)) {
      storyProvince.value = chosenProv;
    }
    if (storyLocation && placeLabel) {
      storyLocation.value = placeLabel;
    }
    const center = provinceCenterMap.get(storyProvince?.value || chosenProv);
    const finalLat = Number.isFinite(lat) ? lat : pendingCoords?.lat ?? center?.lat ?? 21.0285;
    const finalLng = Number.isFinite(lng) ? lng : pendingCoords?.lng ?? center?.lng ?? 105.8542;
    pendingCoords = { lat: Number(finalLat.toFixed(4)), lng: Number(finalLng.toFixed(4)), province: storyProvince?.value || chosenProv, placeLabel };

    if (storyDateInput) {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      storyDateInput.value = `${yyyy}-${mm}-${dd}`;
    }

    if (formStatus) formStatus.textContent = "";
    uploadModal.hidden = false;
    uploadModal.setAttribute("aria-hidden", "false");
  };

  const openEditModal = (story) => {
    if (!uploadModal || !story) return;
    editingStoryId = story.id;
    if (uploadModalTitle) uploadModalTitle.textContent = "Chỉnh sửa & thêm ảnh";
    if (storySubmitBtn) storySubmitBtn.textContent = "Lưu thay đổi";

    const prov = resolveStoryProvince(story);
    if (storyProvince && provinceCenterMap.has(prov)) {
      storyProvince.value = prov;
    }
    if (storyLocation) storyLocation.value = story.location || "";
    const titleEl = document.getElementById("storyTitle");
    const contentEl = document.getElementById("storyContent");
    const urlEl = document.getElementById("storyImage");
    if (titleEl) titleEl.value = story.title || "";
    if (contentEl) contentEl.value = story.content || "";
    if (urlEl) urlEl.value = "";
    if (storyDateInput) {
      storyDateInput.value = formatVnToIsoDate(story.date) || storyDateInput.value;
    }

    const coords = resolveStoryCoords(story);
    if (coords) {
      pendingCoords = { lat: coords[0], lng: coords[1], province: prov, placeLabel: story.location || "" };
    }

    uploadedImages = Array.isArray(story.images) && story.images.length
      ? [...story.images]
      : story.image
        ? [story.image]
        : [];
    renderUploadPreviews();

    if (formStatus) formStatus.textContent = "";
    uploadModal.hidden = false;
    uploadModal.setAttribute("aria-hidden", "false");
  };

  const closeUploadModal = () => {
    if (!uploadModal) return;
    editingStoryId = null;
    uploadModal.hidden = true;
    uploadModal.setAttribute("aria-hidden", "true");
  };

  storyProvince?.addEventListener("change", () => {
    const prov = storyProvince.value;
    const center = provinceCenterMap.get(prov);
    if (center) {
      pendingCoords = { lat: center.lat, lng: center.lng, province: prov };
    }
  });

  pinHereBtn?.addEventListener("click", () => {
    if (pendingCoords) {
      openUploadModal(pendingCoords.province || selectedProvince, pendingCoords.lat, pendingCoords.lng, pendingCoords.placeLabel);
    } else {
      openUploadModal(selectedProvince);
    }
  });
  uploadClose?.addEventListener("click", closeUploadModal);
  uploadBackdrop?.addEventListener("click", closeUploadModal);

  // Image Compression (supports multiple images)
  const compressImageFile = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không thể đọc file ảnh."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("File không phải định dạng ảnh hợp lệ."));
        img.onload = () => {
          const maxWidth = 850;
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
          let dataUrl = canvas.toDataURL("image/webp", 0.72);
          if (!dataUrl.startsWith("data:image/webp")) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.72);
          }
          resolve(dataUrl);
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });

  const renderUploadPreviews = () => {
    if (!imagePreviewGrid) return;
    imagePreviewGrid.innerHTML = "";
    imagePreviewGrid.hidden = uploadedImages.length === 0;
    uploadedImages.forEach((src, index) => {
      const item = document.createElement("div");
      item.className = "preview-thumb-item";

      const img = document.createElement("img");
      img.src = src;
      img.alt = `Ảnh ${index + 1}`;

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "preview-remove-btn";
      removeBtn.textContent = "✕";
      removeBtn.title = "Bỏ ảnh này";
      removeBtn.addEventListener("click", () => {
        uploadedImages.splice(index, 1);
        renderUploadPreviews();
      });

      item.append(img, removeBtn);
      imagePreviewGrid.appendChild(item);
    });
  };

  const clearUploadedImage = () => {
    uploadedImages = [];
    imageCompressionPromise = null;
    if (storyImageFile) storyImageFile.value = "";
    renderUploadPreviews();
  };

  storyImageFile?.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      if (formStatus) formStatus.textContent = `Đang nén ${files.length} ảnh...`;
      imageCompressionPromise = Promise.all(files.slice(0, 10).map((f) => compressImageFile(f)));
      const compressedList = await imageCompressionPromise;
      uploadedImages = [...uploadedImages, ...compressedList].slice(0, 10);
      renderUploadPreviews();
      if (storyImageFile) storyImageFile.value = "";
      if (formStatus) formStatus.textContent = `Đã sẵn sàng ${uploadedImages.length} ảnh.`;
    } catch (err) {
      if (formStatus) formStatus.textContent = err.message || "Không thể xử lý ảnh.";
    } finally {
      imageCompressionPromise = null;
    }
  });

  storyForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const province = storyProvince?.value || "";
    const locationText = storyLocation?.value.trim() || province || "Việt Nam";
    const title = document.getElementById("storyTitle")?.value.trim();
    const dateValue = storyDateInput?.value || "";
    const content = document.getElementById("storyContent")?.value.trim();

    if (!title || !content) return;

    const isEdit = Boolean(editingStoryId);
    const password = prompt(isEdit ? "Nhập mật khẩu để lưu thay đổi:" : "Nhập mật khẩu để ghim ảnh mới:");
    if (password === null) return;

    const submitBtn = storyForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    if (formStatus) formStatus.textContent = "Đang lưu & ghim lên bản đồ...";

    try {
      if (imageCompressionPromise) {
        await imageCompressionPromise;
      }

      const imageUrlValue = document.getElementById("storyImage")?.value.trim() || "";
      if (imageUrlValue && !/^https?:\/\//i.test(imageUrlValue)) {
        throw new Error("Link ảnh phải bắt đầu bằng http:// hoặc https://");
      }

      const allImages = [...uploadedImages, ...(imageUrlValue ? [imageUrlValue] : [])];
      const imageInput = allImages[0] || "";
      const center = provinceCenterMap.get(province);
      const lat = pendingCoords?.lat ?? center?.lat ?? null;
      const lng = pendingCoords?.lng ?? center?.lng ?? null;

      const endpoint = isEdit
        ? `${API_URL.replace(/\/$/, "")}/api/stories/${encodeURIComponent(editingStoryId)}`
        : `${API_URL.replace(/\/$/, "")}/api/stories`;

      const res = await fetch(endpoint, {
        method: isEdit ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Password": password
        },
        body: JSON.stringify({
          title,
          date: dateValue,
          province,
          location: locationText,
          lat,
          lng,
          image: imageInput,
          images: allImages,
          content
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể lưu lên máy chủ.");
      }

      if (isEdit) {
        stories = stories.map((s) => (String(s.id) === String(data.story.id) ? data.story : s));
      } else {
        stories = [data.story, ...stories];
      }
      selectedProvince = province;
      storyForm.reset();
      clearUploadedImage();
      draftPinLayer.clearLayers();
      closeUploadModal();
      refreshAll();

      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        map.flyTo([lat, lng], 8, { duration: 0.7 });
      }
    } catch (err) {
      if (formStatus) formStatus.textContent = err.message || "Có lỗi xảy ra, vui lòng thử lại.";
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Reader Modal Logic & Multi-image Gallery
  const renderGallerySlide = () => {
    if (!currentGalleryImages.length) return;
    const src = currentGalleryImages[currentGalleryIndex];
    if (modalImage) {
      modalImage.src = src;
      modalImage.alt = currentModalStory?.title || "Ảnh chi tiết";
    }
    const multi = currentGalleryImages.length > 1;
    if (modalPrevBtn) modalPrevBtn.hidden = !multi;
    if (modalNextBtn) modalNextBtn.hidden = !multi;
    if (modalGalleryCount) {
      modalGalleryCount.hidden = !multi;
      modalGalleryCount.textContent = `${currentGalleryIndex + 1} / ${currentGalleryImages.length}`;
    }
    if (modalThumbs) {
      modalThumbs.hidden = !multi;
      modalThumbs.innerHTML = "";
      if (multi) {
        currentGalleryImages.forEach((thumbSrc, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `modal-thumb-btn${idx === currentGalleryIndex ? " active" : ""}`;
          const img = document.createElement("img");
          img.src = thumbSrc;
          img.alt = `Ảnh ${idx + 1}`;
          btn.appendChild(img);
          btn.addEventListener("click", () => {
            currentGalleryIndex = idx;
            renderGallerySlide();
          });
          modalThumbs.appendChild(btn);
        });
      }
    }
  };

  modalPrevBtn?.addEventListener("click", () => {
    if (!currentGalleryImages.length) return;
    currentGalleryIndex = (currentGalleryIndex - 1 + currentGalleryImages.length) % currentGalleryImages.length;
    renderGallerySlide();
  });

  modalNextBtn?.addEventListener("click", () => {
    if (!currentGalleryImages.length) return;
    currentGalleryIndex = (currentGalleryIndex + 1) % currentGalleryImages.length;
    renderGallerySlide();
  });

  modalImage?.addEventListener("click", () => {
    if (!lightbox || !lightboxImg || !modalImage.src) return;
    lightboxImg.src = modalImage.src;
    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
  });

  const closeLightbox = () => {
    if (!lightbox) return;
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");
  };

  lightboxClose?.addEventListener("click", closeLightbox);
  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  const openReaderModal = (story) => {
    if (!modal) return;
    currentModalStory = story;
    currentGalleryImages =
      Array.isArray(story.images) && story.images.length ? story.images : [story.image].filter(Boolean);
    currentGalleryIndex = 0;
    renderGallerySlide();

    const prov = resolveStoryProvince(story);
    const locDisplay = story.location && story.location !== prov ? `${story.location}, ${prov}` : prov || story.location || "Việt Nam";
    modalInfo.textContent = `${locDisplay} · Chụp ngày ${story.date}`;
    modalTitle.textContent = story.title;
    modalText.textContent = story.content;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
  };

  const closeReaderModal = () => {
    if (!modal) return;
    closeLightbox();
    currentModalStory = null;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
  };

  modalClose?.addEventListener("click", closeReaderModal);
  modalBackdrop?.addEventListener("click", closeReaderModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (lightbox && !lightbox.hidden) {
        closeLightbox();
        return;
      }
      if (modal && !modal.hidden) closeReaderModal();
      if (uploadModal && !uploadModal.hidden) closeUploadModal();
    } else if (modal && !modal.hidden && currentGalleryImages.length > 1) {
      if (e.key === "ArrowLeft") {
        currentGalleryIndex = (currentGalleryIndex - 1 + currentGalleryImages.length) % currentGalleryImages.length;
        renderGallerySlide();
      } else if (e.key === "ArrowRight") {
        currentGalleryIndex = (currentGalleryIndex + 1) % currentGalleryImages.length;
        renderGallerySlide();
      }
    }
  });

  modalEditBtn?.addEventListener("click", () => {
    if (!currentModalStory) return;
    const target = currentModalStory;
    closeReaderModal();
    openEditModal(target);
  });

  modalDeleteBtn?.addEventListener("click", async () => {
    if (!currentModalStory) return;
    const target = currentModalStory;
    const password = prompt(`Nhập mật khẩu để xóa bài viết "${target.title}":`);
    if (password === null) return;

    modalDeleteBtn.disabled = true;
    try {
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/api/stories/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
        headers: { "X-Delete-Password": password }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Không thể xóa bài viết.");
      }
      stories = stories.filter((s) => String(s.id) !== String(target.id));
      closeReaderModal();
      refreshAll();
    } catch (err) {
      alert(err.message || "Có lỗi khi xóa bài viết.");
    } finally {
      modalDeleteBtn.disabled = false;
    }
  });

  // Sidebar collapse / expand
  const setSidebarCollapsed = (collapsed) => {
    if (!workspaceEl) return;
    workspaceEl.classList.toggle("sidebar-collapsed", collapsed);
    if (expandSidebarBtn) expandSidebarBtn.hidden = !collapsed;
    setTimeout(() => map.invalidateSize(), 260);
  };

  toggleSidebarBtn?.addEventListener("click", () => setSidebarCollapsed(true));
  expandSidebarBtn?.addEventListener("click", () => setSidebarCollapsed(false));

  toggleTopbarBtn?.addEventListener("click", () => {
    if (!topbarEl) return;
    const collapsed = topbarEl.classList.toggle("topbar-collapsed");
    toggleTopbarBtn.textContent = collapsed ? "▼" : "▲";
    setTimeout(() => map.invalidateSize(), 150);
  });

  let searchDebounce = null;
  let remotePlaces = [];

  const guessProvinceFromAddress = (displayName) => {
    const norm = normalizeText(displayName);
    for (const p of provincesMeta) {
      if (norm.includes(normalizeText(p.name))) return p.name;
      if (p.sapNhap) {
        const parts = p.sapNhap.split(",").map((x) => normalizeText(x));
        if (parts.some((part) => part && norm.includes(part))) return p.name;
      }
    }
    return "";
  };

  const renderSearchDropdown = (isLoadingRemote = false) => {
    if (!searchResults) return;
    const q = searchQuery.trim();
    if (!q) {
      searchResults.hidden = true;
      searchResults.innerHTML = "";
      return;
    }

    const qNorm = normalizeText(q);
    const matchedProvinces = provincesMeta
      .filter((p) => normalizeText(`${p.name} ${p.sapNhap || ""}`).includes(qNorm))
      .slice(0, 5);
    const matchedStories = stories
      .filter((s) => normalizeText(`${s.title} ${s.location} ${s.province}`).includes(qNorm))
      .slice(0, 4);

    searchResults.innerHTML = "";

    if (matchedProvinces.length) {
      const head = document.createElement("div");
      head.className = "search-group-title";
      head.textContent = "Tỉnh thành & Quần đảo";
      searchResults.appendChild(head);

      matchedProvinces.forEach((p) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "search-result-item";
        btn.innerHTML = `<span class="search-result-name">📍 ${p.name}</span>${p.note ? `<span class="search-result-sub">${p.note}</span>` : ""}`;
        btn.addEventListener("click", () => {
          selectedProvince = p.name;
          sidebarQuery = "";
          map.flyTo([p.lat, p.lng], p.type === "archipelago" ? 8 : 9, { duration: 0.7 });
          setPendingPin(p.lat, p.lng, p.name);
          refreshAll();
          searchResults.hidden = true;
        });
        searchResults.appendChild(btn);
      });
    }

    if (remotePlaces.length || isLoadingRemote) {
      const head = document.createElement("div");
      head.className = "search-group-title";
      head.textContent = isLoadingRemote ? "Đang tìm địa điểm trên bản đồ..." : "Địa điểm trên bản đồ";
      searchResults.appendChild(head);

      remotePlaces.forEach((place) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "search-result-item";
        const nameEl = document.createElement("span");
        nameEl.className = "search-result-name";
        nameEl.textContent = `🔎 ${place.name}`;
        const subEl = document.createElement("span");
        subEl.className = "search-result-sub";
        subEl.textContent = place.display;
        btn.append(nameEl, subEl);
        btn.addEventListener("click", () => {
          const guessedProv =
            findProvinceByLatLng(place.lat, place.lng) ||
            guessProvinceFromAddress(`${place.name} ${place.display}`);
          if (guessedProv) selectedProvince = guessedProv;
          sidebarQuery = "";
          map.flyTo([place.lat, place.lng], 13, { duration: 0.8 });
          setPendingPin(place.lat, place.lng, guessedProv, place.name);
          refreshAll();
          searchResults.hidden = true;
        });
        searchResults.appendChild(btn);
      });
    }

    if (matchedStories.length) {
      const head = document.createElement("div");
      head.className = "search-group-title";
      head.textContent = "Ảnh & câu chuyện đã ghim";
      searchResults.appendChild(head);

      matchedStories.forEach((s) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "search-result-item";
        const nameEl = document.createElement("span");
        nameEl.className = "search-result-name";
        nameEl.textContent = `🖼️ ${s.title}`;
        const subEl = document.createElement("span");
        subEl.className = "search-result-sub";
        subEl.textContent = `${resolveStoryProvince(s) || s.location} · ${s.author}`;
        btn.append(nameEl, subEl);
        btn.addEventListener("click", () => {
          const coords = resolveStoryCoords(s);
          if (coords) map.flyTo(coords, 11, { duration: 0.7 });
          openReaderModal(s);
          searchResults.hidden = true;
        });
        searchResults.appendChild(btn);
      });
    }

    if (!searchResults.children.length) {
      const empty = document.createElement("div");
      empty.className = "search-empty";
      empty.textContent = "Không tìm thấy địa điểm hoặc bài viết phù hợp.";
      searchResults.appendChild(empty);
    }

    searchResults.hidden = false;
  };

  const parseCoordsOrMapsUrl = (text) => {
    const raw = String(text || "").trim();
    const atMatch = raw.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (atMatch) {
      return { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };
    }
    const dmsMatch = raw.match(/^(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,\s]+\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?$/i);
    if (dmsMatch) {
      let lat = Number(dmsMatch[1]);
      let lng = Number(dmsMatch[3]);
      if (dmsMatch[2]?.toUpperCase() === "S") lat = -Math.abs(lat);
      if (dmsMatch[4]?.toUpperCase() === "W") lng = -Math.abs(lng);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng };
      }
    }
    return null;
  };

  const fetchArcGisFallback = async (query) => {
    try {
      const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(query)}&countryCode=VNM&f=json&maxLocations=6`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data.candidates) ? data.candidates : [];
      return list
        .map((c) => ({
          name: c.address.split(",")[0] || c.address,
          display: c.address,
          lat: Number(c.location?.y),
          lng: Number(c.location?.x)
        }))
        .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
    } catch {
      return [];
    }
  };

  const fetchPhotonPlaces = async (query, autoSelectIfSingle = false) => {
    try {
      const parsedCoords = parseCoordsOrMapsUrl(query);
      if (parsedCoords) {
        const place = {
          name: `Tọa độ ${parsedCoords.lat.toFixed(4)}, ${parsedCoords.lng.toFixed(4)}`,
          display: `${parsedCoords.lat.toFixed(5)}, ${parsedCoords.lng.toFixed(5)}`,
          lat: parsedCoords.lat,
          lng: parsedCoords.lng
        };
        remotePlaces = [place];
        renderSearchDropdown(false);
        if (autoSelectIfSingle) {
          const prov = findProvinceByLatLng(place.lat, place.lng) || selectedProvince || "";
          if (prov) selectedProvince = prov;
          map.flyTo([place.lat, place.lng], 15, { duration: 0.8 });
          setPendingPin(place.lat, place.lng, prov);
          refreshAll();
          if (searchResults) searchResults.hidden = true;
        }
        return;
      }

      const center = map.getCenter();
      const bias = map.getZoom() >= 9 ? `&lat=${center.lat.toFixed(4)}&lon=${center.lng.toFixed(4)}` : "";
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&bbox=102.1,8.1,117.8,23.4&limit=8${bias}`;
      const res = await fetch(url);
      let mapped = [];
      if (res.ok) {
        const data = await res.json();
        const features = Array.isArray(data.features) ? data.features : [];
        mapped = features
          .filter((f) => !f.properties?.countrycode || f.properties.countrycode === "VN")
          .map((f) => {
            const p = f.properties || {};
            const [lng, lat] = f.geometry?.coordinates || [];
            const name = p.name || p.street || p.city || query;
            const parts = [p.street, p.district, p.city || p.state, p.country].filter(Boolean);
            return {
              name,
              display: [...new Set(parts)].join(", ") || p.name || "",
              lat: Number(lat),
              lng: Number(lng)
            };
          })
          .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
      }

      if (mapped.length === 0) {
        mapped = await fetchArcGisFallback(query);
      }

      if (searchQuery.trim() === query) {
        remotePlaces = mapped;
        renderSearchDropdown(false);
        if (autoSelectIfSingle && mapped.length === 1) {
          const first = mapped[0];
          const guessedProv = findProvinceByLatLng(first.lat, first.lng) || guessProvinceFromAddress(first.display);
          if (guessedProv) selectedProvince = guessedProv;
          map.flyTo([first.lat, first.lng], 14, { duration: 0.8 });
          setPendingPin(first.lat, first.lng, guessedProv, first.name);
          refreshAll();
          if (searchResults) searchResults.hidden = true;
        }
      }
    } catch {
      renderSearchDropdown(false);
    }
  };

  searchInput?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    sidebarQuery = searchQuery;
    renderStoriesList();

    const trimmed = searchQuery.trim();
    clearTimeout(searchDebounce);
    if (!trimmed) {
      remotePlaces = [];
      renderSearchDropdown(false);
      return;
    }

    if (trimmed.length >= 2) {
      renderSearchDropdown(true);
      searchDebounce = setTimeout(() => fetchPhotonPlaces(trimmed, false), 320);
    } else {
      remotePlaces = [];
      renderSearchDropdown(false);
    }
  });

  searchInput?.addEventListener("focus", () => {
    if (searchQuery.trim()) renderSearchDropdown(false);
  });

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const trimmed = searchQuery.trim();
      if (!trimmed) return;
      clearTimeout(searchDebounce);
      renderSearchDropdown(true);
      fetchPhotonPlaces(trimmed, true);
    }
  });

  document.addEventListener("click", (e) => {
    if (searchBox && !searchBox.contains(e.target) && searchResults) {
      searchResults.hidden = true;
    }
  });

  const fetchStories = async () => {
    try {
      const res = await fetch(`${API_URL.replace(/\/$/, "")}/api/stories`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.stories)) {
        stories = data.stories;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
        refreshAll();
      }
    } catch {
      try {
        const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (Array.isArray(cached)) {
          stories = cached;
          refreshAll();
        }
      } catch {
        // ignore
      }
    }
  };

  Promise.all([loadVietnamGeoJson(), fetchStories()]);
})();
