import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { VisualIntelligenceProvider } from "@/components/visual-intelligence/VisualIntelligenceProvider";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { RouteLoadingFallback } from "@/components/utils/RouteLoadingFallback";
import {
  LazyActionCenter,
  LazyAdminAlerts,
  LazyAdminAnalytics,
  LazyAdminDashboard,
  LazyAdminMarket,
  LazyAdminNews,
  LazyAdminOperations,
  LazyAdminSeo,
  LazyAdminSettings,
  LazyAdminSubscriptions,
  LazyAdminUsers,
  LazyAIAnalyst,
  LazyAMInbox,
  LazyCatalyst,
  LazyChartPage,
  LazyHeatmapPage,
  LazyJournalAnalytics,
  LazyJournalCalendar,
  LazyJournalCoach,
  LazyJournalDailyReview,
  LazyJournalLegacyRedirect,
  LazyJournalNewTrade,
  LazyJournalNotebook,
  LazyJournalNotebookEntry,
  LazyJournalOnboarding,
  LazyJournalOverview,
  LazyJournalPlaybookDetail,
  LazyJournalPlaybooks,
  LazyJournalReportBuilder,
  LazyJournalReportSchedule,
  LazyJournalReports,
  LazyJournalSavedReport,
  LazyJournalSettings,
  LazyJournalShell,
  LazyJournalTradeDetail,
  LazyJournalTrades,
  LazyPMInbox,
  LazyScreeners,
  LazyStockDetail,
  LazyScreener,
  LazyMoversPage,
  LazyWatchlistPage,
  LazyEtfDetailPage,
  LazyArticleDetailPage,
  LazyNewsPage,
  LazyEarningsPage,
  LazyCatalystCalendarPage,
  LazyDashboardHome,
  LazyPriceAlertsPage,
  LazyDashboardNewsPage,
  LazyCommunityWaitlistPage,
  LazyAiTraderPage,
} from "@/lazyPages";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import PublicLayout from "@/layouts/PublicLayout";
import AdminLayout from "@/layouts/AdminLayout";
import DashboardLayout from "@/layouts/DashboardLayout";
import SmartLayout from "@/layouts/SmartLayout";
import { AI_TRADER_DASHBOARD_PATH, AI_TRADER_LEGACY_GAME_PATH } from "@/lib/ai-trader/operating-mode";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import { RecentIposPage, UpcomingIposPage } from "./pages/ipos/IpoPages";
import IpoNewsPage from "./pages/ipos/IpoNewsPage";
import ProPage from "./pages/pro/ProPage";
import AccountPage from "./pages/account/AccountPage";
import BillingPage from "./pages/account/BillingPage";
import StubPage from "./pages/stubs/StubPage";
import StockExchangesPage from "./pages/stocks/StockExchangesPage";
import IndustryPage from "./pages/stocks/IndustryPage";
import StockListsPage from "./pages/stocks/StockListsPage";
import TopAnalystsPage from "./pages/stocks/TopAnalystsPage";
import TopStocksPage from "./pages/stocks/TopStocksPage";
import CorporateActionsPage from "./pages/stocks/CorporateActionsPage";
import EtfNewLaunchesPage from "./pages/etf/EtfNewLaunchesPage";
import EtfProvidersPage from "./pages/etf/EtfProvidersPage";
import EtfMainPage from "./pages/etf/EtfMainPage";
import ChartLandingPage from "./pages/chart/ChartLandingPage";
import NewsletterPage from "./pages/newsletter/NewsletterPage";
import UnsubscribePage from "@/pages/newsletter/UnsubscribePage";
import ToolsPage from "./pages/tools/ToolsPage";
import AboutPage from "./pages/static/AboutPage";
import ContactPage from "./pages/static/ContactPage";
import FaqPage from "./pages/static/FaqPage";
import AdvertisePage from "./pages/static/AdvertisePage";
import TermsPage from "./pages/static/TermsPage";
import PrivacyPage from "./pages/static/PrivacyPage";
import DisclaimerPage from "./pages/static/DisclaimerPage";
import AffiliatesPage from "./pages/static/AffiliatesPage";
import SupportPage from "./pages/static/SupportPage";
import SitemapPage from "./pages/static/SitemapPage";
import DownloadPage from "./pages/static/DownloadPage";
import SymbolLookupPage from "./pages/tools/SymbolLookupPage";
import ScrollToTop from "./components/utils/ScrollToTop";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import AuthRoutePage from "./pages/auth/AuthRoutePage";
import OAuthConsent from "./pages/auth/OAuthConsent";

import { RouteChangeTracker } from "@/components/analytics/RouteChangeTracker";
import MethodologyPage from "./pages/static/MethodologyPage";
import DividendsPage from "./pages/stocks/DividendsPage";
import StockSplitsPage from "./pages/stocks/StockSplitsPage";
import EtfTopPage from "./pages/etf/EtfTopPage";
import SpacPage from "./pages/ipos/SpacPage";

const IpoStatisticsPage = lazy(() => import("./pages/ipos/IpoStatisticsPage"));
const AnalystProfilePage = lazy(() => import("./pages/stocks/AnalystProfilePage"));
const CagrCalculatorPage = lazy(() => import("./pages/tools/CagrCalculatorPage"));
const DividendCalculatorPage = lazy(() => import("./pages/tools/DividendCalculatorPage"));

const AllStocksPage = lazy(() => import("./pages/stocks/AllStocksPage"));
const IpoScreenerPage = lazy(() => import("./pages/ipos/IpoScreenerPage"));
const StockComparePage = lazy(() => import("./pages/stocks/StockComparePage"));
const StockListDetailPage = lazy(() => import("./pages/stocks/StockListDetailPage"));
const EtfScreenerPage = lazy(() => import("./pages/etf/EtfScreenerPage"));
const EtfComparePage = lazy(() => import("./pages/etf/EtfComparePage"));
const TrendingPage = lazy(() => import("./pages/trending/TrendingPage"));
const GainersPage = lazy(() => import("./pages/markets/GainersPage"));
const LosersPage = lazy(() => import("./pages/markets/LosersPage"));
const ActivePage = lazy(() => import("./pages/markets/ActivePage"));
const PremarketPage = lazy(() => import("./pages/markets/PremarketPage"));
const AfterHoursPage = lazy(() => import("./pages/markets/AfterHoursPage"));
const ArticlesPage = lazy(() => import("./pages/articles/ArticlesPage"));

const queryClient = new QueryClient();

const StrategyLabPreview = import.meta.env.DEV ? lazy(() => import("@/pages/StrategyLabPreview")) : null;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <VisualIntelligenceProvider>
              <RouteChangeTracker />
              <ScrollToTop />
              <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                {/* OAuth consent route — outside PublicLayout so it renders standalone */}
                {StrategyLabPreview && <Route path="/dev/strategy-lab" element={<StrategyLabPreview />} />}
                <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
                {/* Public routes */}

                <Route element={<PublicLayout />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/stocks" element={<AllStocksPage />} />
                  <Route path="/stocks/:ticker" element={<LazyStockDetail />} />
                  <Route path="/screener" element={<LazyScreener />} />
                  <Route path="/movers/:type" element={<LazyMoversPage />} />
                  <Route path="/movers" element={<LazyMoversPage />} />
                  <Route path="/ipos/recent" element={<RecentIposPage />} />
                  <Route path="/ipos/calendar" element={<UpcomingIposPage />} />
                  <Route path="/ipos/statistics" element={<IpoStatisticsPage />} />
                  <Route path="/ipos/news" element={<IpoNewsPage />} />
                  <Route path="/ipos/screener" element={<IpoScreenerPage />} />
                  <Route path="/ipos/upcoming" element={<UpcomingIposPage />} />
                  <Route path="/ipos" element={<RecentIposPage />} />
                  <Route path="/earnings" element={<LazyEarningsPage />} />
                  <Route path="/calendar" element={<LazyCatalystCalendarPage />} />
                  <Route path="/pro" element={<ProPage />} />
                  <Route path="/news" element={<LazyNewsPage />} />
                  <Route path="/stocks/exchanges" element={<StockExchangesPage />} />
                  <Route path="/stocks/compare" element={<StockComparePage />} />
                  <Route path="/stocks/industry" element={<IndustryPage />} />
                  <Route path="/stocks/lists" element={<StockListsPage />} />
                  <Route path="/stocks/lists/:slug" element={<StockListDetailPage />} />
                  <Route path="/stocks/analysts/:slug" element={<AnalystProfilePage />} />
                  <Route path="/stocks/analysts" element={<TopAnalystsPage />} />
                  <Route path="/stocks/top-stocks" element={<TopStocksPage />} />
                  <Route path="/stocks/corporate-actions" element={<CorporateActionsPage />} />

                  {/* Stub pages */}
                  <Route path="/dividends" element={<DividendsPage />} />
                  <Route path="/splits" element={<StockSplitsPage />} />
                  <Route path="/etfs" element={<EtfMainPage />} />
                  <Route path="/etf/screener" element={<Navigate to="/etfs/screener" replace />} />
                  <Route path="/etfs/screener" element={<EtfScreenerPage />} />
                  <Route path="/etf/compare" element={<EtfComparePage />} />
                  <Route path="/etf/list/new" element={<EtfNewLaunchesPage />} />
                  <Route path="/etf/provider" element={<EtfProvidersPage />} />
                  <Route path="/etf/:symbol" element={<LazyEtfDetailPage />} />
                  <Route path="/etfs/top" element={<EtfTopPage />} />
                  <Route path="/etfs/:symbol" element={<LazyEtfDetailPage />} />
                  <Route path="/etfs/compare" element={<StubPage title="ETF Comparison" description="Side-by-side comparison of up to 4 ETFs across all key metrics." />} />
                  <Route path="/trending" element={<TrendingPage />} />
                  <Route path="/markets" element={<Navigate to="/markets/gainers" replace />} />
                  <Route path="/markets/gainers" element={<GainersPage />} />
                  <Route path="/markets/losers" element={<LosersPage />} />
                  <Route path="/markets/active" element={<ActivePage />} />
                  <Route path="/markets/premarket" element={<PremarketPage />} />
                  <Route path="/markets/after-hours" element={<AfterHoursPage />} />
                  <Route path="/markets/heatmap" element={<LazyHeatmapPage />} />
                  <Route path="/articles" element={<ArticlesPage />} />
                  <Route path="/articles/:slug" element={<LazyArticleDetailPage />} />
                  <Route path="/chart" element={<ChartLandingPage />} />
                  
                  <Route path="/tools" element={<ToolsPage />} />
                  <Route path="/tools/cagr-calculator" element={<CagrCalculatorPage />} />
                  <Route path="/tools/dividend-calculator" element={<DividendCalculatorPage />} />
                  <Route path="/tools/symbol-lookup" element={<SymbolLookupPage />} />
                  <Route path="/ipos/spac" element={<SpacPage />} />
                  <Route path="/download" element={<DownloadPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faq" element={<FaqPage />} />
                  <Route path="/methodology" element={<MethodologyPage />} />
                  <Route path="/advertise" element={<AdvertisePage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
                  <Route path="/terms-of-service" element={<Navigate to="/terms" replace />} />
                  <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />
                  <Route path="/disclaimer" element={<DisclaimerPage />} />
                  <Route path="/affiliates" element={<AffiliatesPage />} />
                  
                  <Route path="/sitemap" element={<SitemapPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/signup" element={<AuthRoutePage defaultMode="signup" />} />
                  <Route path="/login" element={<AuthRoutePage defaultMode="login" />} />
                  <Route path="/register" element={<Navigate to="/signup" replace />} />
                  <Route path="/sign-up" element={<Navigate to="/signup" replace />} />
                  {/* Public Watchlist shell — never dashboard sidebar */}
                  <Route path="/watchlist" element={<LazyWatchlistPage />} />
                </Route>

                {/* Dashboard routes */}
                <Route element={<DashboardLayout />}>
                  <Route path="/dashboard" element={<LazyDashboardHome />} />
                  <Route path="/dashboard/pre-market" element={<LazyAMInbox />} />
                  <Route path="/dashboard/after-hours" element={<LazyPMInbox />} />
                  <Route path="/dashboard/am" element={<Navigate to="/dashboard/pre-market" replace />} />
                  <Route path="/dashboard/pm" element={<Navigate to="/dashboard/after-hours" replace />} />
                  <Route path="/dashboard/screeners" element={<LazyScreeners />} />
                  <Route path="/dashboard/ai" element={<LazyAIAnalyst />} />
                  <Route path="/dashboard/watchlist" element={<LazyWatchlistPage />} />
                  <Route path="/dashboard/journal" element={<LazyJournalShell />}>
                    <Route index element={<LazyJournalOverview />} />
                    <Route path="onboarding" element={<LazyJournalOnboarding />} />
                    <Route path="calendar" element={<LazyJournalCalendar />} />
                    <Route path="daily-review" element={<LazyJournalDailyReview />} />
                    <Route path="daily-review/:date" element={<LazyJournalDailyReview />} />
                    <Route path="trades" element={<LazyJournalTrades />} />
                    <Route path="trades/new" element={<LazyJournalNewTrade />} />
                    <Route path="trades/:tradeId" element={<LazyJournalTradeDetail />} />
                    <Route path="notebook" element={<LazyJournalNotebook />} />
                    <Route path="notebook/new" element={<LazyJournalNotebookEntry />} />
                    <Route path="notebook/:entryId" element={<LazyJournalNotebookEntry />} />
                    <Route path="playbooks" element={<LazyJournalPlaybooks />} />
                    <Route path="playbooks/:playbookId" element={<LazyJournalPlaybookDetail />} />
                    <Route path="reports" element={<LazyJournalReports />} />
                    <Route path="reports/new" element={<LazyJournalReportBuilder />} />
                    <Route path="reports/:reportId" element={<LazyJournalSavedReport />} />
                    <Route path="reports/:reportId/schedule" element={<LazyJournalReportSchedule />} />
                    <Route path="analytics" element={<LazyJournalAnalytics />} />
                    <Route path="analytics/:analysisId" element={<LazyJournalAnalytics />} />
                    <Route path="coach" element={<LazyJournalCoach />} />
                    <Route path="settings" element={<LazyJournalSettings />} />
                  </Route>
                  <Route path={AI_TRADER_DASHBOARD_PATH} element={<LazyAiTraderPage />} />
                  <Route path={AI_TRADER_LEGACY_GAME_PATH} element={<Navigate to={AI_TRADER_DASHBOARD_PATH} replace />} />
                  <Route path="/dashboard/action-center" element={<LazyActionCenter />} />
                  <Route path="/dashboard/catalyst" element={<LazyCatalyst />} />
                  <Route path="/dashboard/alerts" element={<LazyPriceAlertsPage />} />
                  <Route path="/dashboard/news" element={<LazyDashboardNewsPage />} />
                  <Route path="/dashboard/community" element={<LazyCommunityWaitlistPage />} />
                </Route>

                {/* Smart routes — dashboard chrome if authed, public chrome if not */}
                <Route element={<SmartLayout />}>
                  <Route path="/journal" element={<LazyJournalLegacyRedirect />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/account/billing" element={<BillingPage />} />
                  <Route path="/support" element={<SupportPage />} />
                </Route>

                {/* Chart routes — standalone layout */}
                <Route path="/chart/:ticker" element={<LazyChartPage />} />

                {/* Newsletter — standalone layout */}
                <Route path="/newsletter" element={<NewsletterPage />} />
                <Route path="/unsubscribe" element={<UnsubscribePage />} />

                {/* Admin routes */}
                <Route element={<AdminLayout />}>
                  <Route path="/admin" element={<LazyAdminDashboard />} />
                  <Route path="/admin/users" element={<LazyAdminUsers />} />
                  <Route path="/admin/subscriptions" element={<LazyAdminSubscriptions />} />
                  <Route path="/admin/analytics" element={<LazyAdminAnalytics />} />
                  <Route path="/admin/news" element={<LazyAdminNews />} />
                  <Route path="/admin/market" element={<LazyAdminMarket />} />
                  <Route path="/admin/operations" element={<LazyAdminOperations />} />
                  <Route path="/admin/seo" element={<LazyAdminSeo />} />
                  <Route path="/admin/alerts" element={<LazyAdminAlerts />} />
                  <Route path="/admin/settings" element={<LazyAdminSettings />} />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
              </VisualIntelligenceProvider>
            </BrowserRouter>
          </TooltipProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
