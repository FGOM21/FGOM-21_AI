export interface WorldLanguage {
  code: string;
  short: string;
  nativeName: string;
  englishName: string;
  uiMode: "ar" | "en";
}

export const WORLD_LANGUAGES: WorldLanguage[] = [
  { code: "ar", short: "AR", nativeName: "العربية", englishName: "Arabic", uiMode: "ar" },
  { code: "en", short: "EN", nativeName: "English", englishName: "English", uiMode: "en" },
  { code: "ja", short: "JA", nativeName: "日本語", englishName: "Japanese", uiMode: "en" },
  { code: "de", short: "DE", nativeName: "Deutsch", englishName: "German", uiMode: "en" },
  { code: "es", short: "ES", nativeName: "Español", englishName: "Spanish", uiMode: "en" },
  { code: "fr", short: "FR", nativeName: "Français", englishName: "French", uiMode: "en" },
  { code: "hi", short: "HI", nativeName: "हिन्दी", englishName: "Hindi", uiMode: "en" },
  { code: "zh", short: "ZH", nativeName: "中文", englishName: "Chinese", uiMode: "en" },
  { code: "ko", short: "KO", nativeName: "한국어", englishName: "Korean", uiMode: "en" },
  { code: "tr", short: "TR", nativeName: "Türkçe", englishName: "Turkish", uiMode: "en" },
  { code: "ru", short: "RU", nativeName: "Русский", englishName: "Russian", uiMode: "en" },
  { code: "pt", short: "PT", nativeName: "Português", englishName: "Portuguese", uiMode: "en" },
];

export interface LocalizedUiStrings {
  newChat: string;
  creativeStudio: string;
  images: string;
  researcher: string;
  appBuilder: string;
  platformTools: string;
  searchChats: string;
  settings: string;
  noChats: string;
  noChatsHint: string;
  composerPlaceholder: string;
}

export const UI_TRANSLATIONS: Record<string, LocalizedUiStrings> = {
  ar: {
    newChat: "محادثة برمجية جديدة",
    creativeStudio: "الاستوديو والإبداع",
    images: "الصور",
    researcher: "الباحث",
    appBuilder: "باني التطبيقات",
    platformTools: "أدوات المنصة",
    searchChats: "بحث في المحادثات...",
    settings: "إعدادات الذكاء الاصطناعي",
    noChats: "لا توجد محادثات سابقة بعد.",
    noChatsHint: "تبدأ محادثتك وتُحفظ تلقائياً في ذاكرة المتصفح.",
    composerPlaceholder: "اسأل أي شيء برمجي أو تحليلي بأي لغة أو لهجة...",
  },
  en: {
    newChat: "New Coding Chat",
    creativeStudio: "Creative Studio",
    images: "Images",
    researcher: "Researcher",
    appBuilder: "App Builder",
    platformTools: "Platform Tools",
    searchChats: "Search chats...",
    settings: "AI Settings",
    noChats: "No conversations yet.",
    noChatsHint: "Your chats are saved automatically in your browser.",
    composerPlaceholder: "Ask any coding or analysis question in any language...",
  },
  ja: {
    newChat: "新しいコーディングチャット",
    creativeStudio: "クリエイティブスタジオ",
    images: "画像生成",
    researcher: "ディープリサーチャー",
    appBuilder: "アプリビルダー",
    platformTools: "プラットフォームツール",
    searchChats: "チャットを検索...",
    settings: "AI設定",
    noChats: "まだ会話がありません。",
    noChatsHint: "会話はブラウザに自動保存されます。",
    composerPlaceholder: "コードや分析について何でも質問してください...",
  },
  de: {
    newChat: "Neuer Coding-Chat",
    creativeStudio: "Kreativstudio",
    images: "Bilder",
    researcher: "Forscher",
    appBuilder: "App-Builder",
    platformTools: "Plattform-Tools",
    searchChats: "Chats durchsuchen...",
    settings: "KI-Einstellungen",
    noChats: "Noch keine Unterhaltungen.",
    noChatsHint: "Deine Chats werden lokal im Browser gespeichert.",
    composerPlaceholder: "Stelle jede Programmier- oder Analysefrage...",
  },
  es: {
    newChat: "Nuevo chat de código",
    creativeStudio: "Estudio Creativo",
    images: "Imágenes",
    researcher: "Investigador",
    appBuilder: "Creador de Apps",
    platformTools: "Herramientas",
    searchChats: "Buscar chats...",
    settings: "Ajustes de IA",
    noChats: "Aún no hay conversaciones.",
    noChatsHint: "Tus chats se guardan automáticamente en tu navegador.",
    composerPlaceholder: "Pregunta cualquier cosa de programación o análisis...",
  },
  fr: {
    newChat: "Nouveau chat de code",
    creativeStudio: "Studio Créatif",
    images: "Images",
    researcher: "Chercheur",
    appBuilder: "Créateur d'Apps",
    platformTools: "Outils de la plateforme",
    searchChats: "Rechercher des chats...",
    settings: "Paramètres IA",
    noChats: "Aucune conversation pour l'instant.",
    noChatsHint: "Vos discussions sont enregistrées localement.",
    composerPlaceholder: "Posez n'importe quelle question technique ou d'analyse...",
  },
  hi: {
    newChat: "नई कोडिंग चैट",
    creativeStudio: "क्रिएटिव स्टूडियो",
    images: "छवियाँ",
    researcher: "गहन शोधकर्ता",
    appBuilder: "ऐप बिल्डर",
    platformTools: "प्लेटफ़ॉर्म टूल्स",
    searchChats: "चैट खोजें...",
    settings: "AI सेटिंग्स",
    noChats: "अभी कोई बातचीत नहीं है।",
    noChatsHint: "आपकी चैट ब्राउज़र में स्वतः सहेजी जाती हैं।",
    composerPlaceholder: "किसी भी भाषा में कोडिंग या विश्लेषण का प्रश्न पूछें...",
  },
  zh: {
    newChat: "新建编程对话",
    creativeStudio: "创意工作室",
    images: "图像生成",
    researcher: "深度研究员",
    appBuilder: "应用构建器",
    platformTools: "平台工具",
    searchChats: "搜索对话...",
    settings: "AI 设置",
    noChats: "暂无历史对话。",
    noChatsHint: "您的对话会自动保存在本地浏览器中。",
    composerPlaceholder: "用任意语言提出编程或分析问题...",
  },
  ko: {
    newChat: "새 코딩 채팅",
    creativeStudio: "크리에이티브 스튜디오",
    images: "이미지",
    researcher: "리서처",
    appBuilder: "앱 빌더",
    platformTools: "플랫폼 도구",
    searchChats: "채팅 검색...",
    settings: "AI 설정",
    noChats: "아직 대화가 없습니다.",
    noChatsHint: "대화는 브라우저에 자동으로 저장됩니다.",
    composerPlaceholder: "원하는 언어로 코딩 또는 분석 질문을 입력하세요...",
  },
  tr: {
    newChat: "Yeni Kodlama Sohbeti",
    creativeStudio: "Yaratıcı Stüdyo",
    images: "Görseller",
    researcher: "Araştırmacı",
    appBuilder: "Uygulama Oluşturucu",
    platformTools: "Platform Araçları",
    searchChats: "Sohbetlerde ara...",
    settings: "Yapay Zeka Ayarları",
    noChats: "Henüz sohbet yok.",
    noChatsHint: "Sohbetleriniz tarayıcınızda yerel olarak saklanır.",
    composerPlaceholder: "Herhangi bir dilde kodlama veya analiz sorusu sorun...",
  },
  ru: {
    newChat: "Новый чат для кода",
    creativeStudio: "Творческая студия",
    images: "Изображения",
    researcher: "Исследователь",
    appBuilder: "Конструктор приложений",
    platformTools: "Инструменты",
    searchChats: "Поиск по чатам...",
    settings: "Настройки ИИ",
    noChats: "Пока нет диалогов.",
    noChatsHint: "Ваши чаты автоматически сохраняются в браузере.",
    composerPlaceholder: "Задайте любой вопрос по коду или анализу...",
  },
  pt: {
    newChat: "Novo chat de código",
    creativeStudio: "Estúdio Criativo",
    images: "Imagens",
    researcher: "Pesquisador",
    appBuilder: "Criador de Apps",
    platformTools: "Ferramentas",
    searchChats: "Pesquisar chats...",
    settings: "Configurações de IA",
    noChats: "Nenhuma conversa ainda.",
    noChatsHint: "Seus chats são salvos localmente no navegador.",
    composerPlaceholder: "Faça qualquer pergunta de código ou análise...",
  },
};

export function getSavedWorldLanguage(): string {
  try {
    return localStorage.getItem("fgom21_world_lang") || "ar";
  } catch {
    return "ar";
  }
}

export function saveWorldLanguage(code: string): void {
  try {
    localStorage.setItem("fgom21_world_lang", code);
    window.dispatchEvent(new CustomEvent("fgom21:lang-changed", { detail: code }));
  } catch {}
}

export function getUiStrings(code?: string): LocalizedUiStrings {
  const key = (code || getSavedWorldLanguage() || "ar").toLowerCase();
  return UI_TRANSLATIONS[key] || UI_TRANSLATIONS.en;
}
