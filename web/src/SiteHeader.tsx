import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { BookOpen, CalendarDays, ChevronDown, Gem, Home, Menu, NotebookPen, Orbit, UserRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Brand from "./Brand";
import LanguageSelector from "./LanguageSelector";
import CartLink from "./CartLink";
import { t, useLanguage } from "./i18n";
import { followRoute, loginPath, useAppLocation } from "./routing";
import { siteLinkActive, siteNavGroups } from "./site-navigation";
import type { SiteNavLink } from "./site-navigation";
import ProfileMenu from "./ProfileMenu";
import { api } from "./api";
import type { Account } from "./types";
import { logoutCustomer } from "./customer-session";
import { navigate } from "./routing";

/** SiteHeader shares desktop dropdowns and an accessible mobile sidebar across public pages, preserving ordinary browser links. */
export default function SiteHeader({ accountControl, signedIn, accountHref, subtitle, activeAnchor = "", onNavigate, onLogout }: {
  accountControl?: ReactNode;
  signedIn?: boolean;
  accountHref?: string;
  subtitle?: string;
  activeAnchor?: string;
  onNavigate?: (href: string) => void;
  onLogout?: () => Promise<void>;
}) {
  useLanguage();
  const route = useAppLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 1180px)").matches);
  const [session, setSession] = useState<Account | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const hoverGroup = useRef<string | null>(null);
  const icons: Record<string, LucideIcon> = { kundli: NotebookPen, panchang: CalendarDays, planets: Orbit, bhakti: BookOpen, gemstones: Gem };
  const loggedIn = signedIn ?? !!session;
  const profileHref = accountHref || (loggedIn ? "/account" : loginPath(route.pathname));

  useEffect(() => {
    if (signedIn !== undefined) return;
    let active = true;
    void api<Account>("/me?summary=1").then(value => { if (active) setSession(value); }).catch(() => { if (active) setSession(null); });
    return () => { active = false; };
  }, [signedIn]);

  useEffect(() => { setMobileOpen(false); setOpenGroup(null); setAccountOpen(false); }, [route.pathname, route.search, route.hash]);
  useEffect(() => {
    if (!mobileOpen && !openGroup) return;
    /** dismiss closes navigation when the visitor interacts outside it without stealing focus. */
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) { setMobileOpen(false); setOpenGroup(null); }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [mobileOpen, openGroup]);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1180px)");
    /** resize resets disclosures when switching between desktop navigation and the mobile toggle. */
    function resize() {
      setMobile(media.matches); setMobileOpen(false); setOpenGroup(null); setAccountOpen(false);
      if (root.current?.contains(document.activeElement)) {
        if (media.matches) toggle.current?.focus();
        else root.current.querySelector<HTMLAnchorElement>("nav a")?.focus();
      }
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const overflow = document.body.style.overflow;
    const background = [...document.querySelectorAll<HTMLElement>("main, footer, .site-header-grouped .nav-wrap > .brand, .site-header-controls, .skip, .consent")].map(node => ({ node, inert: node.inert }));
    document.body.style.overflow = "hidden";
    for (const item of background) item.node.inert = true;
    drawerClose.current?.focus();
    /** recoverFocus keeps keyboard dismissal available if disabling a pending action temporarily blurs its button. */
    function recoverFocus(event: KeyboardEvent) {
      if (drawer.current?.contains(document.activeElement)) return;
      if (event.key === "Tab") { event.preventDefault(); drawerClose.current?.focus(); }
      else if (event.key === "Escape") { event.preventDefault(); closeDrawer(); }
    }
    document.addEventListener("keydown", recoverFocus);
    return () => {
      document.removeEventListener("keydown", recoverFocus);
      document.body.style.overflow = overflow;
      for (const item of background) item.node.inert = item.inert;
    };
  }, [mobileOpen]);

  /** closeDrawer restores the mobile trigger after an explicit dismissal and releases the modal surface. */
  function closeDrawer() {
    setMobileOpen(false); setOpenGroup(null); setAccountOpen(false); hoverGroup.current = null;
    toggle.current?.focus();
  }

  /** logout uses the owning page's revocation flow or the resolved public-page session, preserving failures for retry. */
  async function logout() {
    if (onLogout) await onLogout();
    else if (session) {
      await logoutCustomer(session.csrf);
      setSession(null);
      navigate("/", true);
    }
  }

  /** finishAccountNavigation dismisses account controls after following a destination or successful logout. */
  function finishAccountNavigation() {
    setMobileOpen(false); setAccountOpen(false); setOpenGroup(null);
  }

  /** select closes the current disclosure and follows only unmodified local-link clicks. */
  function select(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setMobileOpen(false); setOpenGroup(null); setAccountOpen(false); hoverGroup.current = null;
    if (onNavigate) { event.preventDefault(); onNavigate(href); }
    else followRoute(event, href);
  }

  /** link renders a real destination and identifies its current page or section for assistive technology. */
  function link(item: SiteNavLink, Icon?: LucideIcon) {
    return <a key={item.href} href={item.href} aria-current={siteLinkActive(item.href, route, activeAnchor) ? "location" : undefined} onClick={event => select(event, item.href)}>{Icon && <Icon className="site-nav-icon" size={21} aria-hidden="true"/>}<span>{t(item.label)}</span></a>;
  }

  return <header className="site-header site-header-grouped"><div className="nav-wrap">
    <a href="/" className="brand" onClick={event => select(event, "/")}><Brand subtitle={subtitle}/></a>
    <div className="site-navigation" ref={root} onBlur={event => {
      if (!mobileOpen && !event.currentTarget.contains(event.relatedTarget)) setOpenGroup(null);
    }} onKeyDown={event => {
      if (event.key !== "Escape") return;
      event.stopPropagation(); event.preventDefault();
      if (mobileOpen) closeDrawer();
      else if (openGroup) { triggers.current[openGroup]?.focus(); setOpenGroup(null); }
    }}>
      <div className="site-nav-backdrop" hidden={!mobileOpen} aria-hidden="true" onClick={closeDrawer}/>
      <div className={`site-nav-surface${mobileOpen ? " site-drawer-open" : ""}`} ref={drawer} role={mobileOpen ? "dialog" : undefined} aria-modal={mobileOpen || undefined} aria-labelledby={mobileOpen ? "site-mobile-menu-title" : undefined}
        onKeyDown={event => {
          if (!mobileOpen || event.key !== "Tab") return;
          const nodes = [...(drawer.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]') || [])].filter(node => node.getClientRects().length > 0);
          const first = nodes[0], last = nodes[nodes.length - 1];
          if (event.shiftKey && (document.activeElement === first || !drawer.current?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }}>
        <div className="site-drawer-heading">
          <h2 id="site-mobile-menu-title" className="sr-only">{t("मुख्य मेनू")}</h2>
          <div className="site-drawer-brand"><a className="brand" href="/" onClick={event => select(event, "/")}><Brand/></a><button ref={drawerClose} type="button" className="icon-button site-drawer-close" aria-label={t("नेविगेशन बंद करें")} onClick={closeDrawer}><X size={21} aria-hidden="true"/></button></div>
          {loggedIn ? <button type="button" className="site-drawer-account" aria-expanded={accountOpen} aria-controls="site-drawer-account-options" onClick={() => { setAccountOpen(!accountOpen); setOpenGroup(null); }}><UserRound size={18} aria-hidden="true"/><span>{t("My account")}</span><ChevronDown size={15} aria-hidden="true"/></button> : <a className="site-drawer-account" href={profileHref} onClick={event => select(event, profileHref)}><UserRound size={18} aria-hidden="true"/>{t("Log in")}</a>}
        </div>
      <nav id="primary-navigation" className={`site-main-nav${mobileOpen ? " site-nav-open" : ""}`} aria-label={t("मुख्य नेविगेशन")}>
        {loggedIn && <div id="site-drawer-account-options" className="site-drawer-account-options" hidden={!accountOpen}>{accountOpen && <ProfileMenu inline onLogout={logout} onNavigate={finishAccountNavigation}/>}</div>}
        <div className="site-nav-home">{link({ label: "होम", href: "/" }, Home)}</div>
        {siteNavGroups.map(group => { const Icon = icons[group.id]; return <div key={group.id} className="site-nav-group" data-nav-group={group.id} data-align={group.alignEnd ? "end" : undefined}
          onPointerEnter={event => {
            if (event.pointerType === "mouse" && window.matchMedia("(min-width: 1181px) and (hover: hover)").matches && openGroup !== group.id) { hoverGroup.current = group.id; setOpenGroup(group.id); }
          }} onPointerLeave={event => {
            if (event.pointerType === "mouse" && !event.currentTarget.contains(document.activeElement)) setOpenGroup(current => current === group.id ? null : current);
          }}>
          <button type="button" className="site-nav-trigger" ref={node => { triggers.current[group.id] = node; }} aria-expanded={openGroup === group.id} aria-controls={`site-nav-${group.id}`}
            data-active={group.columns.some(column => column.links.some(item => siteLinkActive(item.href, route, activeAnchor))) || undefined}
            onClick={() => {
              const hovered = hoverGroup.current === group.id; hoverGroup.current = null;
              setAccountOpen(false);
              setOpenGroup(current => current === group.id && !hovered ? null : group.id);
            }} onKeyDown={event => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              event.preventDefault(); hoverGroup.current = null; setOpenGroup(group.id);
              const last = event.key === "ArrowUp";
              requestAnimationFrame(() => { const links = document.querySelectorAll<HTMLAnchorElement>(`#site-nav-${group.id} a`); links[last ? links.length - 1 : 0]?.focus(); });
            }}>
            <span className="site-nav-label"><Icon className="site-nav-icon" size={21} aria-hidden="true"/><span>{t(group.label)}</span></span><ChevronDown size={13} aria-hidden="true"/>
          </button>
          <div id={`site-nav-${group.id}`} className={`site-nav-dropdown${group.columns.length > 1 ? " site-nav-wide" : ""}`} hidden={openGroup !== group.id}>
            {group.columns.map((column, index) => <div className="site-nav-column" key={index}>{column.label && <p className="site-nav-column-title">{t(column.label)}</p>}<ul>{column.links.map(item => <li key={item.href}>{link(item)}</li>)}</ul></div>)}
          </div>
        </div>; })}
      </nav>
      </div>
      <button type="button" ref={toggle} className="site-menu-toggle menu-toggle icon-button" aria-controls="primary-navigation" aria-expanded={mobileOpen} aria-label={t(mobileOpen ? "नेविगेशन बंद करें" : "नेविगेशन खोलें")}
        onClick={() => { setMobileOpen(!mobileOpen); setOpenGroup(null); setAccountOpen(false); }}>
        {mobileOpen ? <X size={22} aria-hidden="true"/> : <Menu size={22} aria-hidden="true"/>}
      </button>
    </div>
    <div className="site-header-controls"><LanguageSelector/><CartLink/>{loggedIn ? !mobile && <ProfileMenu onLogout={logout}/> : accountControl ?? <a className="account-button" href={profileHref} aria-label={t("Log in")} onClick={event => select(event, profileHref)}><UserRound size={18} aria-hidden="true"/><span>{t("Log in")}</span></a>}</div>
  </div></header>;
}
