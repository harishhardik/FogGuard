import { Link } from "@tanstack/react-router";
import { Menu, Moon, Play, Sun } from "lucide-react";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApiHealth } from "@/lib/useApiHealth";
import { useStartDemo } from "@/lib/useStartDemo";
import { useTheme } from "@/lib/useTheme";
import { cn } from "@/lib/utils";
import { API_BASE_URL } from "@/services/api";

const LINKS = [
  { to: "/", label: "Plan Journey" },
  { to: "/history", label: "Saved Trips" },
  { to: "/methodology", label: "How It Works" },
] as const;

function ApiStatus() {
  const { state, health, refetch } = useApiHealth();
  const label =
    state === "online" ? "API online" : state === "offline" ? "API offline" : "Checking API";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => void refetch()}
          aria-label={`${label}. Check again`}
          className="inline-flex h-9 items-center gap-2 rounded-full border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              state === "online" && "bg-risk-lower",
              state === "offline" && "bg-risk-severe",
              state === "checking" && "animate-pulse bg-risk-unknown",
            )}
          />
          <span className="hidden sm:inline">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-64">
        <p className="font-medium">{label}</p>
        <p className="mt-0.5 break-all opacity-80">{API_BASE_URL}</p>
        {health && (
          <p className="mt-0.5 opacity-80">
            {health.service} · v{health.version}
          </p>
        )}
        {state === "offline" && (
          <p className="mt-0.5 opacity-80">
            Live analysis needs the service. The demo still works.
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export function Navbar() {
  const { theme, toggle } = useTheme();
  const startDemo = useStartDemo();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1680px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="FogGuard home" className="shrink-0 rounded-md">
          <Logo />
        </Link>

        <nav aria-label="Main" className="mx-auto hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              activeOptions={{ exact: true }}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground" }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="rounded-full"
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
          <ApiStatus />
          <Button onClick={startDemo} size="sm" className="h-9 rounded-full px-4 text-sm">
            <Play className="hidden sm:block" />
            Try Demo
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full md:hidden"
                aria-label="Menu"
              >
                <Menu />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {LINKS.map((link) => (
                <DropdownMenuItem key={link.to} asChild>
                  <Link to={link.to}>{link.label}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
