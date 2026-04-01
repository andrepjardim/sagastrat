import { useState, useEffect } from "react";
import { Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  getSessions,
  deleteSession,
} from "@/core/services/sessionService";
import type { AppSession, SessionState } from "@/core/services/sessionService";

interface SaveSessionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentState: SessionState;
  onSave: (name: string) => Promise<void>;
  onLoad: (session: AppSession) => void;
}

export function SaveSessionSheet({
  open,
  onOpenChange,
  currentState: _currentState,
  onSave,
  onLoad,
}: SaveSessionSheetProps) {
  const [sessions, setSessions] = useState<AppSession[]>([]);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingList, setLoadingList] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoadingList(true);
    getSessions()
      .then(setSessions)
      .catch(console.error)
      .finally(() => setLoadingList(false));
  }, [open]);

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await onSave(trimmed);
      setName("");
      const updated = await getSessions();
      setSessions(updated);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (e) {
      console.error(e);
    }
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-80 sm:max-w-80 flex flex-col gap-0 p-0">
        <SheetHeader className="p-4 pb-2">
          <SheetTitle>Sessões guardadas</SheetTitle>
          <SheetDescription>
            Guarda o estado atual (filtros, mapa, camada) para retomar mais
            tarde.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-4">
          <Label htmlFor="session-name" className="text-xs mb-1 block">
            Nome da sessão
          </Label>
          <div className="flex gap-2">
            <Input
              id="session-name"
              placeholder="Ex: Funchal apartamentos"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              className="h-8 text-sm"
            />
            <Button
              size="sm"
              className="h-8 shrink-0"
              onClick={handleSave}
              disabled={saving || !name.trim()}
            >
              {saving ? "A guardar…" : "Guardar"}
            </Button>
          </div>
        </div>

        <Separator />

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loadingList ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              A carregar…
            </p>
          ) : sessions.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              Nenhuma sessão guardada.
            </p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="flex items-start gap-2 p-2 rounded-md border hover:bg-accent/30 group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(s.created_at)}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs px-2"
                      onClick={() => {
                        onLoad(s);
                        onOpenChange(false);
                      }}
                    >
                      Retomar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-destructive opacity-0 group-hover:opacity-100"
                      onClick={() => handleDelete(s.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
