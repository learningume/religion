/**
 * 教師課程管理與大師抽換中心
 * 支援：
 * 1. 編輯目前大師資訊、新增宗教學大師課程、複製範本、刪除課程
 * 2. 學習單元增刪與排序
 * 3. 影片、語音、簡報、心智圖、蘇格拉底提問卡路徑／網址／本機上傳管理
 * 4. 檔案與論文分享區管理
 * 5. 一鍵匯出 courses.js（發布專用）、courses.json 備份、單一大師課程包匯出／匯入
 */

const CourseManager = (() => {
  let activeTab = "courses";
  let isDirty = false;
  let lastSavedAt = "";

  function nowTimeText() {
    return new Date().toLocaleTimeString("zh-TW", { hour12: false });
  }

  function updateSaveStatusUI(customMsg) {
    const el = document.getElementById("manager-save-status");
    if (!el) return;
    if (isDirty) {
      el.className = "text-xs font-bold text-amber-700 flex items-center gap-1.5";
      el.innerHTML = `<span>🟡</span><span>有尚未按「確定儲存」的修改，請點擊右側按鈕確認保存</span>`;
    } else {
      const msg = customMsg || (lastSavedAt ? `已確定儲存（${lastSavedAt}）` : "目前設定已同步儲存");
      el.className = "text-xs font-semibold text-emerald-700 flex items-center gap-1.5";
      el.innerHTML = `<span>🟢</span><span>${App.escapeHtml(msg)}</span>`;
    }
  }

  function markDirty() {
    isDirty = true;
    updateSaveStatusUI();
  }

  function markSaved(label) {
    isDirty = false;
    lastSavedAt = nowTimeText();
    updateSaveStatusUI(label ? `${label}（${lastSavedAt}）` : `已確定儲存（${lastSavedAt}）`);
  }

  function open(tabName = "courses") {
    activeTab = tabName;
    isDirty = false;
    document.getElementById("modal-manager").classList.remove("hidden");
    switchTab(tabName);
    updateSaveStatusUI();
  }

  function close() {
    if (isDirty) {
      if (confirm("您尚有剛編輯但未按「確定儲存」的內容，是否要先確定儲存再關閉？")) {
        saveAllChanges(true);
        return;
      }
      isDirty = false;
    }
    document.getElementById("modal-manager").classList.add("hidden");
  }

  async function switchTab(tabName) {
    // 切換分頁前若使用者剛改了欄位但未點確定儲存，先自動收集當前分頁變更或維持狀態
    if (isDirty && tabName !== activeTab) {
      await collectCurrentTabEdits(false);
    }
    activeTab = tabName;
    document.querySelectorAll(".mgr-tab-btn").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.mgrTab === tabName);
    });
    await renderBody();
    updateSaveStatusUI();
  }

  async function collectCurrentTabEdits(showToast = true) {
    const c = App.getCourse();
    let changed = false;

    if (activeTab === "courses") {
      const nameEl = document.getElementById("edit-c-name");
      if (nameEl) {
        c.name = nameEl.value.trim() || c.name;
        c.englishName = (document.getElementById("edit-c-en")?.value || "").trim();
        c.lifespan = (document.getElementById("edit-c-life")?.value || "").trim();
        c.assetFolder = (document.getElementById("edit-c-folder")?.value || "").trim() || `assets/${c.id}`;
        c.tagline = (document.getElementById("edit-c-tagline")?.value || "").trim();
        c.bio = (document.getElementById("edit-c-bio")?.value || "").trim();
        c.keywords = (document.getElementById("edit-c-keywords")?.value || "")
          .split(/[、,，]/)
          .map(s => s.trim())
          .filter(Boolean);
        changed = true;
      }
    } else if (activeTab === "media") {
      // 收集蘇格拉底提問卡欄位
      for (const el of document.querySelectorAll("[data-socratic-field]")) {
        const field = el.dataset.socraticField;
        const val = el.value.trim();
        if (c.socraticGame[field] !== val) {
          c.socraticGame[field] = val;
          changed = true;
          if (field === "url" && val && c.socraticGame.localKey) {
            await CourseStorage.deleteLocalFile(c.socraticGame.localKey);
            c.socraticGame.localKey = "";
            c.socraticGame.fileName = "";
          }
        }
      }

      // 收集所有影音、簡報、心智圖欄位
      const mediaInputs = document.querySelectorAll("[data-media-kind]");
      for (const el of mediaInputs) {
        const kind = el.dataset.mediaKind;
        const idx = Number(el.dataset.mediaIdx);
        const field = el.dataset.mediaField;
        const item = c.media[kind]?.[idx];
        if (!item) continue;
        const val = el.value.trim();
        if (item[field] !== val) {
          item[field] = val;
          changed = true;
          if (field === "src" && val && item.localKey) {
            await CourseStorage.deleteLocalFile(item.localKey);
            item.localKey = "";
          }
          if (field === "cover" && val && item.coverLocalKey) {
            await CourseStorage.deleteLocalFile(item.coverLocalKey);
            item.coverLocalKey = "";
            item.coverFileName = "";
          }
        }
      }
    }

    App.persist();
    await App.renderAll();
    markSaved("已確定儲存全部連結與檔案設定");
    if (showToast) {
      App.toast(changed ? "✅ 已確定儲存所有變更並更新網站！" : "✅ 確認完成：目前所有設定皆已妥善儲存！", "success");
    }
  }

  async function saveAllChanges(shouldClose = false) {
    await collectCurrentTabEdits(true);
    if (shouldClose) {
      document.getElementById("modal-manager").classList.add("hidden");
    } else {
      await renderBody();
      updateSaveStatusUI();
    }
  }

  async function renderBody() {
    const body = document.getElementById("manager-body");
    if (!body) return;
    if (activeTab === "courses") body.innerHTML = renderCoursesTab();
    else if (activeTab === "modules") body.innerHTML = renderModulesTab();
    else if (activeTab === "media") body.innerHTML = renderMediaTab();
    else if (activeTab === "papers") body.innerHTML = renderPapersTab();
    else if (activeTab === "publish") body.innerHTML = await renderPublishTab();
  }

  // ==================== 分頁 1：大師與課程抽換 ====================
  function renderCoursesTab() {
    const c = App.getCourse();
    const esc = App.escapeHtml;

    const courseRows = App.state.courses.map(item => {
      const isCurrent = item.id === c.id;
      return `
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border ${isCurrent ? "border-[#1E3A5F] bg-[#1E3A5F]/5" : "border-slate-200 bg-white"}">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-sm text-[#1E3A5F]">${esc(item.name)}</span>
              ${isCurrent ? `<span class="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#1E3A5F] text-white">目前編輯中</span>` : ""}
            </div>
            <div class="text-xs text-slate-500 mt-0.5">${esc(item.englishName)} · 教材路徑：<code class="bg-slate-100 px-1 rounded">${esc(item.assetFolder)}</code></div>
          </div>
          <div class="flex items-center gap-1.5">
            ${!isCurrent ? `<button onclick="CourseManager.selectCourse('${esc(item.id)}')" class="px-2.5 py-1 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold">切換</button>` : ""}
            <button onclick="CourseManager.duplicateCourse('${esc(item.id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">📋 複製</button>
            ${App.state.courses.length > 1 ? `<button onclick="CourseManager.deleteCourse('${esc(item.id)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">刪除</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="space-y-6">
        <!-- 已建立之大師課程清單 -->
        <section class="space-y-2.5">
          <h4 class="text-sm font-bold text-[#1E3A5F]">📚 已收錄之宗教學大師課程（共 ${App.state.courses.length} 門）</h4>
          <div class="space-y-2">${courseRows}</div>
        </section>

        <!-- 編輯目前大師基本資料 -->
        <form onsubmit="CourseManager.saveCurrentCourseMeta(event)" oninput="CourseManager.markDirty()" class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
          <h4 class="text-sm font-bold text-[#1E3A5F]">✏️ 編輯目前課程基本資料：${esc(c.name)}</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">中文姓名</label>
              <input id="edit-c-name" required value="${esc(c.name)}" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">外文姓名</label>
              <input id="edit-c-en" value="${esc(c.englishName)}" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">生卒年／時期</label>
              <input id="edit-c-life" value="${esc(c.lifespan)}" placeholder="例：1823–1900" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">教材資料夾路徑</label>
              <input id="edit-c-folder" value="${esc(c.assetFolder)}" placeholder="例：assets/max-muller" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono bg-white" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">學派與定位標籤</label>
            <input id="edit-c-tagline" value="${esc(c.tagline)}" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">人物簡介</label>
            <textarea id="edit-c-bio" rows="3" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">${esc(c.bio)}</textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">核心關鍵字（以頓號「、」或逗號分隔）</label>
            <input id="edit-c-keywords" value="${esc((c.keywords || []).join("、"))}" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white" />
          </div>
          <button type="submit" class="px-4 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#152A45] text-white text-xs font-semibold">💾 儲存基本資料</button>
        </form>

        <!-- 新增下一位宗教學大師課程 -->
        <form onsubmit="CourseManager.createNewCourse(event)" class="bg-amber-50/70 p-4 rounded-xl border border-amber-200 space-y-3">
          <div>
            <h4 class="text-sm font-bold text-amber-900">➕ 新增宗教學大師課程（抽換擴充）</h4>
            <p class="text-xs text-amber-800/80 mt-0.5">輸入新大師資料後，系統會自動建立標準化的課程與教材結構，並立即切換過去供你填寫。</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input id="new-c-name" required placeholder="中文姓名（例：愛德華·泰勒、塗爾幹、伊利亞德）" class="rounded-lg border border-amber-300 px-3 py-2 text-sm bg-white" />
            <input id="new-c-en" placeholder="外文姓名（例：Émile Durkheim）" class="rounded-lg border border-amber-300 px-3 py-2 text-sm bg-white" />
            <input id="new-c-id" placeholder="課程代碼 ID（英文小寫與連字號，例：emile-durkheim，留空自動產生）" class="rounded-lg border border-amber-300 px-3 py-2 text-sm font-mono bg-white" />
            <input id="new-c-life" placeholder="生卒年（例：1858–1917）" class="rounded-lg border border-amber-300 px-3 py-2 text-sm bg-white" />
          </div>
          <input id="new-c-tagline" placeholder="定位標籤（例：宗教社會學奠基者 · 《宗教生活的基本形式》作者）" class="w-full rounded-lg border border-amber-300 px-3 py-2 text-sm bg-white" />
          <textarea id="new-c-bio" rows="2" placeholder="人物簡介（可稍後再補寫）..." class="w-full rounded-lg border border-amber-300 px-3 py-2 text-sm bg-white"></textarea>
          <button type="submit" class="px-4 py-2 rounded-lg bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold">✨ 建立新大師課程並切換</button>
        </form>
      </div>
    `;
  }

  function selectCourse(id) {
    App.switchCourse(id);
    renderBody();
  }

  function saveCurrentCourseMeta(e) {
    e.preventDefault();
    const c = App.getCourse();
    c.name = document.getElementById("edit-c-name").value.trim();
    c.englishName = document.getElementById("edit-c-en").value.trim();
    c.lifespan = document.getElementById("edit-c-life").value.trim();
    c.assetFolder = document.getElementById("edit-c-folder").value.trim() || `assets/${c.id}`;
    c.tagline = document.getElementById("edit-c-tagline").value.trim();
    c.bio = document.getElementById("edit-c-bio").value.trim();
    c.keywords = document.getElementById("edit-c-keywords").value
      .split(/[、,，]/)
      .map(s => s.trim())
      .filter(Boolean);
    App.persist();
    App.renderAll();
    markSaved("已確定儲存大師基本資料");
    renderBody();
    App.toast("✅ 已確定儲存大師基本資料", "success");
  }

  function createNewCourse(e) {
    e.preventDefault();
    const name = document.getElementById("new-c-name").value.trim();
    const en = document.getElementById("new-c-en").value.trim();
    let id = document.getElementById("new-c-id").value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
    if (!id) {
      id = en
        ? en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        : App.uid("scholar");
    }
    if (App.state.courses.some(c => c.id === id)) {
      id = `${id}-${Date.now().toString(36).slice(-3)}`;
    }

    const folder = `assets/${id}`;
    const newCourse = App.normalizeCourse({
      id,
      name,
      englishName: en,
      lifespan: document.getElementById("new-c-life").value.trim(),
      tagline: document.getElementById("new-c-tagline").value.trim() || "宗教學大師專題",
      bio: document.getElementById("new-c-bio").value.trim(),
      keywords: [],
      assetFolder: folder,
      modules: [
        { id: App.uid("mod"), title: "單元一：生平背景與時代脈絡", sourceRef: "", summary: "請在此填寫本單元的學習導讀與重點。" }
      ],
      media: {
        videos: [{ id: App.uid("vid"), title: `${name}：NotebookLM 影片摘要`, src: "", localKey: "", moduleRef: "課程導覽", desc: "" }],
        audios: [{ id: App.uid("aud"), title: `${name}：NotebookLM 語音摘要`, src: "", localKey: "", moduleRef: "核心導讀", desc: "" }],
        slides: [{ id: App.uid("sld"), title: `${name}：課程主講簡報`, src: "", localKey: "", pageCount: "", desc: "" }],
        mindmaps: [{ id: App.uid("mm"), title: `${name}：思想全貌心智圖`, src: "", localKey: "", desc: "" }]
      },
      papers: [],
      socraticGame: {
        title: `${name}：蘇格拉底式提問卡遊戲`,
        desc: `可將提問卡 HTML 放進 ${folder}/socratic-cards/ 或填入線上網址即可嵌入遊玩。`,
        url: "",
        localKey: ""
      }
    });

    App.state.courses.push(newCourse);
    App.switchCourse(newCourse.id);
    renderBody();
    App.toast(`已建立新課程「${name}」！對應資料夾建議為 ${folder}/`, "success");
  }

  function duplicateCourse(id) {
    const src = App.state.courses.find(c => c.id === id);
    if (!src) return;
    const copy = CourseStorage.cloneData(src);
    copy.id = `${src.id}-copy-${Date.now().toString(36).slice(-3)}`;
    copy.name = `${src.name}（副本）`;
    copy.assetFolder = `assets/${copy.id}`;
    // 清除暫存本機金鑰避免誤共用
    ["videos", "audios", "slides", "mindmaps"].forEach(k => {
      (copy.media[k] || []).forEach(it => {
        it.localKey = "";
        if (it.coverLocalKey) {
          it.coverLocalKey = "";
          it.coverFileName = "";
        }
      });
    });
    (copy.papers || []).forEach(p => { p.localKey = ""; });
    if (copy.socraticGame) copy.socraticGame.localKey = "";

    App.state.courses.push(App.normalizeCourse(copy));
    App.switchCourse(copy.id);
    renderBody();
    App.toast(`已複製課程範本「${copy.name}」`, "success");
  }

  function deleteCourse(id) {
    if (App.state.courses.length <= 1) {
      App.toast("至少需保留一門課程", "warning");
      return;
    }
    const target = App.state.courses.find(c => c.id === id);
    if (!target || !confirm(`確定要刪除課程「${target.name}」嗎？此操作將從目前瀏覽器清單移除。`)) return;

    App.state.courses = App.state.courses.filter(c => c.id !== id);
    if (App.state.activeCourseId === id) {
      App.state.activeCourseId = App.state.courses[0].id;
    }
    App.persist();
    App.renderAll();
    renderBody();
    App.toast(`已刪除課程「${target.name}」`, "info");
  }

  // ==================== 分頁 2：學習單元管理 ====================
  function renderModulesTab() {
    const c = App.getCourse();
    const esc = App.escapeHtml;

    const listHtml = c.modules.length
      ? c.modules.map((m, i) => `
          <div class="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-sm text-[#1E3A5F]">${i + 1}. ${esc(m.title)}</span>
              <div class="flex items-center gap-1">
                <button onclick="CourseManager.moveModule(${i}, -1)" ${i === 0 ? "disabled" : ""} class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs">↑</button>
                <button onclick="CourseManager.moveModule(${i}, 1)" ${i === c.modules.length - 1 ? "disabled" : ""} class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs">↓</button>
                <button onclick="CourseManager.deleteModule(${i})" class="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">刪除</button>
              </div>
            </div>
            <p class="text-xs text-slate-600 leading-relaxed">${esc(m.summary || "")}</p>
            ${m.sourceRef ? `<div class="text-[11px] text-slate-400">📖 ${esc(m.sourceRef)}</div>` : ""}
          </div>
        `).join("")
      : `<div class="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-xl">目前尚無學習單元。</div>`;

    return `
      <div class="space-y-5">
        <div class="space-y-2.5">
          <h4 class="text-sm font-bold text-[#1E3A5F]">📖 「${esc(c.name)}」學習單元清單</h4>
          <div class="space-y-2">${listHtml}</div>
        </div>

        <form onsubmit="CourseManager.addModule(event)" class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
          <h4 class="text-sm font-bold text-[#1E3A5F]">➕ 新增學習單元／每週補充導讀</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input id="mgr-mod-title" required placeholder="單元名稱（例：單元五：東方聖典與跨文化翻譯）" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white" />
            <input id="mgr-mod-ref" placeholder="參考出處（例：《闡釋神聖》Ch.5）" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white" />
          </div>
          <textarea id="mgr-mod-summary" required rows="2" placeholder="單元導讀摘要..." class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"></textarea>
          <button type="submit" class="px-4 py-2 rounded-lg bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold">新增單元</button>
        </form>
      </div>
    `;
  }

  function addModule(e) {
    e.preventDefault();
    const c = App.getCourse();
    c.modules.push({
      id: App.uid("mod"),
      title: document.getElementById("mgr-mod-title").value.trim(),
      sourceRef: document.getElementById("mgr-mod-ref").value.trim(),
      summary: document.getElementById("mgr-mod-summary").value.trim()
    });
    App.persist();
    App.renderAll();
    renderBody();
    App.toast("已新增學習單元", "success");
  }

  function moveModule(idx, dir) {
    const mods = App.getCourse().modules;
    const target = idx + dir;
    if (target < 0 || target >= mods.length) return;
    [mods[idx], mods[target]] = [mods[target], mods[idx]];
    App.persist();
    App.renderAll();
    renderBody();
  }

  function deleteModule(idx) {
    if (!confirm("確定刪除此學習單元？")) return;
    App.getCourse().modules.splice(idx, 1);
    App.persist();
    App.renderAll();
    renderBody();
    App.toast("已刪除學習單元", "info");
  }

  // ==================== 分頁 3：影音・簡報・心智圖・提問卡 ====================
  function renderMediaGroup(title, kind, items, placeholderPath, acceptAttr) {
    const esc = App.escapeHtml;
    const rows = items.map((item, idx) => `
      <div class="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input value="${esc(item.title)}" data-media-kind="${kind}" data-media-idx="${idx}" data-media-field="title"
            oninput="CourseManager.markDirty()"
            placeholder="教材標題" class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm font-semibold" />
          <input value="${esc(item.src || "")}" data-media-kind="${kind}" data-media-idx="${idx}" data-media-field="src"
            oninput="CourseManager.markDirty()"
            placeholder="${esc(placeholderPath)}" class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono" />
        </div>
        ${kind === "audios" ? `
          <div class="flex flex-wrap items-center gap-2">
            <input value="${esc(item.cover || "")}" data-media-kind="audios" data-media-idx="${idx}" data-media-field="cover"
              oninput="CourseManager.markDirty()"
              placeholder="Podcast 封面圖片路徑（選填，例：podcast/隱喻變成神明.jpg）" class="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono" />
            <label class="cursor-pointer px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-semibold shrink-0">
              🖼️ 選擇本機封面圖片
              <input type="file" accept="image/*" class="hidden" onchange="CourseManager.uploadAudioCoverFile(${idx}, event)" />
            </label>
            ${item.coverLocalKey ? `<button type="button" onclick="CourseManager.clearAudioCoverLocal(${idx})" class="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs shrink-0" title="清除本機封面暫存">清封面</button>` : ""}
          </div>
          ${item.coverLocalKey ? `<div class="text-[11px] text-sky-700">✓ 已載入本機封面圖片：${esc(item.coverFileName || "cover.jpg")}</div>` : ""}
        ` : ""}
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input value="${esc(item.desc || "")}" data-media-kind="${kind}" data-media-idx="${idx}" data-media-field="desc"
            oninput="CourseManager.markDirty()"
            placeholder="導讀說明..." class="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
          <div class="flex items-center justify-end gap-1.5">
            <label class="cursor-pointer px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold">
              📂 本機載入
              <input type="file" accept="${acceptAttr}" class="hidden" onchange="CourseManager.uploadMediaItemFile('${kind}', ${idx}, event)" />
            </label>
            ${item.localKey ? `<button onclick="CourseManager.clearMediaLocal('${kind}', ${idx})" class="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs" title="清除本機暫存，改用路徑">清暫存</button>` : ""}
            <button onclick="CourseManager.deleteMediaItem('${kind}', ${idx})" class="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">刪</button>
          </div>
        </div>
        ${item.localKey ? `<div class="text-[11px] text-emerald-700">✓ 目前已載入本機瀏覽器暫存檔案（若要發布至 GitHub Pages，請同時將檔案放入教材資料夾並填寫右上方相對路徑或外部網址）</div>` : ""}
      </div>
    `).join("");

    return `
      <section class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-sm font-bold text-[#1E3A5F]">${title}</h4>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="CourseManager.saveAllChanges(false)" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">✅ 確定儲存</button>
            <button type="button" onclick="CourseManager.addMediaItem('${kind}')" class="px-2.5 py-1 rounded-lg bg-[#1E3A5F] hover:bg-[#152A45] text-white text-xs font-semibold">＋ 新增一筆</button>
          </div>
        </div>
        <div class="space-y-2.5">
          ${rows || `<div class="text-xs text-slate-400 text-center py-3">尚無項目，點右上角新增。</div>`}
        </div>
      </section>
    `;
  }

  function renderMediaTab() {
    const c = App.getCourse();
    const esc = App.escapeHtml;
    const f = c.assetFolder || `assets/${c.id}`;
    const sg = c.socraticGame || {};

    return `
      <div class="space-y-5">
        <!-- 蘇格拉底提問卡遊戲串接 -->
        <section class="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-sm font-bold text-emerald-900">🃏 蘇格拉底式提問卡網頁串接</h4>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="CourseManager.saveAllChanges(false)" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">✅ 確定儲存</button>
              <label class="cursor-pointer px-3 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold">
                📂 載入本機 HTML 遊戲檔
                <input type="file" accept=".html,.htm,text/html" class="hidden" onchange="CourseManager.uploadSocraticInModal(event)" />
              </label>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value="${esc(sg.title || "")}" data-socratic-field="title" oninput="CourseManager.markDirty()"
              placeholder="遊戲標題" class="rounded-lg border border-emerald-200 px-3 py-1.5 text-sm bg-white" />
            <input value="${esc(sg.url || "")}" data-socratic-field="url" oninput="CourseManager.markDirty()"
              placeholder="相對路徑（如 ${esc(f)}/socratic-cards/index.html）或 https:// 網址" class="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-mono bg-white" />
          </div>
          <input value="${esc(sg.desc || "")}" data-socratic-field="desc" oninput="CourseManager.markDirty()"
            placeholder="遊戲簡介..." class="w-full rounded-lg border border-emerald-200 px-3 py-1.5 text-xs bg-white" />
          ${sg.localKey ? `
            <div class="flex items-center justify-between text-xs text-emerald-800">
              <span>✓ 已載入本機提問卡暫存檔：${esc(sg.fileName || "socratic.html")}</span>
              <button onclick="CourseManager.clearSocraticLocal()" class="text-rose-700 hover:underline font-semibold">清除本機暫存</button>
            </div>
          ` : ""}
        </section>

        ${renderMediaGroup("🎬 影片摘要（支援本機 MP4、相對路徑、YouTube／Google 雲端網址）", "videos", c.media.videos, `${f}/video/overview.mp4 或 YouTube 網址`, "video/*")}
        ${renderMediaGroup("🎧 語音摘要（支援本機 MP3/WAV/M4A/MP4、相對路徑、Spotify/Apple/Firstory/SoundOn/Google 雲端或 iframe 嵌入碼）", "audios", c.media.audios, `${f}/audio/overview.mp3 或 Podcast 網頁網址／嵌入碼`, "audio/*,video/mp4,.mp3,.wav,.m4a,.mp4")}
        ${renderMediaGroup("📊 課程簡報（支援 PDF、Google 簡報嵌入網址）", "slides", c.media.slides, `${f}/slides/deck.pdf 或 Google Slides 網址`, "application/pdf")}
        ${renderMediaGroup("🧠 心智圖（支援互動 HTML 網頁、PNG / JPG / SVG）", "mindmaps", c.media.mindmaps, `${f}/mindmap/mindmap.html 或 map.png`, "image/*,.html,.htm,text/html")}
      </div>
    `;
  }

  function addMediaItem(kind) {
    const c = App.getCourse();
    const defaults = {
      videos: { id: App.uid("vid"), title: "新影片摘要", src: "", localKey: "", moduleRef: "", desc: "" },
      audios: { id: App.uid("aud"), title: "新語音摘要", src: "", localKey: "", moduleRef: "", desc: "" },
      slides: { id: App.uid("sld"), title: "新課程簡報", src: "", localKey: "", pageCount: "", desc: "" },
      mindmaps: { id: App.uid("mm"), title: "新心智圖", src: "", localKey: "", desc: "" }
    };
    c.media[kind].push(defaults[kind]);
    App.persist();
    App.renderAll();
    renderBody();
  }

  async function uploadMediaItemFile(kind, idx, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const c = App.getCourse();
    const item = c.media[kind]?.[idx];
    if (!item) return;
    const key = `${c.id}:${kind}:${item.id}`;
    const saved = await CourseStorage.saveSmartFile(key, file, {
      oldKey: item.localKey,
      forceHtmlIfExt: kind === "mindmaps"
    });
    item.localKey = key;
    item.fileName = saved.fileName;
    item.fileType = saved.fileType;
    App.persist();
    await App.renderAll();
    markSaved(`已載入並儲存「${file.name}」`);
    renderBody();
    App.toast(`✅ 已載入並儲存「${file.name}」`, "success");
  }

  async function clearMediaLocal(kind, idx) {
    const item = App.getCourse().media[kind]?.[idx];
    if (!item?.localKey) return;
    await CourseStorage.deleteLocalFile(item.localKey);
    item.localKey = "";
    App.persist();
    await App.renderAll();
    renderBody();
    App.toast("已清除本機暫存檔", "info");
  }

  async function uploadAudioCoverFile(idx, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const c = App.getCourse();
    const item = c.media.audios?.[idx];
    if (!item) return;
    const key = `${c.id}:audio-cover:${item.id}`;
    await CourseStorage.saveSmartFile(key, file, { oldKey: item.coverLocalKey });
    item.coverLocalKey = key;
    item.coverFileName = file.name;
    App.persist();
    await App.renderAll();
    markSaved(`已載入並儲存封面圖「${file.name}」`);
    renderBody();
    App.toast(`✅ 已載入並儲存封面圖「${file.name}」`, "success");
  }

  async function clearAudioCoverLocal(idx) {
    const item = App.getCourse().media.audios?.[idx];
    if (!item?.coverLocalKey) return;
    await CourseStorage.deleteLocalFile(item.coverLocalKey);
    item.coverLocalKey = "";
    item.coverFileName = "";
    App.persist();
    await App.renderAll();
    renderBody();
    App.toast("已清除本機封面暫存檔", "info");
  }

  async function deleteMediaItem(kind, idx) {
    if (!confirm("確定刪除此教材項目？")) return;
    const [removed] = App.getCourse().media[kind].splice(idx, 1);
    if (removed?.localKey) await CourseStorage.deleteLocalFile(removed.localKey);
    if (removed?.coverLocalKey) await CourseStorage.deleteLocalFile(removed.coverLocalKey);
    App.persist();
    await App.renderAll();
    renderBody();
  }

  async function uploadSocraticInModal(event) {
    await App.uploadLocalSocraticHtml(event);
    renderBody();
  }

  async function clearSocraticLocal() {
    const sg = App.getCourse().socraticGame;
    if (sg.localKey) {
      await CourseStorage.deleteLocalFile(sg.localKey);
      sg.localKey = "";
      sg.fileName = "";
      App.persist();
      await App.renderAll();
      renderBody();
      App.toast("已清除本機提問卡暫存檔", "info");
    }
  }

  // ==================== 分頁 4：檔案與論文管理 ====================
  function renderPapersTab() {
    const c = App.getCourse();
    const esc = App.escapeHtml;
    const f = c.assetFolder || `assets/${c.id}`;
    const cats = App.PAPER_CATEGORIES.filter(x => x !== "全部");

    const rows = c.papers.length
      ? c.papers.map(p => `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-white">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 text-[10px] font-bold rounded bg-[#1E3A5F] text-white">${esc(p.category)}</span>
                <span class="font-bold text-sm text-[#1E3A5F] truncate">${esc(p.title)}</span>
              </div>
              <div class="text-xs text-slate-500 mt-0.5 truncate">${esc(p.authorYear || "")} ${p.src ? `· ${esc(p.src)}` : (p.localKey ? "· 本機暫存檔案" : "")}</div>
            </div>
            <button onclick="CourseManager.deletePaperInModal('${esc(p.id)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">刪除</button>
          </div>
        `).join("")
      : `<div class="text-xs text-slate-400 text-center py-4">目前尚未新增檔案或論文。</div>`;

    return `
      <div class="space-y-5">
        <form onsubmit="CourseManager.addPaper(event)" class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
          <h4 class="text-sm font-bold text-[#1E3A5F]">➕ 新增論文、講義或參考檔案</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input id="mgr-p-title" required placeholder="標題（例：論比較宗教學的方法論）" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white" />
            <select id="mgr-p-cat" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
              ${cats.map(cat => `<option value="${esc(cat)}">${esc(cat)}</option>`).join("")}
            </select>
            <input id="mgr-p-author" placeholder="作者與年份（例：Davis & Nicholls, 2016）" class="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white" />
            <input id="mgr-p-src" placeholder="檔案路徑（${esc(f)}/papers/xxx.pdf）或外部網址" class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono bg-white" />
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <label class="text-xs text-slate-600 font-semibold">或直接附加本機檔案：</label>
            <input id="mgr-p-file" type="file" class="text-xs text-slate-600" />
          </div>
          <textarea id="mgr-p-desc" rows="2" placeholder="導讀或閱讀重點說明（選填）..." class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"></textarea>
          <button type="submit" class="px-4 py-2 rounded-lg bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold">加入檔案分享區</button>
        </form>

        <section class="space-y-2">
          <h4 class="text-sm font-bold text-[#1E3A5F]">📑 已收錄之檔案與論文（${c.papers.length} 筆）</h4>
          <div class="space-y-2">${rows}</div>
        </section>
      </div>
    `;
  }

  async function addPaper(e) {
    e.preventDefault();
    const c = App.getCourse();
    const title = document.getElementById("mgr-p-title").value.trim();
    const category = document.getElementById("mgr-p-cat").value;
    const authorYear = document.getElementById("mgr-p-author").value.trim();
    const src = document.getElementById("mgr-p-src").value.trim();
    const desc = document.getElementById("mgr-p-desc").value.trim();
    const fileInput = document.getElementById("mgr-p-file");
    const file = fileInput?.files?.[0];

    if (!src && !file) {
      App.toast("請填寫檔案路徑／網址，或選擇一份本機檔案", "warning");
      return;
    }

    let localKey = "";
    let fileName = "";
    let fileType = "";
    if (file) {
      localKey = `${c.id}:paper:${App.uid("f")}`;
      await CourseStorage.saveLocalFile(localKey, file);
      fileName = file.name;
      fileType = file.type || "";
    }

    c.papers.unshift({
      id: App.uid("paper"),
      title,
      category,
      authorYear,
      src,
      localKey,
      fileName,
      fileType,
      desc
    });
    App.persist();
    App.renderAll();
    renderBody();
    App.toast(`已加入「${title}」`, "success");
  }

  async function deletePaperInModal(paperId) {
    await App.deletePaper(paperId);
    renderBody();
  }

  // ==================== 分頁 5：匯出與發布中心 ====================
  async function renderPublishTab() {
    const c = App.getCourse();
    const stats = await CourseStorage.getLocalStorageStats();

    // 檢查是否有僅存於本機 IndexedDB、尚未填寫發布路徑的項目
    let localOnlyCount = 0;
    for (const course of App.state.courses) {
      ["videos", "audios", "slides", "mindmaps"].forEach(k => {
        (course.media[k] || []).forEach(it => {
          if (it.localKey && !it.src) localOnlyCount++;
          if (it.coverLocalKey && !it.cover) localOnlyCount++;
        });
      });
      (course.papers || []).forEach(p => {
        if (p.localKey && !p.src) localOnlyCount++;
      });
      if (course.socraticGame?.localKey && !course.socraticGame?.url) localOnlyCount++;
    }

    return `
      <div class="space-y-5">
        ${localOnlyCount > 0 ? `
          <div class="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
            <div class="font-bold">⚠️ 發布前提醒：目前有 ${localOnlyCount} 個教材項目僅載入本機瀏覽器暫存，尚未填寫相對路徑或線上網址</div>
            <p class="leading-relaxed">若要放上 GitHub Pages 或複製給學生使用，請將對應檔案放入 <code class="bg-white/80 px-1 rounded">assets/&lt;課程ID&gt;/</code> 並於「影音・簡報・心智圖・提問卡」或「檔案與論文管理」填入相對路徑（或雲端連結），再匯出 <code class="bg-white/80 px-1 rounded">courses.js</code>。</p>
          </div>
        ` : ""}

        <!-- 發布專用 courses.js -->
        <section class="p-5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 class="text-sm font-bold text-emerald-900">🚀 步驟：匯出發布專用設定檔（data/courses.js）</h4>
              <p class="text-xs text-emerald-800/80 mt-1">下載後覆蓋資料夾中的 <code class="bg-white px-1.5 py-0.5 rounded">data/courses.js</code>，無論本機雙擊開啟或部署至 GitHub Pages，所有人都會看到最新的大師與教材設定。</p>
            </div>
            <button onclick="CourseManager.exportCoursesJs()" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm shrink-0">
              💾 下載 courses.js
            </button>
          </div>
        </section>

        <!-- JSON 備份與單一大師抽換 -->
        <section class="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-4">
          <div>
            <h4 class="text-sm font-bold text-[#1E3A5F]">📦 課程備份與「單一大師課程包」抽換</h4>
            <p class="text-xs text-slate-600 mt-0.5">你可以匯出全部課程，或單獨匯出目前這一位大師（${App.escapeHtml(c.name)}）的設定檔；匯入時系統會自動辨識是整站設定還是單一大師課程包。</p>
          </div>
          <div class="flex flex-wrap gap-2.5">
            <button onclick="CourseManager.exportAllJson()" class="px-3.5 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#152A45] text-white text-xs font-semibold">📤 匯出全部課程 (JSON)</button>
            <button onclick="CourseManager.exportSingleCourseJson()" class="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-[#1E3A5F] border border-slate-300 text-xs font-semibold">📦 匯出目前大師課程包</button>
            <label class="cursor-pointer px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold">
              📥 匯入課程設定 / 抽換大師 (JSON)
              <input type="file" accept=".json,application/json" class="hidden" onchange="CourseManager.importJson(event)" />
            </label>
          </div>
        </section>

        <!-- 本機儲存空間與重置 -->
        <section class="p-4 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs text-slate-600 space-y-0.5">
            <div class="font-bold text-slate-800">🧹 本機瀏覽器暫存管理</div>
            <div>目前 IndexedDB 已暫存 <strong>${stats.count}</strong> 個本機檔案（約 <strong>${CourseStorage.formatBytes(stats.totalBytes)}</strong>）</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="CourseManager.clearLocalCache()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">清除本機暫存檔</button>
            <button onclick="CourseManager.resetDefaults()" class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">🔄 恢復 data/courses.js 預設值</button>
          </div>
        </section>
      </div>
    `;
  }

  function sanitizeForExport(courses) {
    const copy = CourseStorage.cloneData(courses);
    for (const c of copy) {
      ["videos", "audios", "slides", "mindmaps"].forEach(k => {
        (c.media?.[k] || []).forEach(it => {
          it.localKey = "";
          if (it.coverLocalKey) {
            it.coverLocalKey = "";
            it.coverFileName = "";
          }
        });
      });
      (c.papers || []).forEach(p => { p.localKey = ""; });
      if (c.socraticGame) c.socraticGame.localKey = "";
    }
    return copy;
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportCoursesJs() {
    const clean = sanitizeForExport(App.state.courses);
    const meta = {
      ...(window.SITE_META || {
        platformTitle: "宗教學大師互動課程平台",
        platformSubtitle: "NotebookLM 多媒體教材整合 · 模組化課程抽換系統",
        version: "1.1.0"
      }),
      dataVersion: `export-${new Date().toISOString().replace(/[:.]/g, "-")}`
    };
    const jsText =
      `// 匯出時間：${new Date().toLocaleString("zh-TW")}\n` +
      `// 請將本檔案覆蓋至專案的 data/courses.js\n\n` +
      `window.SITE_META = ${JSON.stringify(meta, null, 2)};\n\n` +
      `window.DEFAULT_COURSES = ${JSON.stringify(clean, null, 2)};\n`;
    triggerDownload("courses.js", jsText, "application/javascript;charset=utf-8");
    App.toast("已下載 courses.js！覆蓋 data/courses.js 即可發布", "success");
  }

  function exportAllJson() {
    const clean = sanitizeForExport(App.state.courses);
    const date = new Date().toISOString().slice(0, 10);
    triggerDownload(`宗教學大師課程設定_${date}.json`, JSON.stringify(clean, null, 2), "application/json;charset=utf-8");
    App.toast("已匯出全部課程 JSON 備份", "success");
  }

  function exportSingleCourseJson() {
    const clean = sanitizeForExport([App.getCourse()])[0];
    triggerDownload(`${clean.id}.course.json`, JSON.stringify(clean, null, 2), "application/json;charset=utf-8");
    App.toast(`已匯出單一大師課程包：${clean.name}`, "success");
  }

  function importJson(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.name) {
          App.state.courses = parsed.map(App.normalizeCourse);
          App.state.activeCourseId = App.state.courses[0].id;
          App.persist();
          App.renderAll();
          renderBody();
          App.toast(`已匯入全部課程設定（共 ${App.state.courses.length} 位大師）`, "success");
        } else if (parsed && typeof parsed === "object" && parsed.name) {
          const imported = App.normalizeCourse(parsed);
          const existIdx = App.state.courses.findIndex(c => c.id === imported.id);
          if (existIdx >= 0) {
            App.state.courses[existIdx] = imported;
          } else {
            App.state.courses.push(imported);
          }
          App.switchCourse(imported.id);
          renderBody();
          App.toast(`已匯入並切換至大師課程：${imported.name}`, "success");
        } else {
          throw new Error("JSON 結構不符合課程格式");
        }
      } catch (err) {
        App.toast(`匯入失敗：${err.message}`, "error");
      }
    };
    reader.readAsText(file, "UTF-8");
  }

  async function clearLocalCache() {
    if (!confirm("確定要清除瀏覽器中所有本機暫存的影音、PDF 與檔案嗎？（已填寫相對路徑或網址的教材不受影響）")) return;
    await CourseStorage.clearAllLocalFiles();
    for (const c of App.state.courses) {
      ["videos", "audios", "slides", "mindmaps"].forEach(k => {
        (c.media[k] || []).forEach(it => {
          it.localKey = "";
          if (it.coverLocalKey) {
            it.coverLocalKey = "";
            it.coverFileName = "";
          }
        });
      });
      c.papers = (c.papers || []).filter(p => Boolean(p.src));
      if (c.socraticGame) {
        c.socraticGame.localKey = "";
        c.socraticGame.fileName = "";
      }
    }
    App.persist();
    await App.renderAll();
    renderBody();
    App.toast("已清除所有本機暫存檔案", "info");
  }

  function resetDefaults() {
    if (!confirm("確定恢復為 data/courses.js 的預設內容嗎？未匯出的手動變更將會遺失。")) return;
    App.state.courses = CourseStorage.resetCourses().map(App.normalizeCourse);
    App.state.activeCourseId = App.state.courses[0]?.id || "";
    App.renderAll();
    renderBody();
    App.toast("已恢復為預設課程設定", "info");
  }

  return {
    open,
    close,
    switchTab,
    markDirty,
    saveAllChanges,
    selectCourse,
    saveCurrentCourseMeta,
    createNewCourse,
    duplicateCourse,
    deleteCourse,
    addModule,
    moveModule,
    deleteModule,
    addMediaItem,
    uploadMediaItemFile,
    clearMediaLocal,
    uploadAudioCoverFile,
    clearAudioCoverLocal,
    deleteMediaItem,
    uploadSocraticInModal,
    clearSocraticLocal,
    addPaper,
    deletePaperInModal,
    exportCoursesJs,
    exportAllJson,
    exportSingleCourseJson,
    importJson,
    clearLocalCache,
    resetDefaults
  };
})();
