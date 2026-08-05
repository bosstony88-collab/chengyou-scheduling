/**
 * DrillCard — 泛用兩層下鑽卡片元件
 * L1: KPI 摘要卡片（點擊展開 L2）
 * L2: 明細表格（含嚴重度色標 + 動作按鈕）
 */
import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, TrendingUp, TrendingDown, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

interface KpiCard {
  id: string;
  title: string;
  value: number;
  unit: string;
  trend: number;
  severity: "green" | "yellow" | "red";
  drillable: boolean;
}

interface DrillRow {
  id: number;
  label: string;
  value: number;
  detail: string;
  severity: "green" | "yellow" | "red";
  actionHint?: string;
}

interface DrillCardProps {
  card: KpiCard;
  drillRows?: DrillRow[];
  drillTitle?: string;
  actionLabel?: string;
  isLoading?: boolean;
  onDrill?: (kpiId: string) => void;
  onAction?: (row: DrillRow) => void;
}

const severityColors = {
  green: { bg: "from-emerald-500/20 to-emerald-600/5", border: "border-emerald-500/30", text: "text-emerald-400", glow: "shadow-emerald-500/20" },
  yellow: { bg: "from-amber-500/20 to-amber-600/5", border: "border-amber-500/30", text: "text-amber-400", glow: "shadow-amber-500/20" },
  red: { bg: "from-rose-500/20 to-rose-600/5", border: "border-rose-500/30", text: "text-rose-400", glow: "shadow-rose-500/20" },
};

const severityIcons = {
  green: <CheckCircle className="w-4 h-4 text-emerald-400" />,
  yellow: <AlertTriangle className="w-4 h-4 text-amber-400" />,
  red: <XCircle className="w-4 h-4 text-rose-400" />,
};

export function DrillCard({ card, drillRows, drillTitle, actionLabel, isLoading, onDrill, onAction }: DrillCardProps) {
  const [expanded, setExpanded] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const colors = severityColors[card.severity];

  const handleClick = () => {
    if (!card.drillable) return;
    if (!expanded && onDrill) {
      onDrill(card.id);
    }
    setExpanded(!expanded);
  };

  return (
    <Card
      className={`
        relative overflow-hidden border ${colors.border}
        bg-gradient-to-br ${colors.bg} backdrop-blur-xl
        transition-all duration-300 ease-out
        ${card.drillable ? "cursor-pointer hover:scale-[1.02] hover:shadow-lg" : ""}
        ${expanded ? `shadow-xl ${colors.glow}` : ""}
      `}
      onClick={handleClick}
    >
      {/* Glow effect */}
      <div className={`absolute inset-0 opacity-10 bg-gradient-to-br ${colors.bg} blur-xl`} />

      {/* L1: KPI Summary */}
      <div className="relative p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {severityIcons[card.severity]}
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{card.title}</span>
          </div>
          {card.drillable && (
            <div className="transition-transform duration-200">
              {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-2">
          <span className={`text-3xl font-bold tracking-tight ${colors.text}`}>
            {card.value.toLocaleString()}
          </span>
          <span className="text-sm text-muted-foreground">{card.unit}</span>
        </div>

        {card.trend !== 0 && (
          <div className={`flex items-center gap-1 mt-1 text-xs ${card.trend > 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {card.trend > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            <span>{card.trend > 0 ? "+" : ""}{card.trend}%</span>
          </div>
        )}
      </div>

      {/* L2: Drill Detail */}
      <div
        ref={contentRef}
        className={`
          overflow-hidden transition-all duration-300 ease-out
          ${expanded ? "max-h-[400px] opacity-100" : "max-h-0 opacity-0"}
        `}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pb-4 border-t border-white/5">
          {drillTitle && (
            <div className="flex items-center justify-between py-2">
              <h4 className="text-sm font-semibold text-foreground">{drillTitle}</h4>
              {actionLabel && (
                <Badge variant="outline" className="text-xs">{actionLabel}</Badge>
              )}
            </div>
          )}

          {isLoading ? (
            <div className="space-y-2 py-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-8 bg-white/5 rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="max-h-[300px] overflow-y-auto space-y-1.5 py-1 scrollbar-thin">
              {drillRows?.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-3 p-2.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors group"
                >
                  {/* Severity dot */}
                  <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                    row.severity === "red" ? "bg-rose-500" :
                    row.severity === "yellow" ? "bg-amber-500" : "bg-emerald-500"
                  }`} />
                  {/* Label + detail */}
                  <div className="min-w-0 overflow-hidden">
                    <p className="text-sm font-medium truncate leading-tight">{row.label}</p>
                    <p className="text-xs text-muted-foreground truncate leading-tight mt-0.5">{row.detail}</p>
                  </div>
                  {/* Value + action */}
                  <div className="flex items-center gap-2 flex-shrink-0 pl-2 border-l border-white/10">
                    <span className={`text-sm font-bold whitespace-nowrap ${severityColors[row.severity].text}`}>
                      {row.value.toLocaleString()}
                    </span>
                    {row.actionHint && onAction && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap"
                        onClick={(e) => { e.stopPropagation(); onAction(row); }}
                      >
                        {row.actionHint}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {(!drillRows || drillRows.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-4">暫無資料</p>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
