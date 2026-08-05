import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { useLocation } from "wouter";
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  LayoutDashboard, Users, BookOpen, Building2, Calendar,
  UserPlus, ClipboardCheck, GraduationCap, Shield, LogOut,
  Menu, X, ChevronLeft, ChevronRight, Table2, Brain, Users2, Activity, Layers,
  Star, Search, HelpCircle, DatabaseZap, ArchiveRestore, Clock, FileText, Wallet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem
} from "@/components/ui/command";

interface NavItem {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  path: string;
  roles: string[];
  color?: string;
}

const NAV_ITEMS: NavItem[] = [
  { icon: Clock, label: "我的打卡", path: "/clock-in", roles: ["teacher"], color: "emerald" },
  { icon: FileText, label: "老師自助門戶", path: "/teacher-portal", roles: ["teacher"], color: "violet" },
  { icon: Layers, label: "課表管理", path: "/branch-timetable", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "indigo" },
  { icon: LayoutDashboard, label: "總覽儀表板", path: "/dashboard", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "blue" },
  { icon: Users, label: "師資管理", path: "/teachers", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "violet" },
  { icon: BookOpen, label: "課程管理", path: "/courses", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "cyan" },
  { icon: Building2, label: "教室管理", path: "/classrooms", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "emerald" },
  { icon: Calendar, label: "排課管理", path: "/schedules", roles: ["super_admin", "scheduler_admin", "teacher"], color: "amber" },
  { icon: Table2, label: "總課表", path: "/timetable", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "rose" },
  { icon: Brain, label: "AI 排課預檢", path: "/schedule-precheck", roles: ["super_admin", "scheduler_admin"], color: "purple" },
  { icon: Activity, label: "排課戰情室", path: "/warroom", roles: ["super_admin", "scheduler_admin", "hr_admin"], color: "orange" },
  { icon: DatabaseZap, label: "資料品質", path: "/data-quality", roles: ["super_admin", "scheduler_admin", "hr_admin"], color: "teal" },
  { icon: ArchiveRestore, label: "停用排課", path: "/cancelled-schedules", roles: ["super_admin", "scheduler_admin"], color: "slate" },
  { icon: Search, label: "快速查詢", path: "/quick-query", roles: ["super_admin", "scheduler_admin", "hr_admin", "teacher"], color: "sky" },
  // [ARCHIVED] 學生管理 — 功能暫停，程式碼保留
  // { icon: Users2, label: "學生管理", path: "/students", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "teal" },
  { icon: UserPlus, label: "招聘管理", path: "/recruitment", roles: ["super_admin", "hr_admin"], color: "pink" },
  { icon: Wallet, label: "鐘點費結算", path: "/payroll", roles: ["super_admin", "hr_admin", "scheduler_admin"], color: "amber" },
  // [ARCHIVED] 家長入口 — 功能暫停，程式碼保留
  // { icon: GraduationCap, label: "家長入口", path: "/parent", roles: ["parent"], color: "lime" },
  { icon: Shield, label: "稽核日誌", path: "/audit", roles: ["super_admin"], color: "slate" },
  { icon: HelpCircle, label: "操作手冊", path: "/help", roles: ["super_admin", "hr_admin", "scheduler_admin", "teacher", "parent"], color: "gray" },
];

const ACTIVE_COLORS: Record<string, { bg: string; text: string; icon: string; border: string }> = {
  indigo: { bg: "bg-indigo-50", text: "text-indigo-700", icon: "text-indigo-600", border: "border-indigo-100" },
  blue: { bg: "bg-blue-50", text: "text-blue-700", icon: "text-blue-600", border: "border-blue-100" },
  violet: { bg: "bg-violet-50", text: "text-violet-700", icon: "text-violet-600", border: "border-violet-100" },
  cyan: { bg: "bg-cyan-50", text: "text-cyan-700", icon: "text-cyan-600", border: "border-cyan-100" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-700", icon: "text-emerald-600", border: "border-emerald-100" },
  amber: { bg: "bg-amber-50", text: "text-amber-700", icon: "text-amber-600", border: "border-amber-100" },
  rose: { bg: "bg-rose-50", text: "text-rose-700", icon: "text-rose-600", border: "border-rose-100" },
  purple: { bg: "bg-purple-50", text: "text-purple-700", icon: "text-purple-600", border: "border-purple-100" },
  orange: { bg: "bg-orange-50", text: "text-orange-700", icon: "text-orange-600", border: "border-orange-100" },
  teal: { bg: "bg-teal-50", text: "text-teal-700", icon: "text-teal-600", border: "border-teal-100" },
  pink: { bg: "bg-pink-50", text: "text-pink-700", icon: "text-pink-600", border: "border-pink-100" },
  sky: { bg: "bg-sky-50", text: "text-sky-700", icon: "text-sky-600", border: "border-sky-100" },
  lime: { bg: "bg-lime-50", text: "text-lime-700", icon: "text-lime-600", border: "border-lime-100" },
  slate: { bg: "bg-slate-100", text: "text-slate-700", icon: "text-slate-600", border: "border-slate-200" },
  gray: { bg: "bg-gray-100", text: "text-gray-700", icon: "text-gray-600", border: "border-gray-200" },
};

const FAVORITES_KEY = "orion-hr-favorites";

function loadFavorites(): string[] {
  try {
    const stored = localStorage.getItem(FAVORITES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch { return []; }
}

function saveFavorites(favorites: string[]) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

export default function OrionLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);
  const [searchOpen, setSearchOpen] = useState(false);

  // If not authenticated, render children directly (Home page handles its own login redirect)
  // This allows the landing page to render without the sidebar layout
  const isPublicRoute = location === "/" || location.startsWith("/confirm/");

  // Global keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleFavorite = useCallback((path: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setFavorites(prev => {
      const next = prev.includes(path) ? prev.filter(p => p !== path) : [...prev, path];
      saveFavorites(next);
      return next;
    });
  }, []);

  const filteredNav = useMemo(() => {
    if (!user) return [];
    // 依角色過濾導覽選單，跟後端 adminProcedure 的角色檢查對齊——不再是
    // 「登入就顯示全部」，避免選單顯示了使用者實際上一按就會被後端擋下的功能。
    return NAV_ITEMS.filter(item => item.roles.includes(user.role));
  }, [user]);

  const favoriteItems = useMemo(() => {
    return filteredNav.filter(item => favorites.includes(item.path));
  }, [filteredNav, favorites]);

  const handleSearchSelect = useCallback((path: string) => {
    setSearchOpen(false);
    setLocation(path);
  }, [setLocation]);

  // P0-4 Fix: Only show loading on initial mount (no cached user yet).
  const hasCachedUser = Boolean(user) || Boolean(localStorage.getItem("manus-runtime-user-info") && localStorage.getItem("manus-runtime-user-info") !== "null");

  // Public routes render children directly without layout chrome
  if (isPublicRoute) {
    if (isAuthenticated) {
      // Authenticated users on public routes still get layout (Home will redirect)
    } else {
      return <>{children}</>;
    }
  }

  if (loading && !hasCachedUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 border-2 border-indigo-200 rounded-full" />
            <div className="absolute inset-0 w-12 h-12 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-sm text-slate-400 font-medium">載入中...</p>
        </div>
      </div>
    );
  }

  // Redirect unauthenticated users to login (except public routes handled above)
  if (!isAuthenticated && !hasCachedUser) {
    window.location.href = getLoginUrl();
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50/80 via-white to-blue-50/20">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex fixed inset-y-0 left-0 z-40 flex-col bg-white/95 backdrop-blur-xl border-r border-slate-100/80 shadow-[1px_0_8px_rgba(0,0,0,0.02)] ${sidebarOpen ? "w-60" : "w-[68px]"}`}
        style={{ transition: "width 0.3s cubic-bezier(0.23, 1, 0.32, 1)" }}
      >
        {/* Logo */}
        <div className="p-4 flex items-center gap-3 border-b border-slate-100/80 h-[60px]">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-indigo-200/40">
            <Layers className="w-4.5 h-4.5 text-white" />
          </div>
          {sidebarOpen && (
            <div className="overflow-hidden">
              <h1 className="text-sm font-bold text-slate-800 whitespace-nowrap tracking-tight">排課系統</h1>
              <p className="text-[10px] text-slate-400 whitespace-nowrap">程優文化教育科技</p>
            </div>
          )}
        </div>

        {/* Search Trigger */}
        {sidebarOpen && (
          <div className="px-3 pt-3">
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200/80 bg-slate-50/60 text-slate-400 text-xs hover:bg-slate-100/80 hover:border-slate-300 transition-all"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="flex-1 text-left">搜尋功能...</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium bg-white border border-slate-200 rounded text-slate-400">⌘K</kbd>
            </button>
          </div>
        )}
        {!sidebarOpen && (
          <div className="px-2 pt-3">
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full flex items-center justify-center p-2.5 rounded-lg hover:bg-slate-50 text-slate-400 transition-colors"
              title="搜尋功能 (⌘K)"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
          </div>
        )}

        {/* Favorites Section */}
        {favoriteItems.length > 0 && (
          <div className="px-2 pt-3">
            {sidebarOpen && (
              <div className="flex items-center gap-1.5 px-3 mb-1.5">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">常用功能</span>
              </div>
            )}
            <nav className="space-y-0.5">
              {favoriteItems.map(item => {
                const isActive = location === item.path;
                const colors = ACTIVE_COLORS[item.color || "indigo"];
                return (
                  <button
                    key={`fav-${item.path}`}
                    onClick={() => setLocation(item.path)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-200 btn-press ${
                      isActive
                        ? `${colors.bg} ${colors.text} font-semibold border ${colors.border} shadow-sm`
                        : "text-slate-600 hover:bg-slate-50/80 hover:text-slate-800"
                    }`}
                    title={!sidebarOpen ? item.label : undefined}
                  >
                    <item.icon className={`w-[18px] h-[18px] flex-shrink-0 transition-colors ${isActive ? colors.icon : "text-slate-400"}`} />
                    {sidebarOpen && <span className="whitespace-nowrap text-xs">{item.label}</span>}
                  </button>
                );
              })}
            </nav>
            <div className="mx-3 my-2 border-b border-slate-100/80" />
          </div>
        )}

        {/* Nav Items */}
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {sidebarOpen && favoriteItems.length > 0 && (
            <div className="flex items-center gap-1.5 px-3 mb-1.5">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">所有功能</span>
            </div>
          )}
          {filteredNav.map(item => {
            const isActive = location === item.path;
            const isFavorited = favorites.includes(item.path);
            const colors = ACTIVE_COLORS[item.color || "indigo"];
            return (
              <div key={item.path} className="group relative">
                <button
                  onClick={() => setLocation(item.path)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 btn-press ${
                    isActive
                      ? `${colors.bg} ${colors.text} font-semibold border ${colors.border} shadow-sm`
                      : "text-slate-600 hover:bg-slate-50/80 hover:text-slate-800"
                  }`}
                  title={!sidebarOpen ? item.label : undefined}
                >
                  <item.icon className={`w-[18px] h-[18px] flex-shrink-0 transition-colors ${isActive ? colors.icon : "text-slate-400"}`} />
                  {sidebarOpen && <span className="whitespace-nowrap">{item.label}</span>}
                </button>
                {/* Favorite star - visible on hover */}
                {sidebarOpen && (
                  <button
                    onClick={(e) => toggleFavorite(item.path, e)}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md transition-all ${
                      isFavorited
                        ? "opacity-100 text-amber-400 hover:text-amber-500"
                        : "opacity-0 group-hover:opacity-100 text-slate-300 hover:text-amber-400"
                    }`}
                    title={isFavorited ? "取消收藏" : "加入常用"}
                  >
                    <Star className={`w-3.5 h-3.5 ${isFavorited ? "fill-amber-400" : ""}`} />
                  </button>
                )}
              </div>
            );
          })}
        </nav>

        {/* Help - fixed at bottom for visibility */}
        <div className="px-3 pb-1">
          <button
            onClick={() => setLocation("/help")}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all btn-press ${
              location === "/help"
                ? "bg-slate-100 text-slate-700 font-semibold border border-slate-200"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            }`}
            title={!sidebarOpen ? "操作手冊" : undefined}
          >
            <HelpCircle className={`w-[18px] h-[18px] flex-shrink-0 ${location === "/help" ? "text-slate-600" : "text-slate-400"}`} />
            {sidebarOpen && <span className="whitespace-nowrap">操作手冊</span>}
          </button>
        </div>

        {/* User */}
        <div className="p-3 border-t border-slate-100/80">
          <div className={`flex items-center gap-2.5 ${sidebarOpen ? "px-2 py-2" : "justify-center py-2"}`}>
            <Avatar className="w-8 h-8 shadow-sm">
              <AvatarFallback className="bg-gradient-to-br from-indigo-100 to-purple-100 text-indigo-700 text-xs font-bold">
                {user?.name?.charAt(0) || "U"}
              </AvatarFallback>
            </Avatar>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate">{user?.name || "使用者"}</p>
                <p className="text-[10px] text-slate-400 truncate">{user?.role?.replace("_", " ")}</p>
              </div>
            )}
            {sidebarOpen && (
              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg" onClick={() => { logout(); }}>
                <LogOut className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Toggle */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="absolute -right-3 top-7 w-6 h-6 bg-white border border-slate-200 rounded-full flex items-center justify-center hover:bg-indigo-50 hover:border-indigo-200 transition-all shadow-sm hover:shadow"
        >
          {sidebarOpen ? <ChevronLeft className="w-3 h-3 text-slate-500" /> : <ChevronRight className="w-3 h-3 text-slate-500" />}
        </button>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 h-14 bg-white/95 backdrop-blur-xl border-b border-slate-100/80 flex items-center px-4 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 rounded-lg hover:bg-slate-50 transition-colors btn-press">
          {mobileMenuOpen ? <X className="w-5 h-5 text-slate-600" /> : <Menu className="w-5 h-5 text-slate-600" />}
        </button>
        <div className="flex items-center gap-2 ml-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-sm">
            <Layers className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-sm text-slate-800">排課系統</span>
        </div>
        <button onClick={() => setSearchOpen(true)} className="ml-auto p-2 rounded-lg hover:bg-slate-50 text-slate-400">
          <Search className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <>
          <div className="md:hidden fixed inset-0 z-40 bg-black/10 backdrop-blur-[2px]" onClick={() => setMobileMenuOpen(false)} />
          <div className="md:hidden fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-2xl shadow-slate-200/50 border-r border-slate-100 pt-14 overflow-y-auto">
            <nav className="p-3 space-y-0.5">
              {favoriteItems.length > 0 && (
                <>
                  <div className="flex items-center gap-1.5 px-3 py-2">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">常用功能</span>
                  </div>
                  {favoriteItems.map(item => {
                    const isActive = location === item.path;
                    const colors = ACTIVE_COLORS[item.color || "indigo"];
                    return (
                      <button
                        key={`mob-fav-${item.path}`}
                        onClick={() => { setLocation(item.path); setMobileMenuOpen(false); }}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all btn-press ${
                          isActive ? `${colors.bg} ${colors.text} font-semibold border ${colors.border}` : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <item.icon className={`w-5 h-5 ${isActive ? colors.icon : "text-slate-400"}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  <div className="mx-3 my-2 border-b border-slate-100" />
                </>
              )}
              {filteredNav.map(item => {
                const isActive = location === item.path;
                const isFavorited = favorites.includes(item.path);
                const colors = ACTIVE_COLORS[item.color || "indigo"];
                return (
                  <div key={item.path} className="flex items-center">
                    <button
                      onClick={() => { setLocation(item.path); setMobileMenuOpen(false); }}
                      className={`flex-1 flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all btn-press ${
                        isActive ? `${colors.bg} ${colors.text} font-semibold border ${colors.border}` : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <item.icon className={`w-5 h-5 ${isActive ? colors.icon : "text-slate-400"}`} />
                      <span>{item.label}</span>
                    </button>
                    <button
                      onClick={(e) => toggleFavorite(item.path, e)}
                      className={`p-2 rounded-lg transition-all ${isFavorited ? "text-amber-400" : "text-slate-300"}`}
                    >
                      <Star className={`w-4 h-4 ${isFavorited ? "fill-amber-400" : ""}`} />
                    </button>
                  </div>
                );
              })}
            </nav>
            {user && (
              <div className="absolute bottom-0 inset-x-0 px-4 py-4 border-t border-slate-100 bg-white">
                <div className="flex items-center gap-3">
                  <Avatar className="w-9 h-9">
                    <AvatarFallback className="bg-gradient-to-br from-indigo-100 to-purple-100 text-indigo-700 text-xs font-bold">
                      {user.name?.charAt(0) || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">{user.name}</p>
                    <p className="text-xs text-slate-400">{user.role?.replace("_", " ")}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg" onClick={() => { logout(); setMobileMenuOpen(false); }}>
                    <LogOut className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Main Content */}
      <main
        className={`relative z-10 min-h-screen pt-14 md:pt-0 pb-20 md:pb-0 ${sidebarOpen ? "md:ml-60" : "md:ml-[68px]"}`}
        style={{ transition: "margin-left 0.3s cubic-bezier(0.23, 1, 0.32, 1)" }}
      >
        <div className="p-4 md:p-6 max-w-[1400px]">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation - 4 items + More */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-t border-slate-100/80 shadow-[0_-1px_4px_rgba(0,0,0,0.03)] safe-area-pb">
        <div className="flex items-center justify-around h-16 px-1">
          {(favoriteItems.length >= 3 ? favoriteItems.slice(0, 4) : filteredNav.slice(0, 4)).map((item) => {
            const isActive = location === item.path;
            const colors = ACTIVE_COLORS[item.color || "indigo"];
            return (
              <button
                key={item.path}
                onClick={() => setLocation(item.path)}
                className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl transition-all btn-press ${
                  isActive ? colors.text : "text-slate-400"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? colors.icon : ""}`} />
                <span className="text-[10px] font-medium leading-tight">{item.label.length > 4 ? item.label.slice(0, 4) : item.label}</span>
                {isActive && <div className={`w-4 h-0.5 rounded-full mt-0.5 bg-current`} />}
              </button>
            );
          })}
          {/* More button to open full menu */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl transition-all btn-press text-slate-400"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium leading-tight">更多</span>
          </button>
        </div>
      </nav>

      {/* Global Search Command Palette */}
      <CommandDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        title="搜尋功能"
        description="快速搜尋並切換系統功能模組"
      >
        <CommandInput placeholder="搜尋功能模組..." />
        <CommandList>
          <CommandEmpty>找不到相關功能</CommandEmpty>
          {favoriteItems.length > 0 && (
            <CommandGroup heading="常用功能">
              {favoriteItems.map(item => (
                <CommandItem
                  key={`search-fav-${item.path}`}
                  onSelect={() => handleSearchSelect(item.path)}
                  className="gap-3 py-3 cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${ACTIVE_COLORS[item.color || "indigo"].bg}`}>
                    <item.icon className={`w-4 h-4 ${ACTIVE_COLORS[item.color || "indigo"].icon}`} />
                  </div>
                  <div className="flex-1">
                    <span className="font-medium">{item.label}</span>
                  </div>
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="所有功能">
            {filteredNav.map(item => (
              <CommandItem
                key={`search-${item.path}`}
                onSelect={() => handleSearchSelect(item.path)}
                className="gap-3 py-3 cursor-pointer"
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${ACTIVE_COLORS[item.color || "indigo"].bg}`}>
                  <item.icon className={`w-4 h-4 ${ACTIVE_COLORS[item.color || "indigo"].icon}`} />
                </div>
                <div className="flex-1">
                  <span className="font-medium">{item.label}</span>
                  <span className="text-xs text-muted-foreground ml-2">{item.path}</span>
                </div>
                {favorites.includes(item.path) && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}
