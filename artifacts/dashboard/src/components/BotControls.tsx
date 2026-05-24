import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Play, Pause, Square, Zap, Activity, Clock, RefreshCcw, WifiOff, Loader2,
} from "lucide-react";
import { format } from "date-fns";
import type { RuntimeData, ControlData, ControlResult } from "@/hooks/use-bot-data";

interface BotControlsProps {
  runtime:     RuntimeData | null;
  controlData: ControlData | null;
  isOffline:   boolean;
  onStart:         () => Promise<ControlResult>;
  onPause:         () => Promise<ControlResult>;
  onResume:        () => Promise<ControlResult>;
  onStop:          () => Promise<ControlResult>;
  onEmergencyStop: () => Promise<ControlResult>;
}

type ActionKey = "start" | "pause" | "resume" | "stop" | "estop" | null;

export default function BotControls({
  runtime,
  controlData,
  isOffline,
  onStart,
  onPause,
  onResume,
  onStop,
  onEmergencyStop,
}: BotControlsProps) {
  const [pending, setPending]         = useState<ActionKey>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [feedback, setFeedback]       = useState<{ text: string; ok: boolean } | null>(null);

  const status      = runtime?.status ?? "unknown";
  const health      = runtime?.health ?? "unknown";

  const isStarting  = status === "starting";
  const isRunning   = !isStarting && (
    status === "running"   || status === "recovering" ||
    health === "healthy"   || health === "recovering" ||
    health === "degraded"  || health === "critical"
  );
  const isPaused    = status === "paused" || health === "paused";
  const isStopped   = !runtime || health === "stopped" || status === "stopped" || status === "unknown" || isOffline;
  const isActive    = isRunning || isPaused || isStarting;
  const isZombie    = runtime?.loop_alive === false && isRunning;

  const statusConfig: Record<string, { label: string; color: string; dot: string }> = {
    starting:   { label: "Starting…",  color: "bg-amber-500/10  text-amber-400  border-amber-500/20",    dot: "bg-amber-400 animate-ping" },
    healthy:    { label: "Running",    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500 animate-pulse" },
    running:    { label: "Running",    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500 animate-pulse" },
    recovering: { label: "Recovering", color: "bg-blue-500/10   text-blue-400   border-blue-500/20",     dot: "bg-blue-400  animate-pulse" },
    degraded:   { label: "Degraded",   color: "bg-amber-500/10  text-amber-400  border-amber-500/20",    dot: "bg-amber-400 animate-pulse" },
    critical:   { label: "Critical",   color: "bg-red-500/10    text-red-400    border-red-500/20",      dot: "bg-red-500   animate-pulse" },
    paused:     { label: "Paused",     color: "bg-amber-500/10  text-amber-400  border-amber-500/20",    dot: "bg-amber-400" },
    stopped:    { label: "Stopped",    color: "bg-gray-500/10   text-gray-400   border-gray-500/20",     dot: "bg-gray-500" },
    unknown:    { label: "Offline",    color: "bg-gray-500/10   text-gray-400   border-gray-500/20",     dot: "bg-gray-600" },
  };

  const cfgKey = isStarting ? "starting" : health;
  const cfg    = statusConfig[cfgKey] ?? statusConfig.unknown;

  const run = async (key: ActionKey, action: () => Promise<ControlResult>) => {
    if (pending) return;
    setPending(key);
    setFeedback(null);
    try {
      const result = await action();
      if (!result.success) {
        setFeedback({ text: result.message ?? result.error ?? "Action failed", ok: false });
        setTimeout(() => setFeedback(null), 5000);
      } else {
        setFeedback({
          text: key === "start" ? "Bot starting — waiting for execution loop…" : "",
          ok: true,
        });
        setTimeout(() => setFeedback(null), 4000);
      }
    } finally {
      setPending(null);
    }
  };

  const handleEmergencyConfirm = async () => {
    setConfirmStop(false);
    await run("estop", onEmergencyStop);
  };

  const fmtTime = (ts: string | null | undefined) => {
    if (!ts) return "--";
    try { return format(new Date(ts), "HH:mm:ss"); } catch { return ts; }
  };

  // ── Computed message (single slot — avoids DOM structure changes) ───────────
  type MsgType = "success" | "warn" | "error" | "info";
  const computedMsg: { text: string; icon?: boolean; type: MsgType } | null = (() => {
    if (feedback?.text)            return { text: feedback.text, type: feedback.ok ? "success" : "warn" };
    if (isStarting)                return { text: "Bot process spawned — waiting for execution loop to initialize…", type: "warn", icon: true };
    if (isZombie)                  return { text: "Zombie process: runtime file shows running but no heartbeat in 3+ minutes. Click Stop, then Start to restart.", type: "error" };
    if (isPaused && runtime?.paused_at) return { text: `Bot paused since ${fmtTime(runtime.paused_at)} — trading cycles suspended. Click Resume to continue.`, type: "warn" };
    if (isStopped && !isPaused && runtime && !isZombie) return { text: "Bot stopped. Click Start Bot to begin a new monitoring session.", type: "info" };
    return null;
  })();

  const msgClasses: Record<MsgType, string> = {
    success: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    warn:    "text-amber-400  bg-amber-500/10  border-amber-500/20",
    error:   "text-red-400   bg-red-500/10   border-red-500/20",
    info:    "text-gray-500  bg-gray-500/5   border-gray-700/30",
  };

  // ── Button visibility flags (DOM always stable — visibility via hidden class) ─
  const showStart  = !isActive;
  const showPause  = isRunning && !isZombie && !isStarting;
  const showResume = isPaused;
  const showStop   = isActive || isZombie;
  const showEstop  = isActive;

  return (
    <>
      <Card className="border-border/50 bg-card/50 shadow-none">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-xs text-muted-foreground uppercase tracking-widest">
            Bot Controls
          </CardTitle>
          <div className="flex items-center gap-2">
            {runtime ? (
              <>
                <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                <Badge variant="outline" className={`rounded-sm text-[10px] uppercase px-1.5 py-0 ${cfg.color}`}>
                  {isZombie ? "Zombie" : cfg.label}
                </Badge>
              </>
            ) : (
              <Skeleton className="h-5 w-20" />
            )}
          </div>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 text-sm flex-1">
              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Activity className="w-3 h-3" /> Monitoring
                </div>
                {runtime ? (
                  <div className={`font-semibold text-xs flex items-center gap-1.5 ${
                    isZombie    ? "text-red-400"     :
                    isStarting  ? "text-amber-400"   :
                    isRunning   ? "text-emerald-400" :
                    isPaused    ? "text-amber-400"   : "text-gray-500"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      isZombie   ? "bg-red-500"          :
                      isStarting ? "bg-amber-400 animate-ping" :
                      isRunning  ? "bg-emerald-500 animate-pulse" :
                      isPaused   ? "bg-amber-400"         : "bg-gray-600"
                    }`} />
                    {isZombie ? "Zombie (stale)" : isStarting ? "Starting…" : isPaused ? "Paused" : isRunning ? "Active" : "Inactive"}
                  </div>
                ) : <Skeleton className="h-4 w-16" />}
              </div>

              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Uptime
                </div>
                {runtime ? (
                  <div className="font-semibold text-xs text-gray-300">
                    {(isStopped && !isPaused) || isStarting ? <span className="text-gray-500">—</span> : runtime.uptime}
                  </div>
                ) : <Skeleton className="h-4 w-14" />}
              </div>

              <div>
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <RefreshCcw className="w-3 h-3" /> Last Cycle
                </div>
                {runtime ? (
                  <div className="font-semibold text-xs text-gray-300">{fmtTime(runtime.last_cycle_at)}</div>
                ) : <Skeleton className="h-4 w-16" />}
              </div>

              <div>
                <div className="text-xs text-muted-foreground mb-1">Control</div>
                {controlData ? (
                  <div className="font-semibold text-xs text-gray-400 capitalize">
                    {controlData.command.replace(/_/g, " ")}
                    {controlData.source !== "auto" && (
                      <span className="text-muted-foreground ml-1 normal-case">({controlData.source})</span>
                    )}
                  </div>
                ) : <Skeleton className="h-4 w-16" />}
              </div>
            </div>

            {/*
              ── Button area ────────────────────────────────────────────────────
              ALL buttons are always rendered in DOM (stable structure).
              Visibility is controlled via `hidden` class to prevent
              React insertBefore reconciliation errors from sibling count changes.
            */}
            <div className="flex flex-row sm:flex-col gap-2 justify-end sm:justify-start sm:items-end">

              <Button
                size="sm"
                variant="outline"
                className={`gap-1.5 text-xs transition-colors ${
                  showStart
                    ? "text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/10 hover:border-emerald-500/60"
                    : "text-gray-600 border-gray-700/40 opacity-40 cursor-not-allowed hidden"
                }`}
                aria-hidden={!showStart}
                tabIndex={showStart ? 0 : -1}
                disabled={pending !== null || isActive}
                onClick={() => !isActive && run("start", onStart)}
              >
                <Play className="w-3.5 h-3.5" />
                {pending === "start" ? "Starting…" : "Start Bot"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                className={`gap-1.5 text-amber-400 border-amber-500/30 hover:bg-amber-500/10 hover:border-amber-500/50 text-xs ${showPause ? "" : "hidden"}`}
                aria-hidden={!showPause}
                tabIndex={showPause ? 0 : -1}
                disabled={pending !== null || !showPause}
                onClick={() => showPause && run("pause", onPause)}
              >
                <Pause className="w-3.5 h-3.5" />
                {pending === "pause" ? "Pausing…" : "Pause Bot"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                className={`gap-1.5 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 hover:border-emerald-500/50 text-xs ${showResume ? "" : "hidden"}`}
                aria-hidden={!showResume}
                tabIndex={showResume ? 0 : -1}
                disabled={pending !== null || !showResume}
                onClick={() => showResume && run("resume", onResume)}
              >
                <Play className="w-3.5 h-3.5" />
                {pending === "resume" ? "Resuming…" : "Resume Bot"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                className={`gap-1.5 text-gray-300 border-gray-500/30 hover:bg-gray-500/10 hover:border-gray-500/50 text-xs ${showStop ? "" : "hidden"}`}
                aria-hidden={!showStop}
                tabIndex={showStop ? 0 : -1}
                disabled={pending !== null || !showStop}
                onClick={() => showStop && run("stop", onStop)}
              >
                {isStarting && pending === null
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Square className="w-3.5 h-3.5" />}
                {pending === "stop" ? "Stopping…" : isStarting ? "Cancel Start" : "Stop Bot"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                className={`gap-1.5 text-xs ${
                  !showEstop
                    ? "text-gray-700 border-gray-800/30 opacity-30 cursor-not-allowed"
                    : "text-red-400 border-red-500/30 hover:bg-red-500/10 hover:border-red-500/50"
                }`}
                disabled={pending !== null || !showEstop}
                onClick={() => showEstop && setConfirmStop(true)}
              >
                <Zap className="w-3.5 h-3.5" />
                {pending === "estop" ? "Stopping…" : "Emergency Stop"}
              </Button>

            </div>
          </div>

          {/* ── Single message slot (stable DOM node — content changes, structure doesn't) */}
          {computedMsg && (
            <div className={`mt-3 text-xs rounded px-3 py-2 flex items-start gap-2 border ${msgClasses[computedMsg.type]}`}>
              {computedMsg.type === "error"   && <WifiOff className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
              {computedMsg.type === "warn" && computedMsg.icon && <Loader2 className="w-3.5 h-3.5 mt-0.5 shrink-0 animate-spin" />}
              {computedMsg.type === "info"    && <Square className="w-3 h-3 mt-0.5 shrink-0" />}
              {computedMsg.type === "warn" && !computedMsg.icon && <Pause className="w-3 h-3 mt-0.5 shrink-0" />}
              <span>{computedMsg.text}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={confirmStop} onOpenChange={setConfirmStop}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <Zap className="w-4 h-4" /> Emergency Stop
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground pt-1">
              This immediately sends SIGTERM to the bot process and clears all active state.
              Open trades are <strong>not</strong> closed — they stay in paper trade records.
              <br /><br />
              Click <strong>Start Bot</strong> to restart when ready.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmStop(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleEmergencyConfirm}
              className="gap-1.5"
            >
              <Zap className="w-3.5 h-3.5" />
              Confirm Emergency Stop
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
