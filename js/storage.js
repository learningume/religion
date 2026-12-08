/**
 * 本機資料與多媒體檔案儲存引擎
 * - 課程設定（JSON）：存於 localStorage，並與 data/courses.js 預設資料同步
 * - 本機預覽檔案（影片、語音、PDF、心智圖、論文、提問卡 HTML）：
 *   存於瀏覽器 IndexedDB，重新整理頁面後仍會保留；若瀏覽器環境受限則自動降級為記憶體暫存。
 */

const CourseStorage = (() => {
  const COURSES_KEY = "religion_masters_courses_v1";
  const ACTIVE_ID_KEY = "religion_masters_active_id_v1";
  const DATA_VER_KEY = "religion_masters_data_ver_v1";
  const DB_NAME = "ReligionMastersMediaDB";
  const DB_VERSION = 1;
  const STORE_NAME = "files";

  let dbPromise = null;
  const memoryFallback = new Map();
  const objectUrlCache = new Map();

  function cloneData(data) {
    if (typeof structuredClone === "function") {
      return structuredClone(data);
    }
    return JSON.parse(JSON.stringify(data));
  }

  function getDefaultCourses() {
    const raw = Array.isArray(window.DEFAULT_COURSES) ? window.DEFAULT_COURSES : [];
    return cloneData(raw);
  }

  function getCurrentDataVersion() {
    return String(window.SITE_META?.dataVersion || window.SITE_META?.version || "1.0.0");
  }

  function loadCourses() {
    const defaults = getDefaultCourses();
    const currentVer = getCurrentDataVersion();
    try {
      const savedVer = localStorage.getItem(DATA_VER_KEY);
      const saved = localStorage.getItem(COURSES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.id) {
          // 若 data/courses.js 版本已更新，更新預設課程資料並保留使用者額外新增的其他大師課程
          if (savedVer !== currentVer) {
            const defaultIds = new Set(defaults.map(c => c.id));
            const extraCustom = parsed.filter(c => !defaultIds.has(c.id));
            const merged = [...defaults, ...extraCustom];
            saveCourses(merged);
            localStorage.setItem(DATA_VER_KEY, currentVer);
            return merged;
          }
          return parsed;
        }
      }
    } catch (err) {
      console.warn("讀取 localStorage 課程資料失敗，改用預設資料：", err);
    }
    try {
      localStorage.setItem(DATA_VER_KEY, currentVer);
    } catch (_) {}
    return defaults;
  }

  function saveCourses(courses) {
    try {
      localStorage.setItem(COURSES_KEY, JSON.stringify(courses));
      localStorage.setItem(DATA_VER_KEY, getCurrentDataVersion());
      return true;
    } catch (err) {
      console.error("儲存課程資料至 localStorage 失敗：", err);
      return false;
    }
  }

  function loadActiveCourseId(courses) {
    try {
      const savedId = localStorage.getItem(ACTIVE_ID_KEY);
      if (savedId && courses.some(c => c.id === savedId)) {
        return savedId;
      }
    } catch (_) {}
    return courses[0]?.id || "";
  }

  function saveActiveCourseId(id) {
    try {
      localStorage.setItem(ACTIVE_ID_KEY, id || "");
    } catch (_) {}
  }

  function resetCourses() {
    const defaults = getDefaultCourses();
    saveCourses(defaults);
    if (defaults[0]?.id) {
      saveActiveCourseId(defaults[0].id);
    }
    return defaults;
  }

  // ==================== IndexedDB 檔案存取 ====================
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("瀏覽器不支援 IndexedDB"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => reject(e.target.error || new Error("無法開啟 IndexedDB"));
    });
    return dbPromise;
  }

  async function saveLocalFile(key, file) {
    const record = {
      key,
      blob: file,
      name: file.name || "未命名檔案",
      type: file.type || "",
      size: file.size || 0,
      updatedAt: Date.now()
    };

    // 釋放舊的 ObjectURL
    if (objectUrlCache.has(key)) {
      URL.revokeObjectURL(objectUrlCache.get(key));
      objectUrlCache.delete(key);
    }

    let persisted = false;
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      persisted = true;
    } catch (err) {
      console.warn("IndexedDB 寫入失敗，改用記憶體暫存（重新整理後需重載）：", err);
      memoryFallback.set(key, record);
    }

    const url = URL.createObjectURL(file);
    objectUrlCache.set(key, url);
    return { key, url, name: record.name, type: record.type, size: record.size, persisted };
  }

  async function getLocalFileRecord(key) {
    if (!key) return null;
    if (memoryFallback.has(key)) {
      return memoryFallback.get(key);
    }
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn("讀取 IndexedDB 失敗：", err);
      return null;
    }
  }

  async function getLocalFileUrl(key) {
    if (!key) return "";
    if (objectUrlCache.has(key)) {
      return objectUrlCache.get(key);
    }
    const record = await getLocalFileRecord(key);
    if (!record || !record.blob) return "";
    const url = URL.createObjectURL(record.blob);
    objectUrlCache.set(key, url);
    return url;
  }

  async function deleteLocalFile(key) {
    if (!key) return;
    if (objectUrlCache.has(key)) {
      URL.revokeObjectURL(objectUrlCache.get(key));
      objectUrlCache.delete(key);
    }
    memoryFallback.delete(key);
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  async function clearAllLocalFiles() {
    for (const url of objectUrlCache.values()) {
      URL.revokeObjectURL(url);
    }
    objectUrlCache.clear();
    memoryFallback.clear();
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  async function getLocalStorageStats() {
    let count = memoryFallback.size;
    let totalBytes = 0;
    for (const rec of memoryFallback.values()) {
      totalBytes += rec.size || 0;
    }
    try {
      const db = await openDB();
      const all = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      count = all.length;
      totalBytes = all.reduce((sum, item) => sum + (item.size || 0), 0);
    } catch (_) {}
    return { count, totalBytes };
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    let i = 0;
    let val = bytes;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  async function saveSmartFile(key, file, { oldKey = "", forceHtmlIfExt = false } = {}) {
    if (oldKey && oldKey !== key) {
      await deleteLocalFile(oldKey);
    }
    const isHtml = /\.html?$/i.test(file.name || "") || (file.type || "").includes("text/html");
    let targetFile = file;
    if (forceHtmlIfExt && isHtml) {
      targetFile = new Blob([await file.arrayBuffer()], { type: "text/html;charset=utf-8" });
      targetFile.name = file.name;
    }
    const saved = await saveLocalFile(key, targetFile);
    return {
      ...saved,
      fileName: file.name || saved.name,
      fileType: isHtml ? "text/html" : (file.type || "")
    };
  }

  return {
    cloneData,
    getDefaultCourses,
    loadCourses,
    saveCourses,
    loadActiveCourseId,
    saveActiveCourseId,
    resetCourses,
    saveLocalFile,
    saveSmartFile,
    getLocalFileRecord,
    getLocalFileUrl,
    deleteLocalFile,
    clearAllLocalFiles,
    getLocalStorageStats,
    formatBytes
  };
})();
