import { useEffect, useState, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  useNavigate,
} from "react-router-dom";
import {
  Home,
  Plus,
  FileText,
  Pencil,
  Award,
  Map,
  LayoutDashboard,
  LogOut,
  Menu,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/core/services";
import { useAppStore } from "@/core/store";
import { GeocoderProvider } from "@/providers/GeocoderProvider";
import { moduleRegistry } from "./moduleRegistry";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import LoginPage from "./pages/LoginPage";

const ICON_MAP: Record<string, LucideIcon> = {
  Home,
  Plus,
  FileText,
  Pencil,
  Award,
  Map,
  LayoutDashboard,
};

function LoadingFallback() {
  return (
    <div className="flex-1 p-6 space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function AppLayout() {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser, sidebarOpen, setSidebarOpen } =
    useAppStore();

  async function handleSignOut() {
    await supabase.auth.signOut();
    setCurrentUser(null);
    navigate("/login");
  }

  const navItems = Object.entries(moduleRegistry).filter(
    ([, mod]) => !(mod as { hideFromNav?: boolean }).hideFromNav,
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <aside
        className={`flex flex-col border-r bg-sidebar text-sidebar-foreground transition-all duration-200 ${
          sidebarOpen ? "w-56" : "w-14"
        }`}
      >
        <div className="flex items-center gap-2 px-3 py-4 border-b">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="shrink-0"
          >
            <Menu className="h-4 w-4" />
          </Button>
          {sidebarOpen && (
            <span className="font-bold text-sm truncate">MIPA 2.0</span>
          )}
        </div>

        <nav className="flex-1 py-2 space-y-1 px-2 overflow-y-auto">
          {navItems.map(([key, mod]) => {
            const Icon = ICON_MAP[mod.icon] ?? Home;
            return (
              <NavLink
                key={key}
                to={mod.path.replace("/:id", "")}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-2 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {sidebarOpen && (
                  <span className="truncate">{mod.label}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="px-2 pb-3 border-t pt-2">
          {sidebarOpen && currentUser && (
            <p className="text-xs text-muted-foreground truncate px-2 mb-1">
              {currentUser.email}
            </p>
          )}
          <Button
            variant="ghost"
            size={sidebarOpen ? "sm" : "icon"}
            onClick={handleSignOut}
            className="w-full justify-start gap-2"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {sidebarOpen && "Sair"}
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/properties" replace />} />
            {Object.entries(moduleRegistry).map(([key, mod]) => (
              <Route
                key={key}
                path={mod.path}
                element={<mod.component />}
              />
            ))}
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { setCurrentUser } = useAppStore();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCurrentUser(data.session?.user ?? null);
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setCurrentUser(session?.user ?? null);
      },
    );
    return () => listener.subscription.unsubscribe();
  }, [setCurrentUser]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Skeleton className="h-8 w-32" />
      </div>
    );
  }

  return <>{children}</>;
}

function AppRoutes() {
  const currentUser = useAppStore((s) => s.currentUser);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/*"
        element={
          currentUser ? <AppLayout /> : <Navigate to="/login" replace />
        }
      />
    </Routes>
  );
}

export default function App() {
  const theme = useAppStore((s) => s.theme);

  return (
    <div className={theme}>
      <GeocoderProvider>
        <BrowserRouter>
          <AuthGuard>
            <AppRoutes />
          </AuthGuard>
        </BrowserRouter>
      </GeocoderProvider>
    </div>
  );
}
