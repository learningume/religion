/**
 * 宗教學大師互動課程平台 — 預設課程資料庫
 *
 * 發布／抽換課程說明：
 * 1. 本檔案會在網頁開啟時自動載入，無須架設伺服器即可雙擊 index.html 使用，
 *    也完全相容 GitHub Pages / Netlify / Vercel 等靜態網站託管。
 * 2. 你可以在網頁右上角「🛠️ 課程管理與抽換」中視覺化編輯課程、新增大師，
 *    完成後點擊「💾 下載 courses.js」覆蓋此檔案即可更新整站預設內容。
 * 3. 每位大師的教材檔案建議放在對應資料夾（或自訂相對路徑如 動畫/、podcast/、附加網頁/）：
 *    assets/<課程ID>/video/          → NotebookLM 影片摘要 (.mp4 / .webm)
 *    assets/<課程ID>/audio/          → NotebookLM 語音摘要 (.mp3 / .wav / .m4a)
 *    assets/<課程ID>/slides/         → 課程簡報 (.pdf)
 *    assets/<課程ID>/mindmap/        → NotebookLM 心智圖 (.html / .png / .jpg / .svg)
 *    assets/<課程ID>/papers/         → 相關檔案與論文 (.pdf / .epub / .docx 等)
 *    assets/<課程ID>/socratic-cards/ → 既有的蘇格拉底式提問卡 HTML 網頁
 */

window.SITE_META = {
  platformTitle: "宗教學大師互動課程平台",
  platformSubtitle: "NotebookLM 多媒體教材整合 · 模組化課程抽換系統",
  version: "1.3.1",
  dataVersion: "2026-12-08-max-muller-podcasts-15-v5"
};

window.DEFAULT_COURSES = [
  {
    id: "max-muller",
    name: "弗里德里希·馬克斯·繆勒",
    englishName: "Friedrich Max Müller",
    lifespan: "1823–1900",
    tagline: "比較宗教學先驅 · 比較語文學家 · 《東方聖典叢書》主編",
    bio: "出生於德國德紹、長駐英國牛津大學的比較語文學家。他打破西方將「宗教等同於基督宗教」的封閉視角，呼籲建立客觀比較的「宗教科學」，並透過《梨俱吠陀》與五十卷《東方聖典叢書》奠定了現代比較宗教學的文本基礎。",
    keywords: [
      "宗教科學",
      "只知其一即屬無知",
      "語言的疾病",
      "單一主神教",
      "比較神話學",
      "東方聖典叢書"
    ],
    accentColor: "#1E3A5F",
    assetFolder: "assets/max-muller",
    modules: [
      {
        id: "mod-1",
        title: "單元一：生平軌跡與時代舞台",
        sourceRef: "Davis & Nicholls（2016）〈穆勒的職業生涯與學術軌跡〉",
        summary: "1846 年為查閱英國東印度公司圖書館的《梨俱吠陀》手稿赴倫敦，獲普魯士大使本森資助與引薦進入牛津；雖於 1860 年博登梵文教席落選，仍於 1867 年獲聘為比較語文學講座教授，並於 1886 年出任英國歌德學會首任會長。"
      },
      {
        id: "mod-2",
        title: "單元二：求學歷程與思想養成",
        sourceRef: "Davis & Nicholls（2016）；《宗教學概論》",
        summary: "在萊比錫透過赫爾巴特哲學對抗黑格爾思辨，主張從語源追查哲學概念（如 Deus 原意為「明亮」）；赴柏林師事博普與謝林，赴巴黎隨布爾努夫研讀《梨俱吠陀》，並終生以康德哲學對抗英國經驗主義與唯物論。"
      },
      {
        id: "mod-3",
        title: "單元三：宗教學核心理論與成就",
        sourceRef: "《闡釋神聖》Ch.5；《宗教學概論》4.2.1；《宗教學入門》",
        summary: "主張建立如地質學般歸納比較的「宗教科學」，名言「只知其一，一無所知」；提出自然力量與詩意語言命名的雙重起源論、神話是「語言的疾病」，並杜撰「單一主神教」（Henotheismus）概念。"
      },
      {
        id: "mod-4",
        title: "單元四：理論交鋒與當代反思",
        sourceRef: "Davis & Nicholls（2016）；《宗教學概論》",
        summary: "與泰勒（萬物有靈進步論 vs. 退化論）、達爾文（理性語言作為人獸界線）、惠特尼與索旭爾（社會制度 vs. 自然科學）交鋒；主編《東方聖典叢書》並曾涉「雅利安」語言與種族分類爭議（後於 1872 年公開澄清）。"
      }
    ],
    media: {
      videos: [
        {
          id: "vid-1",
          title: "馬克斯·繆勒：解鎖宗教科學之謎",
          src: "動畫/馬克斯·繆勒：解鎖宗教科學之謎.mp4",
          localKey: "",
          duration: "",
          moduleRef: "全課程總覽",
          desc: "完整梳理繆勒的生平與學習歷程，從歌德名言「只知其一，一無所知」出發，拆解「語言的疾病」、「單一主神教」、與達爾文及泰勒的世紀學術激辯，以及《東方聖典叢書》對後世的深遠影響。"
        },
        {
          id: "vid-2",
          title: "比較宗教學的先驅：繆勒",
          src: "動畫/比較宗教學的先驅：繆勒.mp4",
          localKey: "",
          duration: "",
          moduleRef: "人物脈絡 · 水彩視覺版",
          desc: "以水彩時間軸與步驟圖解呈現繆勒從德國移居牛津的關鍵轉捩點，解析語言命名自然現象形成宗教崇拜的過程，並比較繆勒與羅伯遜·史密斯儀式行為論的異同。"
        },
        {
          id: "vid-3",
          title: "信仰的透鏡：馬克斯·繆勒與宗教的起源",
          src: "動畫/信仰的透鏡：馬克斯·繆勒與宗教的起源.mp4",
          localKey: "",
          duration: "",
          moduleRef: "單元二～三 · 信仰與起源",
          desc: "透過「信仰的透鏡」切入馬克斯·繆勒對宗教起源的詮釋，梳理人類感官經驗、無限感與神話語言交織的演變過程。"
        },
        {
          id: "vid-4",
          title: "弗里德里赫·馬克斯·繆勒與宗教起源",
          src: "動畫/弗里德里赫·馬克斯·繆勒與宗教起源.mp4",
          localKey: "",
          duration: "",
          moduleRef: "單元二～三 · 宗教起源論",
          desc: "深入探討繆勒如何從自然力量、無限感與比較語文學視角，說明人類宗教意識與神話系統的起源。"
        },
        {
          id: "vid-5",
          title: "單一主神教：神明如何輪流當至高神",
          src: "動畫/單一主神教：神明如何輪流當至高神.mp4",
          localKey: "",
          duration: "",
          moduleRef: "核心概念專題",
          desc: "聚焦解析繆勒杜撰的「單一主神教」（Henotheismus／輪換主神教）概念，說明依當下情境崇拜至高神的宗教心理，以及與一神論的根本差異。"
        },
        {
          id: "vid-6",
          title: "奠定現代宗教研究的三大巨擘",
          src: "動畫/奠定現代宗教研究的三大巨擘.mp4",
          localKey: "",
          duration: "",
          moduleRef: "學派比較",
          desc: "將繆勒置於現代宗教學草創時期的學術座標中，對照比較奠基世代關鍵宗教學者的研究視角與理論差異。"
        },
        {
          id: "vid-7",
          title: "神聖的研究：從繆勒到海勒的演進",
          src: "動畫/神聖的研究：從繆勒到海勒的演進.mp4",
          localKey: "",
          duration: "",
          moduleRef: "學術史演進",
          desc: "追蹤宗教學方法論的歷史脈絡，看研究焦點如何從繆勒的比較語文學與宗教科學，一路演進至海勒（Friedrich Heiler）等後世宗教現象學傳統。"
        },
        {
          id: "vid-8",
          title: "解碼神聖：宗教學研究的演進與比較",
          src: "動畫/解碼神聖：宗教學研究的演進與比較.mp4",
          localKey: "",
          duration: "",
          moduleRef: "跨視角綜合比較",
          desc: "從多視角「闡釋神聖」的高度綜覽宗教學研究典範的演進與比較，幫助學生建立宏觀的宗教學方法論地圖。"
        }
      ],
      audios: [
        {
          id: "aud-1",
          title: "隱喻變成神明：簡介繆勒到他的宗教理論",
          src: "podcast/簡介繆勒到他的宗教理論隱喻變成神明.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 01 · 全課程導讀",
          desc: "從馬克斯·繆勒的生平故事切入，以對談方式說明他如何踏入宗教學研究、「隱喻如何變成神明」的核心理論誕生脈絡，以及對現代宗教學發展的貢獻。"
        },
        {
          id: "aud-2",
          title: "繆勒：從牛津落選到開創語言學",
          src: "podcast/繆勒從牛津落選到開創語言學.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 02 · 生平與轉折",
          desc: "回顧繆勒在 1860 年牛津博登梵文教席落選的學術風波，以及他如何轉身開創比較語文學與宗教學研究的傳奇歷程。"
        },
        {
          id: "aud-3",
          title: "宙斯的印度親戚",
          src: "podcast/宙斯的印度親戚.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 03 · 比較語文學",
          desc: "從希臘的「宙斯」與印度吠陀神祇的語源親緣出發，帶你聽懂繆勒如何透過比較語文學揭開印歐神話背後的共同源頭。"
        },
        {
          id: "aud-4",
          title: "神明是怎麼被發明的",
          src: "podcast/神明是怎麼被發明的.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 04 · 宗教起源",
          desc: "剖析人類面對自然力量與超越感受時，如何透過語言命名與詩意比喻，一步步塑造出人格化的神祇觀念。"
        },
        {
          id: "aud-5",
          title: "宗教是語言的疾病嗎？",
          src: "podcast/宗教是語言的疾病嗎.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 05 · 核心命題思辨",
          desc: "直球探討繆勒最著名卻也最容易被誤解的論斷：究竟是「神話」還是「宗教」屬於語言的疾病？釐清兩者的界線。"
        },
        {
          id: "aud-6",
          title: "神話是語言的疾病",
          src: "podcast/神話是語言的疾病.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 06 · 比較神話學",
          desc: "完整解析「語言的疾病」（Disease of Language）理論：當後人遺忘古人原有的自然隱喻，神話故事如何因此誕生。"
        },
        {
          id: "aud-7",
          title: "神話其實是語言生病了",
          src: "podcast/神話其實是語言生病了.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 07 · 概念白話拆解",
          desc: "以貼近生活與易懂的案例，白話拆解文法性別、詞義轉移與神話人格化之間的微妙機制。"
        },
        {
          id: "aud-8",
          title: "神明只是語言生病的誤會",
          src: "podcast/神明只是語言生病的誤會.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 08 · 深度對談",
          desc: "從語言誤解如何演變為神話敘事的角度切入，反思語言結構對人類宗教想像力的深層影響。"
        },
        {
          id: "aud-9",
          title: "從語言疾病到神聖展現",
          src: "podcast/從語言疾病到神聖展現.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 09 · 典範演進",
          desc: "串聯十九世紀語文學派與二十世紀宗教現象學，看宗教學如何從分析語言演變走向理解「神聖的展現」。"
        },
        {
          id: "aud-10",
          title: "達爾文對決繆勒",
          src: "podcast/達爾文對決繆勒.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 10 · 世紀學術論戰",
          desc: "重返十九世紀最具火花的思想對決：繆勒為何以康德哲學與「理性語言」作為人獸界線，正面迎戰達爾文的演化論？"
        },
        {
          id: "aud-11",
          title: "宗教起源大亂鬥",
          src: "podcast/宗教起源大亂鬥.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 11 · 各學派總比較",
          desc: "將繆勒的自然神話論與泰勒萬物有靈論、羅伯遜·史密斯儀式論等經典學派同台比較，一次掌握宗教起源理論全景。"
        },
        {
          id: "aud-12",
          title: "描圖紙上的東方聖典",
          src: "podcast/描圖紙上的東方聖典.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 12 · 文獻與翻譯史",
          desc: "回顧繆勒以描圖紙臨摹梵文古卷、整理並主編五十卷《東方聖典叢書》的考據細節與跨文化翻譯歷程。"
        },
        {
          id: "aud-13",
          title: "沒去過印度的梨俱吠陀大師",
          src: "podcast/沒去過印度的梨俱吠陀大師.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 13 · 人物傳奇",
          desc: "探討終生未曾踏上印度土地的繆勒，為何仍能成為十九世紀最具影響力的《梨俱吠陀》與印度學權威學者。"
        },
        {
          id: "aud-14",
          title: "梵文手稿催生宗教學",
          src: "podcast/梵文手稿催生宗教學.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 14 · 學科起源",
          desc: "剖析倫敦東印度公司圖書館收藏的梵文手稿，如何牽動繆勒的學術生涯並催生現代比較宗教學。"
        },
        {
          id: "aud-15",
          title: "翻譯太好竟在牛津落榜",
          src: "podcast/翻譯太好竟在牛津落榜.m4a",
          cover: "podcast/隱喻變成神明.jpg",
          localKey: "",
          duration: "",
          moduleRef: "EP 15 · 牛津公案",
          desc: "深入 1860 年牛津博登梵文教席選舉背後的神學立場與派系角力，看頂尖梵文譯者繆勒意外落榜的歷史故事。"
        }
      ],
      slides: [
        {
          id: "sld-1",
          title: "弗里德里希·馬克斯·繆勒：課程主講簡報",
          src: "",
          localKey: "",
          pageCount: "",
          desc: "放置 NotebookLM 產出或課堂整理之 PDF 簡報（或 Google Slides 嵌入連結），支援線上翻閱與下載。"
        }
      ],
      mindmaps: [
        {
          id: "mm-1",
          title: "馬克斯·繆勒思想與理論全貌互動心智圖",
          src: "附加網頁/Gemini Notebook - 馬克斯·穆勒的心智圖.html",
          localKey: "",
          desc: "NotebookLM 產出之互動網頁心智圖，可直接在畫布中展開、縮放與點選節點檢視。"
        }
      ]
    },
    papers: [],
    socraticGame: {
      title: "馬克斯·繆勒：蘇格拉底反問挑戰",
      desc: "透過蘇格拉底式反問對話與核心概念挑戰卡片，檢驗對繆勒比較宗教學與語言學思想的理解，支援分頁直接遊玩與全螢幕切換。",
      url: "附加網頁/馬克斯·繆勒：蘇格拉底反問挑戰_離線版_2026-12-05.html",
      localKey: "",
      fileName: ""
    }
  }
];
