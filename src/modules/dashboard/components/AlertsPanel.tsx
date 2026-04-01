import { AlertTriangle, Clock, MapPin, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AlertsData, AlertCert } from "@/core/services/dashboardService";

interface Props {
  data: AlertsData | null;
  loading: boolean;
  onGeocode?: () => void;
}

function daysDiff(dateStr: string | null): number {
  if (!dateStr) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function CertRow({ cert, expired }: { cert: AlertCert; expired: boolean }) {
  const navigate = useNavigate();
  const diff = daysDiff(cert.validity_date);

  return (
    <div className="flex items-start gap-2 py-2 border-b last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">
          {cert.address ?? cert.certificate_number}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          {cert.parish_name && (
            <span className="text-xs text-muted-foreground">{cert.parish_name}</span>
          )}
          {cert.energy_class && (
            <Badge variant="outline" className="text-xs px-1 py-0">
              {cert.energy_class}
            </Badge>
          )}
          <span className={`text-xs font-medium ${expired ? "text-destructive" : "text-amber-600"}`}>
            {expired
              ? `Expirado há ${Math.abs(diff)} dia${Math.abs(diff) !== 1 ? "s" : ""}`
              : `Expira em ${diff} dia${diff !== 1 ? "s" : ""}`}
          </span>
        </div>
      </div>
      {cert.property_id && (
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={() => navigate(`/properties/${cert.property_id}`)}
          title="Ver imóvel"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

export function AlertsPanel({ data, loading, onGeocode }: Props) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const hasAlerts =
    data.expired.length > 0 ||
    data.expiring_soon.length > 0 ||
    data.no_geocode_count > 0;

  if (!hasAlerts) {
    return (
      <p className="text-sm text-muted-foreground text-center py-6">
        Sem alertas activos
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {/* No geocode */}
      {data.no_geocode_count > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <MapPin className="h-4 w-4 text-amber-500" />
              {data.no_geocode_count.toLocaleString()} imóveis sem geolocalização
            </div>
            {onGeocode && (
              <Button size="sm" variant="outline" onClick={onGeocode} className="h-7 text-xs gap-1">
                <MapPin className="h-3 w-3" />
                Geocodificar
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Expired */}
      {data.expired.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <span className="text-sm font-medium text-destructive">
              Certificados expirados ({data.expired.length}
              {data.expired.length === 50 ? "+" : ""})
            </span>
          </div>
          <div className="rounded-md border px-3 max-h-48 overflow-y-auto">
            {data.expired.map((c) => (
              <CertRow key={c.id} cert={c} expired />
            ))}
          </div>
        </div>
      )}

      {/* Expiring soon */}
      {data.expiring_soon.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Clock className="h-4 w-4 text-amber-500" />
            <span className="text-sm font-medium text-amber-600">
              A expirar em 30 dias ({data.expiring_soon.length}
              {data.expiring_soon.length === 50 ? "+" : ""})
            </span>
          </div>
          <div className="rounded-md border px-3 max-h-48 overflow-y-auto">
            {data.expiring_soon.map((c) => (
              <CertRow key={c.id} cert={c} expired={false} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
