/**
 * 宗教學大師互動課程平台 — 核心互動應用模組
 */

const App = (() => {
  const PAPER_CATEGORIES = ["全部", "經典原典", "期刊論文", "課程講義", "外部連結", "其他資料"];

  const state = {
    courses: [],
    activeCourseId: "",
    activeTab: "videos",
    activeVideoIdx: 0,
    activeAudioIdx: 0,
    activeSlideIdx: 0,
    activeMindmapIdx: 0,
    activePaperCategory: "全部",
    audioSpeed: 1,
    mindmap: {
      scale: 1,
      x: 0,
      y: 0,
      isDragging: false,
      startX: 0,
      startY: 0,
      currentUrl: "",
      currentMode: "none"
    },
    socraticFullscreen: false
  };

  // ==================== 工具函式 ====================
  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));
  }

  function uid(prefix = "item") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizeCourse(raw) {
    const id = String(raw?.id || uid("course")).trim();
    const assetFolder = raw?.assetFolder || `assets/${id}`;
    return {
      id,
      name: raw?.name || "未命名大師課程",
      englishName: raw?.englishName || "",
      lifespan: raw?.lifespan || "",
      tagline: raw?.tagline || "宗教學大師專題",
      bio: raw?.bio || "",
      keywords: Array.isArray(raw?.keywords) ? raw.keywords : [],
      accentColor: raw?.accentColor || "#1E3A5F",
      assetFolder,
      modules: Array.isArray(raw?.modules) ? raw.modules : [],
      media: {
        videos: Array.isArray(raw?.media?.videos) ? raw.media.videos : [],
        audios: Array.isArray(raw?.media?.audios) ? raw.media.audios : [],
        slides: Array.isArray(raw?.media?.slides) ? raw.media.slides : [],
        mindmaps: Array.isArray(raw?.media?.mindmaps) ? raw.media.mindmaps : []
      },
      papers: Array.isArray(raw?.papers) ? raw.papers : [],
      socraticGame: {
        title: raw?.socraticGame?.title || `${raw?.name || "本課程"}：蘇格拉底式提問卡遊戲`,
        desc: raw?.socraticGame?.desc || "串接已製作完成的蘇格拉底式提問卡互動遊戲網頁。",
        url: raw?.socraticGame?.url || "",
        localKey: raw?.socraticGame?.localKey || "",
        fileName: raw?.socraticGame?.fileName || ""
      }
    };
  }

  function getCourse() {
    return state.courses.find(c => c.id === state.activeCourseId) || state.courses[0];
  }

  function persist() {
    CourseStorage.saveCourses(state.courses);
    CourseStorage.saveActiveCourseId(state.activeCourseId);
  }

  function toast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const palette = {
      success: "bg-emerald-700 text-white border-emerald-600",
      warning: "bg-amber-600 text-white border-amber-500",
      error: "bg-rose-700 text-white border-rose-600",
      info: "bg-[#1E3A5F] text-white border-slate-700"
    };
    const el = document.createElement("div");
    el.className = `toast-item pointer-events-auto px-4 py-2.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium ${palette[type] || palette.info}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  // 避免重複設定相同 src 導致播放中的影音或互動框架被重新載入
  function setMediaSrc(el, nextUrl) {
    if (!el) return;
    if (el.dataset.loadedSrc !== nextUrl) {
      el.src = nextUrl;
      el.dataset.loadedSrc = nextUrl;
    }
  }

  function clearMediaSrc(el) {
    if (!el) return;
    if (typeof el.pause === "function") el.pause();
    if (el.dataset.loadedSrc || el.getAttribute("src")) {
      el.removeAttribute("src");
      delete el.dataset.loadedSrc;
    }
  }

  // 共用：抽取 <iframe src="..."> 與 YouTube 影片 ID
  function extractIframeSrc(raw) {
    if (!/^<iframe/i.test(raw)) return "";
    const m = raw.match(/src=["']([^"']+)["']/i);
    return m && m[1] ? m[1].trim() : "";
  }

  function extractYoutubeId(url) {
    const m =
      url.match(/(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:embed|shorts|live)\/|studio\.youtube\.com\/video\/|youtu\.be\/)([A-Za-z0-9_-]{11})/i) ||
      url.match(/(?:www\.|m\.|music\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})/i);
    return m ? m[1] : "";
  }

  // 解析 YouTube / Google Drive / Vimeo / iframe 嵌入碼轉嵌入連結
  function parseVideoSource(src) {
    const clean = String(src || "").trim();
    if (!clean) return { mode: "none", url: "", rawUrl: "", provider: "" };

    const iframeSrc = extractIframeSrc(clean);
    if (iframeSrc) {
      const ytId = extractYoutubeId(iframeSrc);
      return {
        mode: "iframe",
        url: ytId ? `https://www.youtube.com/embed/${ytId}?rel=0` : iframeSrc,
        rawUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : iframeSrc,
        videoId: ytId,
        provider: ytId ? "youtube" : "custom"
      };
    }

    const ytId = extractYoutubeId(clean);
    if (ytId) {
      return {
        mode: "iframe",
        url: `https://www.youtube.com/embed/${ytId}?rel=0`,
        rawUrl: `https://www.youtube.com/watch?v=${ytId}`,
        videoId: ytId,
        provider: "youtube"
      };
    }

    const vimeo = clean.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (vimeo) {
      return { mode: "iframe", url: `https://player.vimeo.com/video/${vimeo[1]}`, rawUrl: clean, provider: "vimeo" };
    }

    const gdrive = clean.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
    if (gdrive) {
      return { mode: "iframe", url: `https://drive.google.com/file/d/${gdrive[1]}/preview`, rawUrl: clean, provider: "gdrive" };
    }

    if (/^https?:\/\//i.test(clean) && !/\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(clean)) {
      return { mode: "iframe", url: clean, rawUrl: clean, provider: "web" };
    }

    return { mode: "video", url: clean, rawUrl: clean, provider: "file" };
  }

  function parseAudioSource(src) {
    const clean = String(src || "").trim();
    if (!clean) return { mode: "none", url: "", rawUrl: "", height: 232, label: "", provider: "" };

    const iframeSrc = extractIframeSrc(clean);
    if (iframeSrc) {
      const ytId = extractYoutubeId(iframeSrc);
      return {
        mode: "iframe",
        url: ytId ? `https://www.youtube.com/embed/${ytId}?rel=0` : iframeSrc,
        rawUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : iframeSrc,
        height: 260,
        label: "已載入自訂網頁嵌入播放器",
        provider: ytId ? "youtube" : "custom"
      };
    }

    // 直接音檔路徑或音檔網址（支援 mp3/wav/m4a/mp4/ogg/aac/flac/webm 與 blob:）
    const isDirectAudio =
      /^blob:/i.test(clean) ||
      !/^https?:\/\//i.test(clean) ||
      /\.(mp3|wav|m4a|mp4|ogg|aac|flac|webm)(\?.*)?$/i.test(clean);
    if (isDirectAudio) {
      return { mode: "audio", url: clean, rawUrl: clean, height: 0, label: "", provider: "file" };
    }

    const spotify = clean.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(episode|show|track|playlist)\/([A-Za-z0-9]+)/i);
    if (spotify) {
      const kind = spotify[1].toLowerCase();
      return {
        mode: "iframe",
        url: `https://open.spotify.com/embed/${kind}/${spotify[2]}`,
        rawUrl: clean,
        height: kind === "show" || kind === "playlist" ? 352 : 232,
        label: "Spotify Podcast 嵌入播放器",
        provider: "spotify"
      };
    }

    if (/podcasts\.apple\.com\//i.test(clean)) {
      const embedUrl = clean.replace(/^https?:\/\/(?:embed\.)?podcasts\.apple\.com/i, "https://embed.podcasts.apple.com");
      return {
        mode: "iframe",
        url: embedUrl,
        rawUrl: clean,
        height: /[?&]i=\d+/.test(clean) ? 175 : 450,
        label: "Apple Podcasts 嵌入播放器",
        provider: "apple"
      };
    }

    const firstory = clean.match(/open\.firstory\.me\/(?:embed\/)?story\/([A-Za-z0-9_-]+)/i);
    if (firstory) {
      return {
        mode: "iframe",
        url: `https://open.firstory.me/embed/story/${firstory[1]}`,
        rawUrl: clean,
        height: 220,
        label: "Firstory Podcast 嵌入播放器",
        provider: "firstory"
      };
    }

    if (/soundon\.fm/i.test(clean)) {
      return { mode: "iframe", url: clean, rawUrl: clean, height: 240, label: "SoundOn Podcast 嵌入播放器", provider: "soundon" };
    }

    if (/soundcloud\.com\//i.test(clean) && !/w\.soundcloud\.com\/player/i.test(clean)) {
      return {
        mode: "iframe",
        url: `https://w.soundcloud.com/player/?url=${encodeURIComponent(clean)}&color=%231E3A5F&auto_play=false`,
        rawUrl: clean,
        height: 166,
        label: "SoundCloud 嵌入播放器",
        provider: "soundcloud"
      };
    }

    const gdrive = clean.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
    if (gdrive) {
      return {
        mode: "iframe",
        url: `https://drive.google.com/file/d/${gdrive[1]}/preview`,
        rawUrl: clean,
        height: 140,
        label: "Google 雲端硬碟音訊預覽",
        provider: "gdrive"
      };
    }

    const ytId = extractYoutubeId(clean);
    if (ytId) {
      return {
        mode: "iframe",
        url: `https://www.youtube.com/embed/${ytId}?rel=0`,
        rawUrl: `https://www.youtube.com/watch?v=${ytId}`,
        height: 320,
        label: window.location.protocol === "file:"
          ? "⚠️ 本機 file:// 模式會觸發 YouTube 錯誤 153，請改雙擊「啟動網站（支援YouTube內嵌）.bat」或點右側新分頁開啟"
          : "YouTube 語音／影音嵌入播放器",
        provider: "youtube"
      };
    }

    return {
      mode: "iframe",
      url: clean,
      rawUrl: clean,
      height: 260,
      label: "外部網頁串流（若目標網站限制內嵌，請點右側「新分頁開啟原始網頁」）",
      provider: "web"
    };
  }

  function parseSlideSource(src) {
    const clean = String(src || "").trim();
    if (!clean) return { embedUrl: "", rawUrl: "", isExternalEmbed: false };

    const gslides = clean.match(/docs\.google\.com\/presentation\/d\/([^/]+)/);
    if (gslides) {
      return {
        embedUrl: `https://docs.google.com/presentation/d/${gslides[1]}/embed?start=false&loop=false&delayms=3000`,
        rawUrl: clean,
        isExternalEmbed: true
      };
    }
    const gdrive = clean.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (gdrive) {
      return {
        embedUrl: `https://drive.google.com/file/d/${gdrive[1]}/preview`,
        rawUrl: clean,
        isExternalEmbed: true
      };
    }
    return { embedUrl: clean, rawUrl: clean, isExternalEmbed: false };
  }

  async function resolveCoverUrl(item) {
    if (!item) return "";
    if (item.coverLocalKey) {
      const localUrl = await CourseStorage.getLocalFileUrl(item.coverLocalKey);
      if (localUrl) return localUrl;
    }
    return (item.cover || "").trim();
  }

  async function resolveMediaUrl(item) {
    if (!item) return { url: "", sourceType: "none" };
    if (item.localKey) {
      const localUrl = await CourseStorage.getLocalFileUrl(item.localKey);
      if (localUrl) {
        return { url: localUrl, sourceType: "local" };
      }
    }
    if (item.src && item.src.trim()) {
      return { url: item.src.trim(), sourceType: "path" };
    }
    return { url: "", sourceType: "none" };
  }

  function setSourceBadge(elId, sourceType) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (sourceType === "local") {
      el.textContent = "本機瀏覽器暫存";
      el.className = "text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200";
      el.classList.remove("hidden");
    } else if (sourceType === "path") {
      el.textContent = "已連結路徑／網址";
      el.className = "text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200";
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  }

  // ==================== 初始化 ====================
  function init() {
    if (window.SITE_META?.platformTitle) {
      document.getElementById("platform-title").textContent = window.SITE_META.platformTitle;
      document.title = window.SITE_META.platformTitle;
    }
    if (window.SITE_META?.platformSubtitle) {
      document.getElementById("platform-subtitle").textContent = window.SITE_META.platformSubtitle;
    }

    const loaded = CourseStorage.loadCourses().map(normalizeCourse);
    state.courses = loaded.length ? loaded : [normalizeCourse({})];
    state.activeCourseId = CourseStorage.loadActiveCourseId(state.courses);

    bindMindmapInteractions();
    bindPaperDropzone();
    bindGlobalShortcuts();
    renderAll();
  }

  // ==================== 整體渲染 ====================
  async function renderAll() {
    const c = getCourse();
    if (!c) return;

    document.title = `${c.name}｜${window.SITE_META?.platformTitle || "宗教學大師互動課程平台"}`;

    // 頂部課程切換選單
    const sel = document.getElementById("scholar-selector");
    sel.innerHTML = state.courses.map(item =>
      `<option value="${escapeHtml(item.id)}" ${item.id === c.id ? "selected" : ""} class="text-slate-900">👤 ${escapeHtml(item.name)}</option>`
    ).join("");

    // Hero Card
    document.getElementById("hero-lifespan").textContent = c.lifespan || "宗教學大師";
    document.getElementById("hero-tagline").textContent = c.tagline || "比較宗教學專題";
    document.getElementById("hero-name").textContent = c.name;
    document.getElementById("hero-en-name").textContent = c.englishName;
    document.getElementById("hero-bio").textContent = c.bio;
    document.getElementById("hero-asset-folder").textContent = c.assetFolder;
    document.getElementById("hero-keywords").innerHTML = (c.keywords || []).map(k =>
      `<span class="px-2.5 py-0.5 text-xs rounded-md bg-slate-100 text-slate-700 font-medium border border-slate-200/70"># ${escapeHtml(k)}</span>`
    ).join("");

    // 資料夾路徑提示
    const folder = c.assetFolder || `assets/${c.id}`;
    document.getElementById("video-folder-hint").textContent = `${folder}/video/`;
    document.getElementById("audio-folder-hint").textContent = `${folder}/audio/`;
    document.getElementById("slides-folder-hint").textContent = `${folder}/slides/`;
    document.getElementById("mindmap-folder-hint").textContent = `${folder}/mindmap/`;
    document.getElementById("papers-folder-hint").textContent = `${folder}/papers/`;
    document.getElementById("socratic-folder-hint").textContent = `${folder}/socratic-cards/`;

    // 頁尾統計
    document.getElementById("footer-course-count").textContent = `目前共收錄 ${state.courses.length} 位宗教學大師課程`;
    document.getElementById("tab-badge-papers").textContent = String(c.papers.length);

    renderHeroStats(c);
    await Promise.all([
      renderVideos(),
      renderAudiosAndModules(),
      renderSlides(),
      renderMindmaps(),
      renderPapers(),
      renderSocratic()
    ]);
  }

  function renderHeroStats(c) {
    const hasMedia = (list) => list.filter(x => Boolean(x.src || x.localKey)).length;
    const socraticReady = Boolean(c.socraticGame?.url || c.socraticGame?.localKey);
    const items = [
      { label: "影片摘要", ready: hasMedia(c.media.videos), total: c.media.videos.length, tab: "videos" },
      { label: "語音摘要", ready: hasMedia(c.media.audios), total: c.media.audios.length, tab: "audio" },
      { label: "課程簡報", ready: hasMedia(c.media.slides), total: c.media.slides.length, tab: "slides" },
      { label: "心智圖", ready: hasMedia(c.media.mindmaps), total: c.media.mindmaps.length, tab: "mindmap" },
      { label: "論文檔案", ready: c.papers.length, total: c.papers.length, tab: "papers", countOnly: true },
      { label: "提問卡", ready: socraticReady ? 1 : 0, total: 1, tab: "socratic" }
    ];

    document.getElementById("hero-stats-grid").innerHTML = items.map(it => {
      const done = it.countOnly ? it.ready > 0 : (it.total > 0 && it.ready > 0);
      const valText = it.countOnly ? `${it.ready} 筆` : `${it.ready}/${it.total}`;
      return `
        <button onclick="App.switchTab('${it.tab}')"
          class="p-2 rounded-lg border transition text-center ${done ? "bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50" : "bg-[#FAF8F5] border-slate-200/80 hover:bg-slate-100"}">
          <div class="text-sm font-bold ${done ? "text-emerald-700" : "text-[#1E3A5F]"}">${valText}</div>
          <div class="text-[11px] text-slate-500 mt-0.5">${it.label}</div>
        </button>
      `;
    }).join("");
  }

  function switchCourse(courseId) {
    if (!state.courses.some(c => c.id === courseId)) return;
    state.activeCourseId = courseId;
    state.activeVideoIdx = 0;
    state.activeAudioIdx = 0;
    state.activeSlideIdx = 0;
    state.activeMindmapIdx = 0;
    state.activePaperCategory = "全部";
    const searchEl = document.getElementById("paper-search-input");
    if (searchEl) searchEl.value = "";
    persist();
    renderAll();
    toast(`已切換課程：${getCourse().name}`, "info");
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab-panel").forEach(el => el.classList.add("hidden"));
    const target = document.getElementById(`tab-${tabName}`);
    if (target) target.classList.remove("hidden");

    document.querySelectorAll("#main-tabs .tab-btn").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.tab === tabName);
    });
  }

  // ==================== 分頁一：影片摘要 ====================
  async function renderVideos() {
    const c = getCourse();
    const videos = c.media.videos || [];
    if (state.activeVideoIdx >= videos.length) state.activeVideoIdx = 0;

    const listEl = document.getElementById("video-list");
    if (!videos.length) {
      listEl.innerHTML = `<div class="text-xs text-slate-400 text-center py-6">尚無影片項目，可點上方「＋ 新增影片」建立。</div>`;
    } else {
      listEl.innerHTML = videos.map((v, idx) => {
        const linked = Boolean(v.src || v.localKey);
        return `
          <button onclick="App.selectVideo(${idx})"
            class="w-full text-left p-3 rounded-xl border transition ${idx === state.activeVideoIdx ? "border-[#1E3A5F] bg-[#1E3A5F]/5 shadow-sm" : "border-slate-200 hover:bg-slate-50"}">
            <div class="flex items-start justify-between gap-2">
              <div class="font-bold text-sm text-[#1E3A5F] leading-snug">${escapeHtml(v.title)}</div>
              <span class="shrink-0 w-2 h-2 rounded-full mt-1.5 ${linked ? "bg-emerald-500" : "bg-slate-300"}" title="${linked ? "已載入影片" : "尚未連結檔案"}"></span>
            </div>
            ${v.moduleRef ? `<div class="text-[11px] text-amber-700 font-medium mt-1">📌 ${escapeHtml(v.moduleRef)}</div>` : ""}
            <div class="text-xs text-slate-500 mt-1 line-clamp-2">${escapeHtml(v.desc || "")}</div>
          </button>
        `;
      }).join("");
    }

    const current = videos[state.activeVideoIdx] || { title: "尚無影片項目", desc: "", moduleRef: "" };
    document.getElementById("active-video-title").textContent = current.title;
    document.getElementById("active-video-desc").textContent = current.desc || "";
    const modBadge = document.getElementById("active-video-module");
    modBadge.textContent = current.moduleRef || "課程影片";
    modBadge.classList.toggle("hidden", !current.moduleRef);

    const player = document.getElementById("video-player");
    const iframe = document.getElementById("video-iframe");
    const fileProtoCard = document.getElementById("video-fileproto-card");
    const fileProtoThumb = document.getElementById("video-fileproto-thumb");
    const fileProtoLink = document.getElementById("video-fileproto-link");
    const ph = document.getElementById("video-placeholder");
    const embedBar = document.getElementById("video-embed-bar");
    const embedHint = document.getElementById("video-embed-hint");
    const extLink = document.getElementById("video-external-link");

    const { url, sourceType } = await resolveMediaUrl(current);
    setSourceBadge("active-video-source-badge", sourceType);

    if (!url) {
      clearMediaSrc(player);
      player.classList.add("hidden");
      clearMediaSrc(iframe);
      iframe.classList.add("hidden");
      fileProtoCard.classList.add("hidden");
      embedBar.classList.add("hidden");
      ph.classList.remove("hidden");
      return;
    }

    const parsed = sourceType === "local" ? { mode: "video", url, rawUrl: url, provider: "file" } : parseVideoSource(url);
    ph.classList.add("hidden");
    if (parsed.mode === "iframe") {
      clearMediaSrc(player);
      player.classList.add("hidden");

      const isLocalFileProto = window.location.protocol === "file:";
      if (parsed.provider === "youtube" && isLocalFileProto) {
        clearMediaSrc(iframe);
        iframe.classList.add("hidden");
        fileProtoThumb.src = parsed.videoId ? `https://img.youtube.com/vi/${parsed.videoId}/hqdefault.jpg` : "";
        fileProtoLink.href = parsed.rawUrl || parsed.url;
        fileProtoCard.classList.remove("hidden");
        embedHint.textContent = "💡 目前網址列為 file://；改雙擊「啟動網站（支援YouTube內嵌）.bat」以 http://127.0.0.1:8765 開啟即可直接內嵌播放。";
      } else {
        fileProtoCard.classList.add("hidden");
        setMediaSrc(iframe, parsed.url);
        iframe.classList.remove("hidden");
        embedHint.textContent = "已透過內嵌播放器載入外部影片（若出現限制或原作者關閉嵌入，請點右側按鈕開啟）";
      }
      extLink.href = parsed.rawUrl || parsed.url;
      embedBar.classList.remove("hidden");
    } else {
      clearMediaSrc(iframe);
      iframe.classList.add("hidden");
      fileProtoCard.classList.add("hidden");
      embedBar.classList.add("hidden");
      setMediaSrc(player, parsed.url);
      player.classList.remove("hidden");
    }
  }

  function selectVideo(idx) {
    state.activeVideoIdx = idx;
    renderVideos();
  }

  // ==================== 分頁二：語音摘要與學習單元 ====================
  async function renderAudiosAndModules() {
    const c = getCourse();
    const audios = c.media.audios || [];
    if (state.activeAudioIdx >= audios.length) state.activeAudioIdx = 0;

    const listWrap = document.getElementById("audio-list-wrap");
    const listEl = document.getElementById("audio-list");
    const countEl = document.getElementById("audio-count");
    if (audios.length > 1) {
      if (listWrap) listWrap.classList.remove("hidden");
      if (countEl) countEl.textContent = String(audios.length);
      listEl.innerHTML = audios.map((a, idx) => {
        const active = idx === state.activeAudioIdx;
        const linked = Boolean(a.src || a.localKey);
        return `
          <button onclick="App.selectAudio(${idx})"
            class="text-left p-2.5 rounded-xl border transition ${active ? "bg-[#1E3A5F] text-white border-[#1E3A5F] shadow-sm" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-amber-300"}">
            <div class="flex items-center justify-between gap-1.5">
              <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${active ? "bg-amber-500 text-white" : "bg-amber-50 text-amber-800"}">${escapeHtml(a.moduleRef || `EP ${String(idx + 1).padStart(2, "0")}`)}</span>
              <span class="w-2 h-2 rounded-full shrink-0 ${linked ? (active ? "bg-emerald-300" : "bg-emerald-500") : "bg-slate-300"}"></span>
            </div>
            <div class="font-bold text-xs mt-1.5 leading-snug line-clamp-2">🎧 ${escapeHtml(a.title)}</div>
          </button>
        `;
      }).join("");
    } else if (listWrap) {
      listWrap.classList.add("hidden");
    }

    const current = audios[state.activeAudioIdx] || { title: "尚無語音摘要", desc: "", moduleRef: "" };
    document.getElementById("audio-title").textContent = current.title;
    document.getElementById("audio-desc").textContent = current.desc || "";
    const modBadge = document.getElementById("audio-module-badge");
    modBadge.textContent = current.moduleRef || "";
    modBadge.classList.toggle("hidden", !current.moduleRef);

    const player = document.getElementById("audio-player");
    const ctrlBar = document.getElementById("audio-controls-bar");
    const embedWrap = document.getElementById("audio-embed-wrap");
    const audioIframe = document.getElementById("audio-iframe");
    const embedHint = document.getElementById("audio-embed-hint");
    const extLink = document.getElementById("audio-external-link");
    const ph = document.getElementById("audio-placeholder");
    const coverWrap = document.getElementById("audio-cover-wrap");
    const coverImg = document.getElementById("audio-cover-img");
    const urlInput = document.getElementById("audio-url-input");

    if (urlInput) {
      urlInput.value = current.src || "";
    }

    const coverUrl = await resolveCoverUrl(current);
    if (coverUrl) {
      setMediaSrc(coverImg, coverUrl);
      coverWrap.classList.remove("hidden");
    } else {
      clearMediaSrc(coverImg);
      coverWrap.classList.add("hidden");
    }

    const { url, sourceType } = await resolveMediaUrl(current);
    setSourceBadge("audio-source-badge", sourceType);

    if (!url) {
      clearMediaSrc(player);
      player.classList.add("hidden");
      ctrlBar.classList.add("hidden");
      clearMediaSrc(audioIframe);
      embedWrap.classList.add("hidden");
      ph.classList.remove("hidden");
    } else {
      const parsed = sourceType === "local"
        ? { mode: "audio", url, rawUrl: url, height: 0, label: "" }
        : parseAudioSource(url);

      ph.classList.add("hidden");
      if (parsed.mode === "iframe") {
        clearMediaSrc(player);
        player.classList.add("hidden");
        ctrlBar.classList.add("hidden");

        audioIframe.style.height = `${parsed.height || 232}px`;
        setMediaSrc(audioIframe, parsed.url);
        embedHint.textContent = parsed.label || "外部網頁播放器";
        extLink.href = parsed.rawUrl || parsed.url;
        embedWrap.classList.remove("hidden");
      } else {
        clearMediaSrc(audioIframe);
        embedWrap.classList.add("hidden");

        setMediaSrc(player, parsed.url);
        player.playbackRate = state.audioSpeed;
        player.classList.remove("hidden");
        ctrlBar.classList.remove("hidden");
      }
    }

    // 學習單元卡片
    const modGrid = document.getElementById("module-outline-grid");
    if (!c.modules.length) {
      modGrid.innerHTML = `<div class="col-span-full text-center py-6 text-xs text-slate-400 bg-[#FAF8F5] rounded-xl border border-dashed border-slate-300">尚未建立學習單元，可於「課程管理與抽換」新增單元導讀。</div>`;
    } else {
      modGrid.innerHTML = c.modules.map((m, i) => `
        <div class="p-4 rounded-xl border border-slate-200 bg-[#FAF8F5] hover:border-amber-300/80 transition space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div class="font-bold text-sm text-[#1E3A5F]">${escapeHtml(m.title)}</div>
            <span class="shrink-0 text-[10px] font-mono text-slate-400 bg-white px-1.5 py-0.5 rounded border border-slate-200">#${i + 1}</span>
          </div>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(m.summary || "")}</p>
          ${m.sourceRef ? `<div class="text-[11px] text-slate-400 pt-1">📖 ${escapeHtml(m.sourceRef)}</div>` : ""}
        </div>
      `).join("");
    }
  }

  function selectAudio(idx) {
    state.activeAudioIdx = idx;
    renderAudiosAndModules();
  }

  function seekAudio(delta) {
    const player = document.getElementById("audio-player");
    if (!player || !player.src) return;
    player.currentTime = Math.max(0, Math.min(player.duration || Infinity, player.currentTime + delta));
  }

  function setAudioSpeed(rate) {
    state.audioSpeed = rate;
    const player = document.getElementById("audio-player");
    if (player) player.playbackRate = rate;
    document.querySelectorAll(".speed-btn").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.speed) === rate);
    });
  }

  async function openAudioCoverLightbox() {
    const current = getCourse().media.audios[state.activeAudioIdx];
    const coverUrl = await resolveCoverUrl(current);
    if (!coverUrl) return;
    openPreviewModal({
      title: `${current.title || "語音摘要"}（封面圖）`,
      url: coverUrl,
      kind: "image",
      fileName: current.coverFileName || `${current.title || "podcast-cover"}.jpg`,
      allowReplaceAudioCover: true
    });
  }

  async function uploadActiveAudioCover(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const c = getCourse();
    if (!c.media.audios.length) {
      c.media.audios.push({
        id: uid("aud"),
        title: "語音摘要",
        src: "",
        cover: "",
        localKey: "",
        moduleRef: "",
        desc: ""
      });
      state.activeAudioIdx = 0;
    }

    const item = c.media.audios[state.activeAudioIdx];
    const key = `${c.id}:audio-cover:${item.id}`;
    const saved = await CourseStorage.saveSmartFile(key, file, { oldKey: item.coverLocalKey });
    item.coverLocalKey = key;
    item.coverFileName = file.name;
    persist();
    await renderAll();

    // 若預覽燈箱正開啟中，同步即時更新大圖與下載連結
    const modal = document.getElementById("modal-preview");
    if (modal && !modal.classList.contains("hidden")) {
      openPreviewModal({
        title: `${item.title || "語音摘要"}（封面圖）`,
        url: saved.url,
        kind: "image",
        fileName: file.name,
        allowReplaceAudioCover: true
      });
    }
    toast(`✅ 已更換封面新圖「${file.name}」（重整頁面亦會保留）`, "success");
  }

  function toggleAudioUrlPanel(forceOpen) {
    const panel = document.getElementById("audio-url-panel");
    if (!panel) return;
    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !shouldOpen);
    if (shouldOpen) {
      const input = document.getElementById("audio-url-input");
      const current = getCourse().media.audios[state.activeAudioIdx];
      if (input) {
        input.value = current?.src || "";
        input.focus();
      }
    }
  }

  async function applyAudioUrl() {
    const input = document.getElementById("audio-url-input");
    if (!input) return;
    const val = input.value.trim();
    const c = getCourse();

    if (!c.media.audios.length) {
      c.media.audios.push({
        id: uid("aud"),
        title: "網路語音摘要",
        src: "",
        cover: "",
        localKey: "",
        moduleRef: "線上串流",
        desc: ""
      });
      state.activeAudioIdx = 0;
    }

    const item = c.media.audios[state.activeAudioIdx];
    // 切換為網路網址／路徑時清除本機暫存鍵，確保立即播放新設定的網址
    if (val && item.localKey) {
      await CourseStorage.deleteLocalFile(item.localKey);
      item.localKey = "";
    }
    item.src = val;
    persist();
    await renderAll();
    toggleAudioUrlPanel(false);
    toast(val ? "已套用語音路徑／網路串流網址" : "已清除語音路徑設定", val ? "success" : "info");
  }

  // ==================== 分頁三：課程簡報 ====================
  async function renderSlides() {
    const c = getCourse();
    const slides = c.media.slides || [];
    if (state.activeSlideIdx >= slides.length) state.activeSlideIdx = 0;

    const listEl = document.getElementById("slides-list");
    if (!slides.length) {
      listEl.innerHTML = `<div class="text-xs text-slate-400 text-center py-4">尚無簡報項目</div>`;
    } else {
      listEl.innerHTML = slides.map((s, idx) => {
        const linked = Boolean(s.src || s.localKey);
        return `
          <button onclick="App.selectSlide(${idx})"
            class="w-full text-left p-3 rounded-xl border transition ${idx === state.activeSlideIdx ? "border-[#1E3A5F] bg-[#1E3A5F]/5" : "border-slate-200 hover:bg-slate-50"}">
            <div class="flex items-start justify-between gap-2">
              <div class="font-bold text-xs sm:text-sm text-[#1E3A5F]">${escapeHtml(s.title)}</div>
              <span class="shrink-0 w-2 h-2 rounded-full mt-1 ${linked ? "bg-emerald-500" : "bg-slate-300"}"></span>
            </div>
            ${s.pageCount ? `<div class="text-[11px] text-slate-400 mt-1">共 ${escapeHtml(s.pageCount)} 頁</div>` : ""}
          </button>
        `;
      }).join("");
    }

    const current = slides[state.activeSlideIdx] || { title: "尚無課程簡報", desc: "" };
    document.getElementById("active-slide-title").textContent = current.title;
    document.getElementById("active-slide-desc").textContent = current.desc || "";

    const viewer = document.getElementById("slide-viewer");
    const ph = document.getElementById("slide-placeholder");
    const openLink = document.getElementById("slide-open-link");
    const dlLink = document.getElementById("slide-download-link");

    const { url, sourceType } = await resolveMediaUrl(current);
    if (!url) {
      clearMediaSrc(viewer);
      viewer.classList.add("hidden");
      ph.classList.remove("hidden");
      openLink.classList.add("hidden");
      dlLink.classList.add("hidden");
      return;
    }

    const parsed = sourceType === "local"
      ? { embedUrl: url, rawUrl: url, isExternalEmbed: false }
      : parseSlideSource(url);

    setMediaSrc(viewer, parsed.embedUrl);
    viewer.classList.remove("hidden");
    ph.classList.add("hidden");

    openLink.href = parsed.rawUrl;
    openLink.classList.remove("hidden");

    if (!parsed.isExternalEmbed) {
      dlLink.href = parsed.rawUrl;
      dlLink.download = `${current.title || "課程簡報"}.pdf`;
      dlLink.classList.remove("hidden");
    } else {
      dlLink.classList.add("hidden");
    }
  }

  function selectSlide(idx) {
    state.activeSlideIdx = idx;
    renderSlides();
  }

  // ==================== 分頁四：互動心智圖 ====================
  async function renderMindmaps() {
    const c = getCourse();
    const mindmaps = c.media.mindmaps || [];
    if (state.activeMindmapIdx >= mindmaps.length) state.activeMindmapIdx = 0;

    const listEl = document.getElementById("mindmap-list");
    if (mindmaps.length > 1) {
      listEl.classList.remove("hidden");
      listEl.innerHTML = mindmaps.map((m, idx) => `
        <button onclick="App.selectMindmap(${idx})"
          class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${idx === state.activeMindmapIdx ? "bg-[#1E3A5F] text-white border-[#1E3A5F]" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}">
          🧠 ${escapeHtml(m.title)}
        </button>
      `).join("");
    } else {
      listEl.classList.add("hidden");
    }

    const current = mindmaps[state.activeMindmapIdx] || { title: "尚無心智圖", desc: "" };
    document.getElementById("active-mindmap-title").textContent = current.title;
    document.getElementById("active-mindmap-desc").textContent = current.desc || "";

    const stage = document.getElementById("mindmap-stage");
    const img = document.getElementById("mindmap-img");
    const iframe = document.getElementById("mindmap-iframe");
    const ph = document.getElementById("mindmap-placeholder");
    const fsBtn = document.getElementById("mindmap-fullscreen-btn");
    const openLink = document.getElementById("mindmap-open-link");
    const imgControls = document.getElementById("mindmap-image-controls");
    const htmlHint = document.getElementById("mindmap-html-hint");
    const dragHint = document.getElementById("mindmap-drag-hint");

    const { url, sourceType } = await resolveMediaUrl(current);
    setSourceBadge("mindmap-source-badge", sourceType);
    state.mindmap.currentUrl = url;

    if (!url) {
      state.mindmap.currentMode = "none";
      stage.classList.remove("is-image-mode");
      clearMediaSrc(img);
      img.classList.add("hidden");
      clearMediaSrc(iframe);
      iframe.classList.add("hidden");
      ph.classList.remove("hidden");
      fsBtn.classList.add("hidden");
      openLink.classList.add("hidden");
      imgControls.classList.remove("hidden");
      htmlHint.classList.add("hidden");
      dragHint.classList.remove("hidden");
      resetMindmapView();
      return;
    }

    // 判斷是否為 HTML 互動心智圖（支援本機上傳 .html / 相對路徑 .html / 一般網頁網址）
    let localRecord = null;
    if (sourceType === "local" && current.localKey) {
      localRecord = await CourseStorage.getLocalFileRecord(current.localKey);
    }
    const hintName = (current.fileName || localRecord?.name || current.src || "").toLowerCase();
    const hintType = (current.fileType || localRecord?.type || "").toLowerCase();
    const isImageExt = /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(hintName);
    const isHtml =
      hintType.includes("text/html") ||
      /\.html?(\?.*)?$/i.test(hintName) ||
      (sourceType === "path" && /^https?:\/\//i.test(url) && !isImageExt);

    ph.classList.add("hidden");
    fsBtn.classList.remove("hidden");
    openLink.href = url;
    openLink.classList.remove("hidden");

    if (isHtml) {
      state.mindmap.currentMode = "html";
      stage.classList.remove("is-image-mode");
      clearMediaSrc(img);
      img.classList.add("hidden");
      setMediaSrc(iframe, url);
      iframe.classList.remove("hidden");
      imgControls.classList.add("hidden");
      htmlHint.classList.remove("hidden");
      dragHint.classList.add("hidden");
    } else {
      const changedImg = img.dataset.loadedSrc !== url;
      state.mindmap.currentMode = "image";
      stage.classList.add("is-image-mode");
      clearMediaSrc(iframe);
      iframe.classList.add("hidden");
      setMediaSrc(img, url);
      img.classList.remove("hidden");
      imgControls.classList.remove("hidden");
      htmlHint.classList.add("hidden");
      dragHint.classList.remove("hidden");
      if (changedImg) resetMindmapView();
    }
  }

  function selectMindmap(idx) {
    state.activeMindmapIdx = idx;
    renderMindmaps();
  }

  function applyMindmapTransform() {
    const img = document.getElementById("mindmap-img");
    if (img) {
      img.style.transform = `translate(${state.mindmap.x}px, ${state.mindmap.y}px) scale(${state.mindmap.scale})`;
    }
    const label = document.getElementById("mindmap-zoom-label");
    if (label) {
      label.textContent = `${Math.round(state.mindmap.scale * 100)}%`;
    }
  }

  function zoomMindmap(delta) {
    state.mindmap.scale = Math.max(0.4, Math.min(4, Number((state.mindmap.scale + delta).toFixed(2))));
    applyMindmapTransform();
  }

  function resetMindmapView() {
    state.mindmap.scale = 1;
    state.mindmap.x = 0;
    state.mindmap.y = 0;
    applyMindmapTransform();
  }

  function bindMindmapInteractions() {
    const stage = document.getElementById("mindmap-stage");
    if (!stage) return;

    stage.addEventListener("wheel", (e) => {
      if (state.mindmap.currentMode !== "image" || !state.mindmap.currentUrl) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      zoomMindmap(delta);
    }, { passive: false });

    stage.addEventListener("pointerdown", (e) => {
      if (state.mindmap.currentMode !== "image" || !state.mindmap.currentUrl) return;
      state.mindmap.isDragging = true;
      state.mindmap.startX = e.clientX - state.mindmap.x;
      state.mindmap.startY = e.clientY - state.mindmap.y;
      stage.classList.add("is-dragging");
      stage.setPointerCapture(e.pointerId);
    });

    stage.addEventListener("pointermove", (e) => {
      if (!state.mindmap.isDragging) return;
      state.mindmap.x = e.clientX - state.mindmap.startX;
      state.mindmap.y = e.clientY - state.mindmap.startY;
      applyMindmapTransform();
    });

    const endDrag = () => {
      state.mindmap.isDragging = false;
      stage.classList.remove("is-dragging");
    };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
  }

  function openMindmapLightbox() {
    if (!state.mindmap.currentUrl) return;
    const current = getCourse().media.mindmaps[state.activeMindmapIdx];
    const isHtml = state.mindmap.currentMode === "html";
    openPreviewModal({
      title: current?.title || "心智圖檢視",
      url: state.mindmap.currentUrl,
      kind: isHtml ? "html" : "image",
      fileName: current?.fileName || `${current?.title || "mindmap"}.${isHtml ? "html" : "png"}`
    });
  }

  // ==================== 分頁五：檔案與論文分享區 ====================
  function renderPapers() {
    const c = getCourse();
    const papers = c.papers || [];

    // 分類按鈕
    const filterWrap = document.getElementById("paper-category-filters");
    filterWrap.innerHTML = PAPER_CATEGORIES.map(cat => {
      const count = cat === "全部" ? papers.length : papers.filter(p => p.category === cat).length;
      const active = state.activePaperCategory === cat;
      return `
        <button onclick="App.setPaperCategory('${escapeHtml(cat)}')"
          class="px-3 py-1 rounded-full text-xs font-semibold border transition ${active ? "bg-[#1E3A5F] text-white border-[#1E3A5F]" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}">
          ${escapeHtml(cat)} <span class="opacity-75">(${count})</span>
        </button>
      `;
    }).join("");

    const query = (document.getElementById("paper-search-input")?.value || "").trim().toLowerCase();
    const filtered = papers.filter(p => {
      const matchCat = state.activePaperCategory === "全部" || p.category === state.activePaperCategory;
      const hay = `${p.title} ${p.authorYear} ${p.desc} ${p.category} ${p.fileName}`.toLowerCase();
      return matchCat && (!query || hay.includes(query));
    });

    const listEl = document.getElementById("papers-list");
    if (!papers.length) {
      listEl.innerHTML = `
        <div class="col-span-full text-center py-12 px-6 bg-[#FAF8F5] rounded-2xl border border-slate-200 space-y-2.5">
          <div class="text-4xl">📚</div>
          <p class="text-sm font-bold text-[#1E3A5F]">目前尚未新增任何檔案或論文</p>
          <p class="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            你可以直接將 PDF、論文、講義拖曳到上方虛線區即時展示，或點擊右上角「➕ 新增檔案／論文分享」填寫檔案路徑與外部雲端連結（Google 雲端硬碟、學術資料庫、NotebookLM 等）。
          </p>
        </div>
      `;
      return;
    }

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="col-span-full text-center py-10 text-sm text-slate-400">
          找不到符合篩選條件的檔案或論文。
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(p => {
      const isExternal = /^https?:\/\//i.test(p.src || "");
      const isLocal = Boolean(p.localKey);
      const badgeLabel = isLocal ? "本機檔案" : (isExternal ? "外部連結" : "課程資料夾檔案");
      const badgeCls = isLocal
        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
        : (isExternal ? "bg-sky-50 text-sky-700 border-sky-200" : "bg-amber-50 text-amber-800 border-amber-200");

      return `
        <article class="p-4 rounded-xl border border-slate-200 bg-[#FAF8F5] hover:border-amber-300/80 transition flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 text-[11px] font-bold rounded-md bg-[#1E3A5F] text-white">${escapeHtml(p.category || "其他資料")}</span>
                <span class="px-2 py-0.5 text-[11px] font-semibold rounded-md border ${badgeCls}">${badgeLabel}</span>
              </div>
              <button onclick="App.deletePaper('${escapeHtml(p.id)}')" class="text-xs text-slate-400 hover:text-rose-600 transition" title="移除此項目">🗑️ 移除</button>
            </div>
            <h4 class="font-bold text-sm sm:text-base text-[#1E3A5F] leading-snug">${escapeHtml(p.title)}</h4>
            ${p.authorYear ? `<div class="text-xs font-medium text-slate-500">✍️ ${escapeHtml(p.authorYear)}</div>` : ""}
            ${p.desc ? `<p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(p.desc)}</p>` : ""}
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
            <button onclick="App.openPaper('${escapeHtml(p.id)}', 'preview')"
              class="px-3 py-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#152A45] text-white text-xs font-semibold transition">
              ${isExternal ? "🔗 開啟連結" : "👁 線上預覽"}
            </button>
            ${!isExternal ? `
              <button onclick="App.openPaper('${escapeHtml(p.id)}', 'download')"
                class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition">
                ⬇ 下載檔案
              </button>
            ` : ""}
          </div>
        </article>
      `;
    }).join("");
  }

  function setPaperCategory(cat) {
    state.activePaperCategory = cat;
    renderPapers();
  }

  function bindPaperDropzone() {
    const dz = document.getElementById("paper-dropzone");
    if (!dz) return;

    ["dragenter", "dragover"].forEach(ev => {
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.add("is-dragover");
      });
    });

    ["dragleave", "drop"].forEach(ev => {
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.remove("is-dragover");
      });
    });

    dz.addEventListener("drop", async (e) => {
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) {
        await addLocalPaperFiles(files);
      }
    });
  }

  async function quickUploadPapers(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length) {
      await addLocalPaperFiles(files);
    }
  }

  async function addLocalPaperFiles(files) {
    const c = getCourse();
    for (const file of files) {
      const key = `${c.id}:paper:${uid("f")}`;
      await CourseStorage.saveLocalFile(key, file);
      const baseTitle = file.name.replace(/\.[^.]+$/, "");
      c.papers.unshift({
        id: uid("paper"),
        title: baseTitle,
        category: /\.pdf$/i.test(file.name) ? "期刊論文" : "課程講義",
        authorYear: `本機上傳（${CourseStorage.formatBytes(file.size)}）`,
        src: "",
        localKey: key,
        fileName: file.name,
        fileType: file.type || "",
        desc: ""
      });
    }
    persist();
    renderAll();
    toast(`已加入 ${files.length} 份本機檔案至分享區（重整頁面亦會保留）`, "success");
  }

  async function openPaper(paperId, action) {
    const c = getCourse();
    const paper = c.papers.find(p => p.id === paperId);
    if (!paper) return;

    const { url, sourceType } = await resolveMediaUrl(paper);
    if (!url) {
      toast("此項目尚未連結有效檔案或網址", "warning");
      return;
    }

    const isExternal = sourceType === "path" && /^https?:\/\//i.test(url);
    if (isExternal) {
      window.open(url, "_blank", "noopener");
      return;
    }

    if (action === "download") {
      const a = document.createElement("a");
      a.href = url;
      a.download = paper.fileName || `${paper.title || "resource"}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    // 判斷預覽類型
    const hintName = (paper.fileName || paper.src || "").toLowerCase();
    const isImage = (paper.fileType || "").startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/i.test(hintName);
    const isPdf = (paper.fileType || "") === "application/pdf" || /\.pdf$/i.test(hintName);

    if (isImage) {
      openPreviewModal({ title: paper.title, url, kind: "image", fileName: paper.fileName || paper.title });
    } else if (isPdf) {
      openPreviewModal({ title: paper.title, url, kind: "pdf", fileName: paper.fileName || `${paper.title}.pdf` });
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  async function deletePaper(paperId) {
    if (!confirm("確定要從此課程移除這筆檔案／論文資料嗎？")) return;
    const c = getCourse();
    const idx = c.papers.findIndex(p => p.id === paperId);
    if (idx === -1) return;
    const [removed] = c.papers.splice(idx, 1);
    if (removed?.localKey) {
      await CourseStorage.deleteLocalFile(removed.localKey);
    }
    persist();
    renderAll();
    toast("已移除該筆檔案／論文資料", "info");
  }

  // ==================== 分頁六：蘇格拉底提問卡遊戲整合 ====================
  async function renderSocratic() {
    const c = getCourse();
    const game = c.socraticGame || {};
    document.getElementById("socratic-title").textContent = game.title || "蘇格拉底式提問卡遊戲";
    document.getElementById("socratic-desc").textContent = game.desc || "";

    const iframe = document.getElementById("socratic-iframe");
    const ph = document.getElementById("socratic-placeholder");
    const fsBtn = document.getElementById("socratic-fullscreen-btn");
    const extLink = document.getElementById("socratic-external-link");

    let url = "";
    let sourceType = "none";
    if (game.localKey) {
      const localUrl = await CourseStorage.getLocalFileUrl(game.localKey);
      if (localUrl) {
        url = localUrl;
        sourceType = "local";
      }
    }
    if (!url && game.url && game.url.trim()) {
      url = game.url.trim();
      sourceType = "path";
    }

    setSourceBadge("socratic-source-badge", sourceType);

    if (url) {
      setMediaSrc(iframe, url);
      iframe.classList.remove("hidden");
      ph.classList.add("hidden");
      fsBtn.classList.remove("hidden");
      extLink.href = url;
      extLink.classList.remove("hidden");
    } else {
      clearMediaSrc(iframe);
      iframe.classList.add("hidden");
      ph.classList.remove("hidden");
      fsBtn.classList.add("hidden");
      extLink.classList.add("hidden");
    }
  }

  async function uploadLocalSocraticHtml(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const c = getCourse();
    const key = `${c.id}:socratic:${uid("html")}`;
    await CourseStorage.saveSmartFile(key, file, { oldKey: c.socraticGame.localKey, forceHtmlIfExt: true });
    c.socraticGame.localKey = key;
    c.socraticGame.fileName = file.name;
    persist();
    await renderAll();
    toast(`已嵌入本機提問卡網頁「${file.name}」`, "success");
  }

  function toggleSocraticFullscreen() {
    const wrap = document.getElementById("socratic-container");
    if (!wrap) return;
    state.socraticFullscreen = !state.socraticFullscreen;
    wrap.classList.toggle("socratic-fullscreen", state.socraticFullscreen);
    const btn = document.getElementById("socratic-fullscreen-btn");
    if (btn) {
      btn.textContent = state.socraticFullscreen ? "✕ 離開全螢幕" : "⛶ 全螢幕切換";
    }
  }

  // ==================== 本機媒體快速載入（存入 IndexedDB） ====================
  async function uploadLocalMedia(type, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const c = getCourse();
    const map = {
      video: { arr: c.media.videos, idxKey: "activeVideoIdx", label: "影片" },
      audio: { arr: c.media.audios, idxKey: "activeAudioIdx", label: "語音" },
      slide: { arr: c.media.slides, idxKey: "activeSlideIdx", label: "簡報 PDF" },
      mindmap: { arr: c.media.mindmaps, idxKey: "activeMindmapIdx", label: "心智圖" }
    };
    const cfg = map[type];
    if (!cfg) return;

    if (!cfg.arr.length) {
      cfg.arr.push({
        id: uid(type),
        title: file.name.replace(/\.[^.]+$/, ""),
        src: "",
        localKey: "",
        desc: "本機載入之教材檔案"
      });
      state[cfg.idxKey] = 0;
    }

    const item = cfg.arr[state[cfg.idxKey]];
    const key = `${c.id}:${type}:${item.id}`;
    const saved = await CourseStorage.saveSmartFile(key, file, {
      oldKey: item.localKey,
      forceHtmlIfExt: type === "mindmap"
    });
    item.localKey = key;
    item.fileName = saved.fileName;
    item.fileType = saved.fileType;
    persist();
    await renderAll();
    toast(
      saved.persisted
        ? `已載入本機${cfg.label}「${file.name}」（已暫存於瀏覽器，重整不遺失）`
        : `已載入本機${cfg.label}「${file.name}」（目前為記憶體暫存模式）`,
      "success"
    );
  }

  // ==================== 預覽燈箱 ====================
  function openPreviewModal({ title, url, kind, fileName, allowReplaceAudioCover = false }) {
    const modal = document.getElementById("modal-preview");
    const titleEl = document.getElementById("preview-modal-title");
    const replaceEl = document.getElementById("preview-modal-replace-cover");
    const openEl = document.getElementById("preview-modal-open");
    const dlEl = document.getElementById("preview-modal-download");
    const bodyEl = document.getElementById("preview-modal-body");

    titleEl.textContent = title || "檔案預覽";
    if (replaceEl) replaceEl.classList.toggle("hidden", !allowReplaceAudioCover);
    if (openEl) {
      openEl.href = url;
      openEl.classList.toggle("hidden", allowReplaceAudioCover);
    }
    dlEl.href = url;
    dlEl.download = fileName || "download";

    if (kind === "image") {
      bodyEl.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(title)}" class="max-w-full max-h-full object-contain rounded-lg shadow-md" />`;
    } else {
      bodyEl.innerHTML = `<iframe src="${escapeHtml(url)}" class="w-full h-full border-0 rounded-lg bg-white"></iframe>`;
    }
    modal.classList.remove("hidden");
  }

  function closePreviewModal() {
    document.getElementById("modal-preview").classList.add("hidden");
    document.getElementById("preview-modal-body").innerHTML = "";
  }

  function bindGlobalShortcuts() {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.socraticFullscreen) toggleSocraticFullscreen();
        closePreviewModal();
        if (window.CourseManager) CourseManager.close();
      }
    });
  }

  // 對外暴露給 UI 與 manager.js 使用
  return {
    state,
    PAPER_CATEGORIES,
    escapeHtml,
    uid,
    normalizeCourse,
    getCourse,
    persist,
    toast,
    init,
    renderAll,
    switchCourse,
    switchTab,
    selectVideo,
    selectAudio,
    seekAudio,
    setAudioSpeed,
    openAudioCoverLightbox,
    uploadActiveAudioCover,
    toggleAudioUrlPanel,
    applyAudioUrl,
    selectSlide,
    selectMindmap,
    zoomMindmap,
    resetMindmapView,
    openMindmapLightbox,
    renderPapers,
    setPaperCategory,
    quickUploadPapers,
    openPaper,
    deletePaper,
    uploadLocalMedia,
    uploadLocalSocraticHtml,
    toggleSocraticFullscreen,
    openPreviewModal,
    closePreviewModal
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  App.init();
});
