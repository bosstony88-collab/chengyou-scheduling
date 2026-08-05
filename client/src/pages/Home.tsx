import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import { Calendar, ArrowRight, BookOpen, Users, Sparkles, BarChart3, Shield, Zap, FileText, Download, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { Redirect } from "wouter";

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 animate-pulse">載入中...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Redirect to="/branch-timetable" />;
  }

  const features = [
    { icon: BookOpen, label: "智慧排課", desc: "拖拽式互動排課", color: "from-blue-500 to-cyan-500", bg: "bg-blue-50", textColor: "text-blue-600" },
    { icon: Users, label: "師資管理", desc: "全方位人力追蹤", color: "from-emerald-500 to-teal-500", bg: "bg-emerald-50", textColor: "text-emerald-600" },
    { icon: Sparkles, label: "AI 衝突偵測", desc: "即時排課衝突預警", color: "from-violet-500 to-purple-500", bg: "bg-violet-50", textColor: "text-violet-600" },
    { icon: BarChart3, label: "數據儀表板", desc: "視覺化統計分析", color: "from-amber-500 to-orange-500", bg: "bg-amber-50", textColor: "text-amber-600" },
    { icon: Shield, label: "權限管控", desc: "多層級角色管理", color: "from-rose-500 to-pink-500", bg: "bg-rose-50", textColor: "text-rose-600" },
    { icon: Zap, label: "即時同步", desc: "多分校即時協作", color: "from-indigo-500 to-blue-500", bg: "bg-indigo-50", textColor: "text-indigo-600" },
  ];

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Premium gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/60" />
      
      {/* Decorative mesh */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] right-[-10%] w-[700px] h-[700px] rounded-full bg-gradient-to-br from-blue-100/60 to-indigo-100/40 blur-[80px]" />
        <div className="absolute bottom-[-15%] left-[-8%] w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-violet-100/50 to-purple-100/30 blur-[60px]" />
        <div className="absolute top-[30%] left-[50%] w-[300px] h-[300px] rounded-full bg-gradient-to-br from-emerald-100/30 to-teal-100/20 blur-[50px]" />
      </div>

      {/* Grid pattern overlay */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `radial-gradient(circle, #6366f1 1px, transparent 1px)`,
        backgroundSize: '40px 40px',
      }} />

      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-6">
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="text-center space-y-10 max-w-2xl w-full"
        >
          {/* Logo with glow */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
            className="relative mx-auto w-24 h-24"
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-indigo-500 to-blue-600 blur-xl opacity-30 animate-pulse" />
            <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-500 flex items-center justify-center shadow-2xl shadow-indigo-300/40">
              <Calendar className="w-12 h-12 text-white" />
            </div>
          </motion.div>

          {/* Title */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 22, delay: 0.2 }}
          >
            <h1 className="text-5xl font-extrabold bg-gradient-to-r from-slate-800 via-indigo-700 to-blue-700 bg-clip-text text-transparent">
              排課系統
            </h1>
            <p className="text-lg font-medium text-slate-500 mt-3 tracking-wide">程優文化教育科技</p>
            <p className="text-sm text-slate-400 mt-4 leading-relaxed max-w-md mx-auto">
              整合師資排課、AI 自動排課、人力評核、家長入口的全方位教育管理系統
            </p>
          </motion.div>

          {/* Feature cards grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 22, delay: 0.35 }}
            className="grid grid-cols-2 md:grid-cols-3 gap-3 max-w-lg mx-auto"
          >
            {features.map(({ icon: Icon, label, desc, bg, textColor }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 24, delay: 0.4 + i * 0.06 }}
                className={`${bg} rounded-xl p-3 border border-white/80 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 cursor-default`}
              >
                <Icon className={`w-5 h-5 ${textColor} mb-1.5`} />
                <p className={`text-xs font-semibold ${textColor}`}>{label}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{desc}</p>
              </motion.div>
            ))}
          </motion.div>

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 22, delay: 0.6 }}
          >
            <Button
              size="lg"
              className="gap-2.5 text-base px-10 py-6 bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-500 hover:from-indigo-600 hover:via-blue-600 hover:to-cyan-600 text-white shadow-xl shadow-indigo-300/30 transition-all duration-300 active:scale-[0.97] rounded-2xl font-semibold"
              onClick={() => { window.location.href = getLoginUrl(); }}
            >
              登入系統 <ArrowRight className="w-5 h-5" />
            </Button>
            <p className="text-xs text-slate-400 mt-4">使用 Manus 帳號安全登入</p>
          </motion.div>

          {/* User Manual Section */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.75 }}
            className="w-full max-w-md mx-auto"
          >
            <div className="relative rounded-2xl border border-indigo-100/80 bg-gradient-to-br from-white/90 via-indigo-50/40 to-blue-50/50 backdrop-blur-sm p-5 shadow-sm hover:shadow-md transition-shadow duration-300">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center shadow-sm">
                  <FileText className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="text-left">
                  <h3 className="text-sm font-bold text-slate-700">排課系統操作手冊</h3>
                  <p className="text-[11px] text-slate-400">完整功能說明與操作指南</p>
                </div>
              </div>
              <div className="flex gap-3">
                <a
                  href="/manus-storage/scheduling-system-manual_f371ac8f.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 text-white text-sm font-medium shadow-md shadow-indigo-200/50 hover:from-indigo-600 hover:to-blue-600 transition-all duration-200 active:scale-[0.97]"
                >
                  <ExternalLink className="w-4 h-4" />
                  線上觀看
                </a>
                <a
                  href="/manus-storage/scheduling-system-manual_f371ac8f.pdf"
                  download="排課系統操作手冊.pdf"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-indigo-200 bg-white text-indigo-600 text-sm font-medium hover:bg-indigo-50 hover:border-indigo-300 transition-all duration-200 active:scale-[0.97]"
                >
                  <Download className="w-4 h-4" />
                  下載儲存
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>

        {/* Bottom decorative line */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 text-xs text-slate-300">
          <div className="w-8 h-px bg-slate-200" />
          <span>Orion HR</span>
          <div className="w-8 h-px bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
