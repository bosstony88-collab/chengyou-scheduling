import { cn } from "@/lib/utils";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
  error: Error | null;
  retryCount: number;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, retryCount: 0 };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    // Browser translation plugins (Google Translate, etc.) modify DOM nodes
    // causing React's removeChild/insertBefore to fail.
    // Auto-retry once for these specific errors.
    const isTranslationError =
      error.name === "NotFoundError" &&
      (error.message.includes("removeChild") ||
        error.message.includes("insertBefore") ||
        error.message.includes("not a child"));

    if (isTranslationError && this.state.retryCount < 1) {
      this.setState((prev) => ({
        hasError: false,
        error: null,
        retryCount: prev.retryCount + 1,
      }));
      return;
    }
  }

  render() {
    if (this.state.hasError) {
      const isTranslationError =
        this.state.error?.name === "NotFoundError" &&
        (this.state.error?.message.includes("removeChild") ||
          this.state.error?.message.includes("insertBefore"));

      return (
        <div className="flex items-center justify-center min-h-screen p-8 bg-background">
          <div className="flex flex-col items-center w-full max-w-2xl p-8">
            <AlertTriangle
              size={48}
              className="text-destructive mb-6 flex-shrink-0"
            />
            <h2 className="text-xl mb-4 font-semibold">發生意外錯誤</h2>
            {isTranslationError && (
              <div className="p-3 w-full rounded-lg bg-amber-50 border border-amber-200 mb-4">
                <p className="text-sm text-amber-700">
                  此錯誤可能由瀏覽器翻譯插件引起。請關閉翻譯功能後重新載入頁面。
                </p>
              </div>
            )}
            <div className="p-4 w-full rounded-lg bg-muted overflow-auto mb-6 max-h-48">
              <pre className="text-xs text-muted-foreground whitespace-break-spaces">
                {this.state.error?.message}
              </pre>
            </div>
            <button
              onClick={() => window.location.reload()}
              className={cn(
                "flex items-center gap-2 px-5 py-2.5 rounded-lg",
                "bg-primary text-primary-foreground font-medium",
                "hover:opacity-90 cursor-pointer transition-opacity"
              )}
            >
              <RotateCcw size={16} />
              重新載入頁面
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
