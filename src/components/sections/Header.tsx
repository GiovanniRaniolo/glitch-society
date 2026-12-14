import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Mail, Menu, Send, Terminal, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { CtaLink } from "@/components/CtaLink";
import { headerContent } from "@/content/header";
import { openNerdMode } from "@/components/nerd/openNerdMode";

const isRouteActive = (pathname: string, itemPath: string) => {
  if (itemPath === "/") return pathname === "/";
  if (itemPath === "/manifesti") {
    return pathname === "/manifesti" || pathname.startsWith("/manifesto/");
  }
  if (itemPath === "/agenti") {
    return pathname === "/agenti" || pathname === "/sarah";
  }
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
};

export const Header = () => {
  const { menu, nav, contact, community } = headerContent;
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm py-4">
        <div className="container mx-auto px-4 flex items-center justify-between gap-3">
          <Link to="/" className="shrink-0">
            <Logo className="h-8 cursor-pointer hover:opacity-80 transition-opacity" />
          </Link>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="site-nav-drawer"
            aria-label={open ? menu.closeLabel : menu.openLabel}
            className="btn-hard inline-flex items-center gap-2.5 bg-black text-foreground border border-foreground hover:text-primary hover:border-primary px-3.5 py-2 font-mono text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            <span className="hidden sm:inline uppercase tracking-wider">{menu.buttonLabel}</span>
            {open ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {open && (
        <div
          id="site-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu di navigazione"
          className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeMenu();
          }}
        >
          <div className="relative w-full max-w-md h-full bg-black border-l border-primary/60 flex flex-col overflow-y-auto shadow-[-8px_0_40px_rgba(0,0,0,0.8)]">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border bg-card">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-primary/80 shrink-0" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400/80 shrink-0" />
                <span className="w-2.5 h-2.5 rounded-full bg-neon-green/80 shrink-0" />
                <span className="ml-2 font-mono text-xs text-muted-foreground truncate">
                  {menu.terminalTitle}
                </span>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeMenu}
                aria-label={menu.closeLabel}
                className="inline-flex items-center justify-center w-9 h-9 border border-border text-foreground hover:text-primary hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Navigazione principale" className="flex-1 p-5 sm:p-6 space-y-3">
              {nav.map((item) => {
                const active = isRouteActive(pathname, item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`group block border p-4 transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      active
                        ? "border-primary bg-primary/10 shadow-[4px_4px_0_0_hsl(var(--primary))]"
                        : "border-border bg-card/70 hover:border-primary hover:bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="font-mono text-xs text-primary">
                        {active ? "> " : "// "}
                        {item.path}
                      </span>
                      <ArrowRight
                        className={`w-4 h-4 transition-transform duration-150 ${
                          active
                            ? "text-primary"
                            : "text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5"
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="font-display text-xl text-foreground leading-tight mb-1">
                      {item.label}
                    </p>
                    <p className="text-sm text-muted-foreground leading-snug">
                      {item.description}
                    </p>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-dashed border-border p-5 sm:p-6 space-y-3 bg-card/50">
              <CtaLink
                href={community.url}
                icon={Send}
                variant="primary"
                size="sm"
                className="w-full py-3"
              >
                {community.label}
              </CtaLink>
              <CtaLink
                href={contact.url}
                icon={Mail}
                variant="secondary"
                size="sm"
                className="w-full py-3"
              >
                {contact.label}
              </CtaLink>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openNerdMode();
                }}
                className="w-full inline-flex items-center justify-center gap-2 border border-dashed border-neon-green/50 px-4 py-2.5 font-mono text-xs text-neon-green hover:bg-neon-green/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-green"
              >
                <Terminal className="w-4 h-4" aria-hidden="true" />
                <span>{menu.nerdLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
