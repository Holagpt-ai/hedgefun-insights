import type { HomepageCalendarTab } from "@/config/homepage-v21";

export type HomepageV21Lang = "en" | "es";

type HomepageV21CopyBundle = {
  briefTitle: string;
  briefEmpty: string;
  viewAll: string;
  filingsTitle: string;
  filingsEmpty: string;
  heatmapTitle: string;
  significantMoves: string;
  marketOverview: string;
  heatmapPeriod: string;
  notAvailable: string;
  tableView: string;
  expand: string;
  explainHeatmap: string;
  aiDisabled: string;
  modelLabel: string;
  modelFast: string;
  modelStandard: string;
  modelDeep: string;
  modelFastHint: string;
  modelStandardHint: string;
  modelDeepHint: string;
  modelRequires: string;
  modelPlanSuffix: string;
  modelGateNote: string;
  previewNoAi: string;
  previewOpenChart: string;
  previewPrice: string;
  previewMarketCap: string;
  previewIndustry: string;
  loadingData: string;
  heatmapError: string;
  heatmapEmpty: string;
  heatmapData: string;
  sector: string;
  symbol: string;
  change: string;
  tileSize: string;
  otherSector: string;
  showMonth: string;
  showWeek: string;
  volumeAny: string;
  volume100k: string;
  volume1m: string;
  volumeLabel: string;
  explain: string;
  dataHours: string;
  commands: string;
  aiAnswer: string;
  close: string;
  continueAi: string;
  tryLabel: string;
  ipoTitle: string;
  ipoRecent: string;
  ipoUpcoming: string;
  source: string;
  checked: string;
  upgrade: string;
  aiError: string;
  heroTitlePrefix: string;
  heroTitleEmphasis: string;
  heroSub: string;
  heroSearchPlaceholder: string;
  heroSearchButton: string;
  heroCreateAccount: string;
  trendingLabel: string;
  basicsLink: string;
  searchNoResults: string;
  searchSearching: string;
  calendarTitle: string;
  calendarEconomicUnavailable: string;
  calendarNoEvents: (tab: HomepageCalendarTab) => string;
  calendarFeedError: string;
  calendarViewFull: string;
  calendarViewEarnings: string;
  calendarViewFullCatalyst: string;
  calendarHandoffDate: string;
  calendarToday: string;
  calendarHoliday: string;
  calendarEarlyClose: string;
  moversPriceFilterAll: string;
  moversPriceFilterGt1: string;
  moversPriceFilterGt10: string;
  newsMore: string;
  newsFeatured: string;
  newsTitle: string;
  newsMoreLink: string;
  newsUnavailable: string;
  newsEmpty: string;
  adReserved: string;
  moversTitle: string;
  moversViewAll: string;
  toolsTitle: string;
  footerNewsletterNote: string;
  footerNewsletterDeferred: string;
};

const en: HomepageV21CopyBundle = {
  briefTitle: "What matters today",
  briefEmpty: "Market facts will appear when data is available.",
  viewAll: "View all →",
  filingsTitle: "Filings & Announcements",
  filingsEmpty: "The homepage filings feed is not connected yet. Visit the calendar for available announcements.",
  heatmapTitle: "Market Heatmap",
  significantMoves: "Significant Moves",
  marketOverview: "Market overview",
  heatmapPeriod: "Heatmap period",
  notAvailable: "Not available yet",
  tableView: "Table view",
  expand: "Expand",
  explainHeatmap: "Explain the market heatmap",
  aiDisabled: "Homepage AI is disabled pending approved server-side protection.",
  modelLabel: "Analysis model",
  modelFast: "Quick",
  modelStandard: "Standard",
  modelDeep: "Deep",
  modelFastHint: "Rapid synthesis",
  modelStandardHint: "Balanced analysis",
  modelDeepHint: "Highest-detail reasoning",
  modelRequires: "Requires the",
  modelPlanSuffix: "plan",
  modelGateNote: "Choosing a model does not turn it on.",
  previewNoAi: "No sourced AI explanation is available for this stock.",
  previewOpenChart: "Click or press Enter to open the chart.",
  previewPrice: "Price",
  previewMarketCap: "Market cap",
  previewIndustry: "Industry",
  loadingData: "Loading market data…",
  heatmapError: "Market heatmap is temporarily unavailable.",
  heatmapEmpty: "No sector and market-cap data available.",
  heatmapData: "Heatmap data",
  sector: "Sector",
  symbol: "Symbol",
  change: "Change",
  tileSize: "Tile size = approximate market cap",
  otherSector: "Other",
  showMonth: "Show month",
  showWeek: "Show week",
  volumeAny: "Any volume",
  volume100k: "Min volume: 100K",
  volume1m: "Min volume: 1M",
  volumeLabel: "Minimum volume",
  explain: "Explain",
  dataHours: "Data hours",
  commands: "Commands",
  aiAnswer: "AI answer",
  close: "Close",
  continueAi: "Continue in AI Analyst",
  tryLabel: "Try",
  ipoTitle: "IPOs",
  ipoRecent: "Recent",
  ipoUpcoming: "Upcoming",
  source: "Source",
  checked: "Checked",
  upgrade: "Daily limit reached. Explore Pro for more access.",
  aiError: "Analysis is unavailable. Try again later.",

  heroTitlePrefix: "Stock Market Intelligence for",
  heroTitleEmphasis: "Every Investor",
  heroSub:
    "Research stocks, track session movers, and follow the catalysts that matter.",
  heroSearchPlaceholder: "Search a ticker, ask a question, or type / for commands",
  heroSearchButton: "Search",
  heroCreateAccount: "Create free account",
  trendingLabel: "Trending:",
  basicsLink: "New here? Start with the basics →",
  searchNoResults: "No results for",
  searchSearching: "Searching…",
  calendarTitle: "Calendar",
  calendarEconomicUnavailable:
    "No macro releases are listed for this day. U.S. economic calendar data appears here when synced to production.",
  calendarNoEvents: (tab: HomepageCalendarTab) =>
    tab === "earnings" ? "No earnings on this day." : "No catalyst events on this day.",
  calendarFeedError: "Calendar is temporarily unavailable.",
  calendarViewFull: "View full calendar →",
  calendarViewEarnings: "View earnings calendar →",
  calendarViewFullCatalyst: "View Full Calendar →",
  calendarHandoffDate: "Selected date",
  calendarToday: "Today",
  calendarHoliday: "Market holiday",
  calendarEarlyClose: "Early close",
  moversPriceFilterAll: "All prices",
  moversPriceFilterGt1: "Price > $1",
  moversPriceFilterGt10: "Price > $10",
  newsMore: "More News:",
  newsFeatured: "Featured",
  newsTitle: "Market News",
  newsMoreLink: "More news →",
  newsUnavailable: "Market news is temporarily unavailable.",
  newsEmpty: "No recent headlines.",
  adReserved: "Reserved · not activated",
  moversTitle: "Market Movers",
  moversViewAll: "View all movers →",
  toolsTitle: "Tools",
  footerNewsletterNote:
    "Daily market news in bullet point format. Subscription delivery is still rolling out; we’ll confirm by email when your signup is active.",
  footerNewsletterDeferred:
    "Newsletter delivery is not fully live yet — visit the newsletter page for the latest status.",
};

export const HOMEPAGE_V21_TOOL_COPY = {
  en: {
    watchlistDesc: "Tickers and alerts",
    watchlistGo: "Open Watchlist",
    screenerDesc: "Filter by sector, value",
    screenerGo: "Run a screen",
    moversDesc: "Gainers and losers",
    moversGo: "See movers",
    calendarsDesc: "Reports and catalysts",
    calendarsGo: "View calendars",
    trendingDesc: "Tickers gaining attention",
    trendingGo: "See what’s trending",
    proDesc: "Radar, AI Analyst",
    proGo: "Explore Pro",
  },
  es: {
    watchlistDesc: "Tickers y alertas",
    watchlistGo: "Abrir seguimiento",
    screenerDesc: "Filtra por sector y valor",
    screenerGo: "Ejecutar filtro",
    moversDesc: "Ganadores y perdedores",
    moversGo: "Ver movimientos",
    calendarsDesc: "Informes y catalizadores",
    calendarsGo: "Ver calendarios",
    trendingDesc: "Tickers que ganan atención",
    trendingGo: "Ver tendencias",
    proDesc: "Radar, analista IA",
    proGo: "Explorar Pro",
  },
} as const;

const es: HomepageV21CopyBundle = {
  briefTitle: "Qué importa hoy",
  briefEmpty: "Los datos del mercado aparecerán cuando estén disponibles.",
  viewAll: "Ver todo →",
  filingsTitle: "Informes y anuncios",
  filingsEmpty: "El feed de informes aún no está conectado. Consulta el calendario para ver los anuncios disponibles.",
  heatmapTitle: "Mapa del mercado",
  significantMoves: "Movimientos relevantes",
  marketOverview: "Resumen del mercado",
  heatmapPeriod: "Periodo del mapa",
  notAvailable: "Aún no disponible",
  tableView: "Vista de tabla",
  expand: "Ampliar",
  explainHeatmap: "Explicar el mapa del mercado",
  aiDisabled: "La IA de inicio está desactivada hasta aprobar la protección del servidor.",
  modelLabel: "Modelo de análisis",
  modelFast: "Rápido",
  modelStandard: "Estándar",
  modelDeep: "Profundo",
  modelFastHint: "Síntesis rápida",
  modelStandardHint: "Análisis equilibrado",
  modelDeepHint: "Razonamiento con el máximo detalle",
  modelRequires: "Requiere el plan",
  modelPlanSuffix: "",
  modelGateNote: "Elegir un modelo no la activa.",
  previewNoAi: "No hay una explicación de IA con fuentes para esta acción.",
  previewOpenChart: "Haz clic o pulsa Intro para abrir el gráfico.",
  previewPrice: "Precio",
  previewMarketCap: "Capitalización",
  previewIndustry: "Industria",
  loadingData: "Cargando datos del mercado…",
  heatmapError: "El mapa del mercado no está disponible temporalmente.",
  heatmapEmpty: "No hay datos de sectores y capitalización disponibles.",
  heatmapData: "Datos del mapa",
  sector: "Sector",
  symbol: "Símbolo",
  change: "Cambio",
  tileSize: "Tamaño = capitalización aproximada",
  otherSector: "Otros",
  showMonth: "Mostrar mes",
  showWeek: "Mostrar semana",
  volumeAny: "Cualquier volumen",
  volume100k: "Volumen mín.: 100K",
  volume1m: "Volumen mín.: 1M",
  volumeLabel: "Volumen mínimo",
  explain: "Explicar",
  dataHours: "Horario de datos",
  commands: "Comandos",
  aiAnswer: "Respuesta de IA",
  close: "Cerrar",
  continueAi: "Continuar en el analista IA",
  tryLabel: "Prueba",
  ipoTitle: "OPVs",
  ipoRecent: "Recientes",
  ipoUpcoming: "Próximas",
  source: "Fuente",
  checked: "Consultado",
  upgrade: "Límite diario alcanzado. Explora Pro para más acceso.",
  aiError: "El análisis no está disponible. Inténtalo más tarde.",

  heroTitlePrefix: "Inteligencia bursátil para",
  heroTitleEmphasis: "cada inversor",
  heroSub:
    "Investiga acciones, sigue los movimientos de la sesión y los catalizadores relevantes.",
  heroSearchPlaceholder: "Busca un ticker, haz una pregunta o escribe / para comandos",
  heroSearchButton: "Buscar",
  heroCreateAccount: "Crear cuenta gratis",
  trendingLabel: "Tendencias:",
  basicsLink: "¿Nuevo aquí? Empieza con lo básico →",
  searchNoResults: "Sin resultados para",
  searchSearching: "Buscando…",
  calendarTitle: "Calendario",
  calendarEconomicUnavailable:
    "Los datos económicos aún no están disponibles en la página de inicio.",
  calendarNoEvents: (tab: HomepageCalendarTab) =>
    tab === "earnings" ? "No hay ganancias este día." : "No hay catalizadores este día.",
  calendarFeedError: "El calendario no está disponible temporalmente.",
  calendarViewFull: "Ver calendario completo →",
  calendarViewEarnings: "Ver calendario de ganancias →",
  calendarViewFullCatalyst: "Ver calendario completo →",
  calendarHandoffDate: "Fecha seleccionada",
  calendarToday: "Hoy",
  calendarHoliday: "Feriado bursátil",
  calendarEarlyClose: "Cierre anticipado",
  moversPriceFilterAll: "Todos los precios",
  moversPriceFilterGt1: "Precio > $1",
  moversPriceFilterGt10: "Precio > $10",
  newsMore: "Más noticias:",
  newsFeatured: "Destacado",
  newsTitle: "Noticias del mercado",
  newsMoreLink: "Más noticias →",
  newsUnavailable: "Las noticias no están disponibles temporalmente.",
  newsEmpty: "No hay titulares recientes.",
  adReserved: "Reservado · sin activar",
  moversTitle: "Movimientos del mercado",
  moversViewAll: "Ver todos los movimientos →",
  toolsTitle: "Herramientas",
  footerNewsletterNote:
    "Noticias diarias del mercado. La entrega aún está en despliegue; confirmaremos por correo cuando tu registro esté activo.",
  footerNewsletterDeferred:
    "La newsletter aún no está totalmente activa — visita la página de newsletter para el estado actual.",
};

export function homepageV21Copy(lang: HomepageV21Lang) {
  return lang === "es" ? es : en;
}