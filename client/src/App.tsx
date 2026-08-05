import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { lazy, Suspense } from "react";
import OrionLayout from "./components/OrionLayout";
import PWAInstallPrompt from "./components/PWAInstallPrompt";
import Home from "./pages/Home";

// Lazy-loaded page components for better initial load performance
const Dashboard = lazy(() => import("./pages/Dashboard"));
const TeachersPage = lazy(() => import("./pages/Teachers"));
const CoursesPage = lazy(() => import("./pages/Courses"));
const ClassroomsPage = lazy(() => import("./pages/Classrooms"));
const SchedulesPage = lazy(() => import("./pages/Schedules"));
const TimetablePage = lazy(() => import("./pages/Timetable"));
const RecruitmentPage = lazy(() => import("./pages/Recruitment"));
const AuditLogsPage = lazy(() => import("./pages/AuditLogs"));
const SchedulePreCheckPage = lazy(() => import("./pages/SchedulePreCheck"));
const ScheduleWarRoom = lazy(() => import("./pages/ScheduleWarRoom"));
const BranchSchedule3D = lazy(() => import("./pages/BranchSchedule3D"));
const QuickQuery = lazy(() => import("./pages/QuickQuery"));
const ConfirmSchedule = lazy(() => import("./pages/ConfirmSchedule"));
const HelpGuide = lazy(() => import("./pages/HelpGuide"));
const DataQuality = lazy(() => import("./pages/DataQuality"));
const CancelledSchedules = lazy(() => import("./pages/CancelledSchedules"));
const ClockIn = lazy(() => import("./pages/ClockIn"));
const TeacherPortal = lazy(() => import("./pages/TeacherPortal"));
const Payroll = lazy(() => import("./pages/Payroll"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 border-2 border-indigo-200 rounded-full" />
          <div className="absolute inset-0 w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
        <p className="text-xs text-slate-400">載入頁面...</p>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/teachers" component={TeachersPage} />
        <Route path="/courses" component={CoursesPage} />
        <Route path="/classrooms" component={ClassroomsPage} />
        <Route path="/schedules" component={SchedulesPage} />
        <Route path="/timetable" component={TimetablePage} />
        <Route path="/recruitment" component={RecruitmentPage} />
        <Route path="/schedule-precheck" component={SchedulePreCheckPage} />
        <Route path="/warroom" component={ScheduleWarRoom} />
        <Route path="/branch-timetable" component={BranchSchedule3D} />
        <Route path="/quick-query" component={QuickQuery} />
        <Route path="/audit" component={AuditLogsPage} />
        <Route path="/confirm/:token" component={ConfirmSchedule} />
        <Route path="/help" component={HelpGuide} />
        <Route path="/data-quality" component={DataQuality} />
        <Route path="/cancelled-schedules" component={CancelledSchedules} />
        <Route path="/clock-in" component={ClockIn} />
        <Route path="/teacher-portal" component={TeacherPortal} />
        <Route path="/payroll" component={Payroll} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <OrionLayout>
            <Router />
          </OrionLayout>
          <PWAInstallPrompt />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
