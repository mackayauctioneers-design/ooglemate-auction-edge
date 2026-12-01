import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { BobSiteContextProvider } from "@/contexts/BobSiteContext";
import { BobContextProvider } from "@/contexts/BobContext";
import { OperatorGuard } from "@/components/guards/OperatorGuard";
import { RequireAdmin } from "@/components/guards/RequireAdmin";
import { RequireAuth } from "@/components/guards/RequireAuth";
import TradingDeskHome from "@/components/trading-desk/TradingDeskHome";

// Dealer pages
import TradingDeskPage from "./pages/DealerTradingDeskPage";
import DealsPage from "./pages/DealsPage";
import DealDetailPage from "./pages/DealDetailPage";
import SalesUploadPage from "./pages/carbitrage/SalesUploadPage";
import SalesInsightsPage from "./pages/SalesInsightsPage";
import AuthPage from "./pages/AuthPage";
import PricingPage from "./pages/PricingPage";
import OnboardingPage from "./pages/OnboardingPage";
import DealerHomePage from "./pages/DealerHomePage";
import MyHuntsPage from "./pages/MyHuntsPage";
import SettingsPage from "./pages/SettingsPage";
import NotFound from "./pages/NotFound";
import ArchitectureOverviewPage from "./pages/ArchitectureOverviewPage";
import ValoPage from "./pages/ValoPage";
import ScanGuidePage from "./pages/ScanGuidePage";
import FindCarsPage from "./pages/FindCarsPage";
import WholesaleQueuePage from "./pages/WholesaleQueuePage";
import ListingsPage from "./pages/ListingsPage";

// Operator pages
import OperatorDashboardPage from "./pages/operator/OperatorDashboardPage";
import OpsPage from "./pages/operator/OpsPage";
import EasyCarsPostingPage from "./pages/operator/EasyCarsPostingPage";
import OperatorIngestionHealthPage from "./pages/operator/OperatorIngestionHealthPage";
import IngestionAuditPage from "./pages/operator/IngestionAuditPage";
import CronAuditPage from "./pages/operator/CronAuditPage";
import TrapHealthAlertsPage from "./pages/operator/TrapHealthAlertsPage";
import JobQueuePage from "./pages/operator/JobQueuePage";
import AgentConduitPage from "./pages/operator/AgentConduitPage";
import TrapsRegistryPage from "./pages/operator/TrapsRegistryPage";
import PreflightQueuePage from "./pages/operator/PreflightQueuePage";
import FingerprintsExplorerPage from "./pages/operator/FingerprintsExplorerPage";
import FeedingModeReportPage from "./pages/operator/FeedingModeReportPage";
import BenchmarkGapPanel from "./pages/operator/BenchmarkGapPanel";
import BenchmarkWatchlistPage from "./pages/operator/BenchmarkWatchlistPage";
import AddAuctionSourcePage from "./pages/operator/AddAuctionSourcePage";
import OperatorDealerSpecsPage from "./pages/operator/DealerSpecsPage";
import FranchisePortalFeedsPage from "./pages/operator/FranchisePortalFeedsPage";
import VASalesDataPage from "./pages/operator/VASalesDataPage";
import TriggerQAPage from "./pages/operator/TriggerQAPage";
import DealerUrlIntakePage from "./pages/operator/DealerUrlIntakePage";
import TargetsPoolPage from "./pages/operator/TargetsPoolPage";
import OperatorTradingDeskPage from "./pages/operator/TradingDeskPage";
import CrossSafeMonitorPage from "./pages/operator/CrossSafeMonitorPage";
import OperatorDealerUploadPage from "./pages/operator/OperatorDealerUploadPage";
import ManualIntakePage from "./pages/operator/ManualIntakePage";
import OogleBotPage from "./pages/operator/OogleBotPage";
import DealerProfilesPage from "./pages/operator/DealerProfilesPage";
import DealerActivationPage from "./pages/operator/DealerActivationPage";
import UnmappedScrapeSourcesPage from "./pages/operator/UnmappedScrapeSourcesPage";
import VAIntakePage from "./pages/VAIntakePage";
import VATasksPage from "./pages/VATasksPage";
import MandateFeedPage from "./pages/MandateFeedPage";
import DemoLoginPage from "./pages/DemoLoginPage";
import DemoDashboardPage from "./pages/dealer/DemoDashboardPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import DealerWelcomePage from "./pages/dealer/DealerWelcomePage";
import WinFlowPage from "./pages/onboarding/WinFlowPage";
import InvitePage from "./pages/InvitePage";

// Carbitrage legacy pages kept for operator access
import JoshInboxPage from "./pages/carbitrage/JoshInboxPage";
import JoshDealDeskPage from "./pages/carbitrage/JoshDealDeskPage";
import WatchlistPage from "./pages/carbitrage/WatchlistPage";
import DaveInboxPage from "./pages/carbitrage/DaveInboxPage";
import DealerUrlBankPage from "./pages/carbitrage/DealerUrlBankPage";
import GrokMissionPage from "./pages/carbitrage/GrokMissionPage";
import UnifiedAlertsPage from "./pages/UnifiedAlertsPage";
import SearchLotsPage from "./pages/SearchLotsPage";
import TrapInventoryPage from "./pages/TrapInventoryPage";
import UpcomingAuctionsPage from "./pages/UpcomingAuctionsPage";
import ValuationPage from "./pages/ValuationPage";
import HuntsPage from "./pages/HuntsPage";
import HuntDetailPage from "./pages/HuntDetailPage";

// Restored orphaned pages (previously redirected)
import DealerIntelligencePage from "./pages/DealerIntelligencePage";
import BuyAgainTargetsPage from "./pages/BuyAgainTargetsPage";
import WinnersWatchlistPage from "./pages/WinnersWatchlistPage";
import ReplicationEnginePage from "./pages/ReplicationEnginePage";
import MatchesInboxPage from "./pages/MatchesInboxPage";
import MatchesPage from "./pages/MatchesPage";
import LiveAlertsPage from "./pages/LiveAlertsPage";
import RetailSignalsPage from "./pages/RetailSignalsPage";
import OpportunitiesPage from "./pages/OpportunitiesPage";
import TodayPage from "./pages/TodayPage";
import DealerDashboardPage from "./pages/DealerDashboardPage";
import FingerprintsPage from "./pages/FingerprintsPage";
import BuyerReviewQueuePage from "./pages/BuyerReviewQueuePage";
import SalesReviewPage from "./pages/SalesReviewPage";
import JoshDailyTargetsPage from "./pages/JoshDailyTargetsPage";
import LogSalePage from "./pages/LogSalePage";
import RegionalDashboardPage from "./pages/RegionalDashboardPage";
import SavedSearchesPage from "./pages/SavedSearchesPage";
import AdminToolsPage from "./pages/AdminToolsPage";
import AlertsPage from "./pages/AlertsPage";
import PicklesIngestionPage from "./pages/PicklesIngestionPage";
import AuctionEnrichmentQueuePage from "./pages/operator/AuctionEnrichmentQueuePage";
import HuntAlertsPage from "./pages/HuntAlertsPage";
import DealerOogleBotPage from "./pages/DealerOogleBotPage";
import AlertsMatchesPage from "./pages/operator/AlertsMatchesPage";
import DealerBuyingPage from "./pages/operator/DealerBuyingPage";
import PipelineHealthPage from "./pages/operator/PipelineHealthPage";
import BuyIntelligencePage from "./pages/operator/BuyIntelligencePage";
import DataSourcesPage from "./pages/operator/DataSourcesPage";
import AuctionSourcesPage from "./pages/operator/AuctionSourcesPage";
import MorningBriefPage from "./pages/operator/MorningBriefPage";
import FingerprintPerformancePage from "./pages/operator/FingerprintPerformancePage";
import DealerDemandDeskPage from "./pages/operator/DealerDemandDeskPage";
import CarSalesWatchPage from "./pages/operator/CarSalesWatchPage";
import DealerManagementPage from "./pages/operator/DealerManagementPage";
import DealerMasterProfilePage from "./pages/operator/DealerMasterProfilePage";
import AJHReportPage from "./pages/dealer/AJHReportPage";
import DealerOpportunityFeedPage from "./pages/dealer/DealerOpportunityFeedPage";
import DealerRadarPage from "./pages/dealer/DealerRadarPage";
import BuyerTerminalPage from "./pages/fleet/BuyerTerminalPage";
import FleetDashboardPage from "./pages/fleet/FleetDashboardPage";
import FingerprintAlertTogglePage from "./pages/operator/FingerprintAlertTogglePage";
import WestsideMikePage from "./pages/operator/WestsideMikePage";
import WestsidePage from "./pages/WestsidePage";
import PortalLoginPage from "./portal/LoginPage";
import PortalShell from "./portal/Shell";
import PortalFindsPage from "./portal/FindsPage";
import PortalDeskPage from "./portal/desk/DeskPage";
import DealerLandingRedirect from "./portal/DealerLandingRedirect";
import PortalFindDetailPage from "./portal/FindDetailPage";
import PortalDnaPage from "./portal/DnaPage";
import PortalAlertsPage from "./portal/AlertsPage";
import PortalInsightsPage from "./portal/InsightsPage";
import PortalImportPage from "./portal/ImportPage";
import PortalConnectPage from "./portal/ConnectPage";
import {
  BuyerMessagesPage,
  BuyerPriceHistoryPage,
  WholesaleBuyerPage,
  WholesaleComparePage,
  WholesaleGuidePage,
  WholesaleHandoverPage,
  WholesaleHeldPage,
  WholesaleSendPage,
  WholesaleStartPage,
  WholesaleUpdatesPage,
} from "./portal/wholesale/WholesalePages";

const queryClient = new QueryClient();

// ============================================================================
// ROUTING: DEALER MODE vs OPERATOR MODE
// ============================================================================
// Dealer Mode: Primary UI for dealers - Search Lots, Upcoming Auctions, etc.
// Operator Mode: Backend controls for admin/internal users only.
// 
// - Dealer routes: /, /upcoming-auctions, /search-lots, /matches, /valuation, etc.
// - Operator routes: /operator/* (protected by OperatorGuard)
// - Admin tools: /admin-tools/* (protected by RequireAdmin)
// ============================================================================

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrowserRouter>
        <BobSiteContextProvider>
          <BobContextProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <DealerLandingRedirect />
            <Routes>
              {/* === DEALER ROUTES === */}
              <Route path="/westside" element={<WestsidePage />} />
              <Route path="/listings" element={<ListingsPage />} />
              <Route path="/" element={<TradingDeskHome />} />
              <Route path="/dealer-home" element={<RequireAuth><TradingDeskPage /></RequireAuth>} />
              <Route path="/find-cars" element={<RequireAuth><FindCarsPage /></RequireAuth>} />
              <Route path="/sales-upload" element={<RequireAuth><SalesUploadPage /></RequireAuth>} />
              <Route path="/sales-insights" element={<RequireAuth><SalesInsightsPage /></RequireAuth>} />
              <Route path="/valo" element={<RequireAuth><ValoPage /></RequireAuth>} />
              <Route path="/scan-guide" element={<RequireAuth><ScanGuidePage /></RequireAuth>} />
              <Route path="/ooglebot" element={<RequireAuth><DealerOogleBotPage /></RequireAuth>} />
              <Route path="/my-hunts" element={<RequireAuth><MyHuntsPage /></RequireAuth>} />
              <Route path="/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
              <Route path="/onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />
              <Route path="/onboarding/win-flow" element={<RequireAuth><WinFlowPage /></RequireAuth>} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/dealer/welcome" element={<RequireAuth><DealerWelcomePage /></RequireAuth>} />
              <Route path="/demo" element={<DemoDashboardPage />} />
              <Route path="/portal/login" element={<PortalLoginPage />} />
              <Route path="/portal/desk" element={<PortalDeskPage />} />
              <Route path="/portal/buyer-view" element={<WholesaleBuyerPage />} />
              <Route path="/portal/buyer-prices" element={<BuyerPriceHistoryPage />} />
              <Route path="/portal/buyer-alerts" element={<BuyerMessagesPage />} />
              <Route path="/portal" element={<PortalShell />}>
                <Route index element={<Navigate to="/portal/desk" replace />} />
                <Route path="finds" element={<PortalFindsPage />} />
                <Route path="finds/:id" element={<PortalFindDetailPage />} />
                <Route path="dna" element={<PortalDnaPage />} />
                <Route path="alerts" element={<PortalAlertsPage />} />
                <Route path="insights" element={<PortalInsightsPage />} />
                <Route path="import" element={<PortalImportPage />} />
                <Route path="connect" element={<PortalConnectPage />} />
                <Route path="wholesale" element={<Navigate to="/portal/wholesale/start" replace />} />
                <Route path="wholesale/start" element={<WholesaleStartPage />} />
                <Route path="wholesale/guide" element={<WholesaleGuidePage />} />
                <Route path="wholesale/send" element={<WholesaleSendPage />} />
                <Route path="wholesale/held" element={<WholesaleHeldPage />} />
                <Route path="wholesale/compare" element={<WholesaleComparePage />} />
                <Route path="wholesale/handover" element={<WholesaleHandoverPage />} />
                <Route path="wholesale/updates" element={<WholesaleUpdatesPage />} />
              </Route>
              <Route path="/dealer/demo-dashboard" element={<DemoDashboardPage />} />
              <Route path="/architecture" element={<RequireAuth><OperatorGuard><ArchitectureOverviewPage /></OperatorGuard></RequireAuth>} />
              <Route path="/invite" element={<InvitePage />} />

              {/* === LEGACY REDIRECTS — dealer nav still points to trading desk === */}

              {/* === OPERATOR-ONLY ROUTES (restored intelligence systems) === */}
              <Route path="/intelligence" element={<OperatorGuard><DealerIntelligencePage /></OperatorGuard>} />
              <Route path="/buy-again" element={<OperatorGuard><BuyAgainTargetsPage /></OperatorGuard>} />
              <Route path="/winners" element={<OperatorGuard><WinnersWatchlistPage /></OperatorGuard>} />
              <Route path="/replication" element={<OperatorGuard><ReplicationEnginePage /></OperatorGuard>} />
              <Route path="/matches" element={<OperatorGuard><MatchesPage /></OperatorGuard>} />
              <Route path="/matches-inbox" element={<OperatorGuard><MatchesInboxPage /></OperatorGuard>} />
              <Route path="/live-alerts" element={<OperatorGuard><LiveAlertsPage /></OperatorGuard>} />
              <Route path="/retail-signals" element={<OperatorGuard><RetailSignalsPage /></OperatorGuard>} />
              <Route path="/opportunities" element={<OperatorGuard><OpportunitiesPage /></OperatorGuard>} />
              <Route path="/today" element={<RequireAuth><TodayPage /></RequireAuth>} />
              <Route path="/dealer-dashboard" element={<OperatorGuard><DealerDashboardPage /></OperatorGuard>} />
              <Route path="/fingerprints-legacy" element={<OperatorGuard><FingerprintsPage /></OperatorGuard>} />
              <Route path="/buyer-review" element={<OperatorGuard><BuyerReviewQueuePage /></OperatorGuard>} />
              <Route path="/sales-review" element={<OperatorGuard><SalesReviewPage /></OperatorGuard>} />
              <Route path="/josh-targets" element={<OperatorGuard><JoshDailyTargetsPage /></OperatorGuard>} />
              <Route path="/log-sale" element={<OperatorGuard><LogSalePage /></OperatorGuard>} />
              <Route path="/regional" element={<OperatorGuard><RegionalDashboardPage /></OperatorGuard>} />
              <Route path="/saved-searches" element={<OperatorGuard><SavedSearchesPage /></OperatorGuard>} />
              <Route path="/admin-tools-legacy" element={<OperatorGuard><AdminToolsPage /></OperatorGuard>} />
              <Route path="/alerts-legacy" element={<OperatorGuard><AlertsPage /></OperatorGuard>} />
              <Route path="/pickles-ingestion" element={<OperatorGuard><PicklesIngestionPage /></OperatorGuard>} />
              <Route path="/hunt-alerts" element={<OperatorGuard><HuntAlertsPage /></OperatorGuard>} />

              {/* === OPERATOR-ONLY ROUTES (original) === */}
              <Route path="/josh" element={<OperatorGuard><JoshInboxPage /></OperatorGuard>} />
              <Route path="/josh-desk" element={<OperatorGuard><JoshDealDeskPage /></OperatorGuard>} />
              <Route path="/watchlist" element={<OperatorGuard><WatchlistPage /></OperatorGuard>} />
              <Route path="/dave" element={<OperatorGuard><DaveInboxPage /></OperatorGuard>} />
              <Route path="/dealer-urls" element={<OperatorGuard><DealerUrlBankPage /></OperatorGuard>} />
              <Route path="/grok-missions" element={<OperatorGuard><GrokMissionPage /></OperatorGuard>} />
              <Route path="/alerts" element={<OperatorGuard><UnifiedAlertsPage /></OperatorGuard>} />
              <Route path="/hunts" element={<OperatorGuard><HuntsPage /></OperatorGuard>} />
              <Route path="/hunts/:huntId" element={<OperatorGuard><HuntDetailPage /></OperatorGuard>} />
              <Route path="/upcoming-auctions" element={<OperatorGuard><UpcomingAuctionsPage /></OperatorGuard>} />
              <Route path="/search-lots" element={<OperatorGuard><SearchLotsPage /></OperatorGuard>} />
              <Route path="/trap-inventory" element={<OperatorGuard><TrapInventoryPage /></OperatorGuard>} />
              <Route path="/valuation" element={<OperatorGuard><ValuationPage /></OperatorGuard>} />

              {/* === OPERATOR ROUTES: Admin/Internal only === */}
              <Route path="/operator" element={<OperatorGuard><Navigate to="/operator/trading-desk" replace /></OperatorGuard>} />
              <Route path="/operator/dealer-activation" element={<OperatorGuard><DealerActivationPage /></OperatorGuard>} />
              <Route path="/operator/ingestion-health" element={<OperatorGuard><OperatorIngestionHealthPage /></OperatorGuard>} />

              <Route path="/operator/ingestion-audit" element={<OperatorGuard><IngestionAuditPage /></OperatorGuard>} />
              <Route path="/operator/cron-audit" element={<OperatorGuard><CronAuditPage /></OperatorGuard>} />
              <Route path="/operator/trap-health" element={<OperatorGuard><TrapHealthAlertsPage /></OperatorGuard>} />
              <Route path="/operator/job-queue" element={<OperatorGuard><JobQueuePage /></OperatorGuard>} />
              <Route path="/operator/agents" element={<OperatorGuard><AgentConduitPage /></OperatorGuard>} />
              <Route path="/operator/traps" element={<OperatorGuard><TrapsRegistryPage /></OperatorGuard>} />
              <Route path="/operator/preflight" element={<OperatorGuard><PreflightQueuePage /></OperatorGuard>} />
              <Route path="/operator/auctions/add" element={<OperatorGuard><AddAuctionSourcePage /></OperatorGuard>} />
              <Route path="/operator/franchise-feeds" element={<OperatorGuard><FranchisePortalFeedsPage /></OperatorGuard>} />
              <Route path="/operator/feeding-mode" element={<OperatorGuard><FeedingModeReportPage /></OperatorGuard>} />
              <Route path="/operator/auction-queue" element={<OperatorGuard><AuctionEnrichmentQueuePage /></OperatorGuard>} />
              <Route path="/operator/fingerprints" element={<RequireAdmin><FingerprintsExplorerPage /></RequireAdmin>} />
              <Route path="/operator/fingerprint-alerts" element={<OperatorGuard><FingerprintAlertTogglePage /></OperatorGuard>} />
              <Route path="/operator/benchmark-gaps" element={<RequireAdmin><BenchmarkGapPanel /></RequireAdmin>} />
              <Route path="/operator/benchmark-watchlist" element={<RequireAdmin><BenchmarkWatchlistPage /></RequireAdmin>} />
              <Route path="/operator/dealer-specs" element={<RequireAdmin><OperatorDealerSpecsPage /></RequireAdmin>} />
              <Route path="/operator/va-sales" element={<OperatorGuard><VASalesDataPage /></OperatorGuard>} />
              <Route path="/operator/trigger-qa" element={<OperatorGuard><TriggerQAPage /></OperatorGuard>} />
              <Route path="/operator/dealer-urls" element={<OperatorGuard><DealerUrlIntakePage /></OperatorGuard>} />
              <Route path="/operator/targets" element={<OperatorGuard><TargetsPoolPage /></OperatorGuard>} />
              <Route path="/operator/trading-desk" element={<OperatorGuard><OperatorTradingDeskPage /></OperatorGuard>} />
              <Route path="/operator/crosssafe" element={<OperatorGuard><CrossSafeMonitorPage /></OperatorGuard>} />
              <Route path="/operator/dealer-upload" element={<OperatorGuard><OperatorDealerUploadPage /></OperatorGuard>} />
              <Route path="/operator/deals" element={<OperatorGuard><DealsPage /></OperatorGuard>} />
              <Route path="/operator/deals/:dealId" element={<OperatorGuard><DealDetailPage /></OperatorGuard>} />
              <Route path="/trading-desk" element={<RequireAuth><TradingDeskPage /></RequireAuth>} />
              <Route path="/wholesale-queue" element={<RequireAuth><WholesaleQueuePage /></RequireAuth>} />
              <Route path="/operator/manual-intake" element={<OperatorGuard><ManualIntakePage /></OperatorGuard>} />
              <Route path="/operator/ooglebot" element={<OperatorGuard><OogleBotPage /></OperatorGuard>} />
              <Route path="/operator/dealer-buying" element={<OperatorGuard><DealerBuyingPage /></OperatorGuard>} />
              <Route path="/operator/alerts-matches" element={<OperatorGuard><AlertsMatchesPage /></OperatorGuard>} />
              <Route path="/operator/pipeline" element={<OperatorGuard><PipelineHealthPage /></OperatorGuard>} />
              <Route path="/operator/buy-intelligence" element={<OperatorGuard><BuyIntelligencePage /></OperatorGuard>} />
              <Route path="/operator/sources" element={<OperatorGuard><DataSourcesPage /></OperatorGuard>} />
              <Route path="/operator/auction-sources" element={<OperatorGuard><AuctionSourcesPage /></OperatorGuard>} />
              <Route path="/operator/morning-brief" element={<OperatorGuard><MorningBriefPage /></OperatorGuard>} />
              <Route path="/operator/ops" element={<OperatorGuard><OpsPage /></OperatorGuard>} />
              <Route path="/operator/easycars-posting" element={<OperatorGuard><EasyCarsPostingPage /></OperatorGuard>} />
              <Route path="/operator/fingerprint-performance" element={<OperatorGuard><FingerprintPerformancePage /></OperatorGuard>} />
              <Route path="/operator/demand-desk" element={<OperatorGuard><DealerDemandDeskPage /></OperatorGuard>} />
              <Route path="/operator/car-sales-watch" element={<OperatorGuard><CarSalesWatchPage /></OperatorGuard>} />
              <Route path="/operator/dealers" element={<OperatorGuard><DealerManagementPage /></OperatorGuard>} />
              <Route path="/operator/dealers/:dealerId/intelligence" element={<OperatorGuard><DealerIntelligencePage /></OperatorGuard>} />
              <Route path="/operator/dealers/:accountId/master-profile" element={<OperatorGuard><DealerMasterProfilePage /></OperatorGuard>} />
              <Route path="/operator/dealer-profiles" element={<OperatorGuard><DealerProfilesPage /></OperatorGuard>} />
              <Route path="/operator/unmapped-scrape-sources" element={<OperatorGuard><UnmappedScrapeSourcesPage /></OperatorGuard>} />
              <Route path="/operator/westside-mike" element={<OperatorGuard><WestsideMikePage /></OperatorGuard>} />

              {/* Dealer Reports & Feeds */}
              <Route path="/dealer/report/ajh" element={<RequireAuth><AJHReportPage /></RequireAuth>} />
              <Route path="/dealer/opportunities/ajh" element={<RequireAuth><DealerOpportunityFeedPage /></RequireAuth>} />
              <Route path="/dealer/:dealerId/radar" element={<RequireAuth><DealerRadarPage /></RequireAuth>} />

              {/* Fleet Enterprise */}
              <Route path="/fleet/buyer-terminal" element={<RequireAuth><BuyerTerminalPage /></RequireAuth>} />
              <Route path="/fleet/dashboard" element={<RequireAuth><FleetDashboardPage /></RequireAuth>} />

              {/* Admin Tools */}
              <Route path="/admin-tools" element={<RequireAdmin><NotFound /></RequireAdmin>} />
              <Route path="/admin-tools/va-intake" element={<RequireAdmin><VAIntakePage /></RequireAdmin>} />
              <Route path="/admin-tools/fingerprints" element={<RequireAdmin><FingerprintsExplorerPage /></RequireAdmin>} />

              {/* VA */}
              <Route path="/va/tasks" element={<RequireAuth><VATasksPage /></RequireAuth>} />

              {/* Mandate Feed */}
              <Route path="/mandate-feed" element={<RequireAuth><MandateFeedPage /></RequireAuth>} />

              {/* Catch-all */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </TooltipProvider>
          </BobContextProvider>
        </BobSiteContextProvider>
      </BrowserRouter>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
