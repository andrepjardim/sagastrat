import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { AppSession } from "@/core/services/sessionService";

interface SessionBannerProps {
  session: AppSession;
  onResume: () => void;
  onDismiss: () => void;
}

export function SessionBanner({
  session,
  onResume,
  onDismiss,
}: SessionBannerProps) {
  const date = new Date(session.created_at).toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-blue-50 border-b border-blue-200 text-sm">
      <span className="text-blue-800 flex-1">
        Sessão anterior encontrada:{" "}
        <span className="font-medium">{session.name}</span>
        <span className="text-blue-500 ml-2 text-xs">{date}</span>
      </span>
      <Button
        size="sm"
        variant="default"
        className="h-7 text-xs"
        onClick={onResume}
      >
        Retomar
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs"
        onClick={onDismiss}
      >
        Nova sessão
      </Button>
      <button
        onClick={onDismiss}
        className="text-blue-400 hover:text-blue-600 ml-1"
        aria-label="Fechar"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
