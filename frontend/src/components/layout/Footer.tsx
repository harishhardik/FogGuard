import { Link } from "@tanstack/react-router";

import { LogoMark } from "@/components/Logo";

export function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-[1680px] flex-col gap-3 px-4 py-6 text-xs text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p className="flex items-center gap-2">
          <LogoMark mono className="size-4" />
          FogGuard · See beyond the fog.
        </p>
        <p className="max-w-3xl md:text-right">
          Forecast-based planning estimates. Always follow official weather advisories, road
          restrictions and actual driving conditions.{" "}
          <Link
            to="/methodology"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            How it works
          </Link>
        </p>
      </div>
    </footer>
  );
}
