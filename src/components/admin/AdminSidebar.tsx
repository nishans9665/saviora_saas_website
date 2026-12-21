"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Tags,
  Inbox,
  Users,
  Settings,
  Activity,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LifeBuoy,
  ExternalLink,
  Shield,
  Menu,
  X,
} from "lucide-react";
import logoSaviora from "@/assets/logo/logo-saviora-web-tag.svg";
import { CurrentAdmin } from "@/lib/auth/session";

interface AdminSidebarProps {
  currentAdmin: CurrentAdmin;
}

export function AdminSidebar({ currentAdmin }: AdminSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHelpRoute = pathname.startsWith("/admin/help");
  const [helpMenuOpen, setHelpMenuOpen] = useState(isHelpRoute);

  const isSettingsRoute = pathname.startsWith("/admin/settings");
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(isSettingsRoute);

  const isSuperAdmin = currentAdmin.role === "SUPER_ADMIN";
  const isAdminOrSuper =
    currentAdmin.role === "SUPER_ADMIN" || currentAdmin.role === "ADMIN";

  const navigationItems = [
    {
      name: "Dashboard",
      href: "/admin",
      icon: LayoutDashboard,
      exact: true,
      visible: true,
    },
    {
      name: "Blog Posts",
      href: "/admin/blog",
      icon: FileText,
      exact: false,
      visible: true,
    },
    {
      name: "Categories & Tags",
      href: "/admin/categories",
      icon: Tags,
      exact: false,
      visible: true,
    },
    {
      name: "Contact Leads",
      href: "/admin/leads",
      icon: Inbox,
      exact: false,
      visible: isAdminOrSuper,
    },
    {
      name: "Admin Users",
      href: "/admin/users",
      icon: Users,
      exact: false,
      visible: isSuperAdmin,
    },
    {
      name: "Activity Logs",
      href: "/admin/activity-logs",
      icon: Activity,
      exact: false,
      visible: isAdminOrSuper,
    },
  ].filter((item) => item.visible);

  const helpSubmenu = [
    { name: "Overview", href: "/admin/help", exact: true },
    { name: "All Articles", href: "/admin/help/articles", exact: false },
    { name: "Categories", href: "/admin/help/categories", exact: false },
    { name: "Tags", href: "/admin/help/tags", exact: false },
  ];

  const settingsSubmenu = [
    {
      name: "General Settings",
      href: "/admin/settings?tab=general",
      matchPath: "/admin/settings",
      tab: "general",
    },
    {
      name: "SEO Settings",
      href: "/admin/settings?tab=seo",
      matchPath: "/admin/settings",
      tab: "seo",
    },
    {
      name: "URL Redirects",
      href: "/admin/settings/redirects",
      matchPath: "/admin/settings/redirects",
      tab: null,
    },
  ];

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      window.location.href = "/login-admin";
    } catch (e) {
      console.error("Logout failed:", e);
    }
  };

  const isActive = (href: string, exact: boolean) => {
    if (exact) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile Hamburger Button */}
      <div className="lg:hidden fixed top-3 left-4 z-50">
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-slate-900 shadow-sm focus:outline-none cursor-pointer"
          aria-label="Toggle Navigation Drawer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 flex flex-col bg-white border-r border-slate-200 shadow-xs transition-all duration-200 select-none ${
          collapsed ? "w-20" : "w-64"
        } ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand & Collapse Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 bg-white">
          {!collapsed ? (
            <Link href="/admin" className="flex items-center gap-2 overflow-hidden">
              <Image
                src={logoSaviora}
                alt="Saviora"
                width={130}
                height={38}
                className="h-8 w-auto object-contain"
                priority
              />
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                CMS
              </span>
            </Link>
          ) : (
            <Link
              href="/admin"
              className="mx-auto text-emerald-600 font-extrabold text-xl"
            >
              S
            </Link>
          )}

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navigationItems.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                  active
                    ? "bg-emerald-600 text-white font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                } ${collapsed ? "justify-center" : ""}`}
                title={collapsed ? item.name : undefined}
              >
                <item.icon
                  className={`w-4 h-4 flex-shrink-0 ${
                    active
                      ? "text-white"
                      : "text-slate-400 group-hover:text-emerald-600"
                  }`}
                />
                {!collapsed && <span>{item.name}</span>}
              </Link>
            );
          })}

          {/* Help Center Collapsible Group */}
          <div className="pt-1">
            {collapsed ? (
              <Link
                href="/admin/help"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-center px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                  isHelpRoute
                    ? "bg-emerald-600 text-white font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
                title="Help Center"
              >
                <LifeBuoy
                  className={`w-4 h-4 flex-shrink-0 ${
                    isHelpRoute
                      ? "text-white"
                      : "text-slate-400 group-hover:text-emerald-600"
                  }`}
                />
              </Link>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setHelpMenuOpen((prev) => !prev)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer group ${
                    isHelpRoute
                      ? "bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200/70"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <LifeBuoy
                      className={`w-4 h-4 flex-shrink-0 ${
                        isHelpRoute
                          ? "text-emerald-600"
                          : "text-slate-400 group-hover:text-emerald-600"
                      }`}
                    />
                    <span>Help Center</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      helpMenuOpen || isHelpRoute ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {(helpMenuOpen || isHelpRoute) && (
                  <div className="mt-1 ml-4 pl-3 border-l border-slate-200 space-y-0.5">
                    {helpSubmenu.map((sub) => {
                      const subActive = isActive(sub.href, sub.exact);
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          onClick={() => setMobileOpen(false)}
                          className={`block px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                            subActive
                              ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                          }`}
                        >
                          {sub.name}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Website Settings Collapsible Group */}
          {isAdminOrSuper && (
            <div className="pt-1">
              {collapsed ? (
                <Link
                  href="/admin/settings"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-center px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                    isSettingsRoute
                      ? "bg-emerald-600 text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                  title="Website Settings"
                >
                  <Settings
                    className={`w-4 h-4 flex-shrink-0 ${
                      isSettingsRoute
                        ? "text-white"
                        : "text-slate-400 group-hover:text-emerald-600"
                    }`}
                  />
                </Link>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setSettingsMenuOpen((prev) => !prev)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer group ${
                      isSettingsRoute
                        ? "bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200/70"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Settings
                        className={`w-4 h-4 flex-shrink-0 ${
                          isSettingsRoute
                            ? "text-emerald-600"
                            : "text-slate-400 group-hover:text-emerald-600"
                        }`}
                      />
                      <span>Website Settings</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        settingsMenuOpen || isSettingsRoute ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {(settingsMenuOpen || isSettingsRoute) && (
                    <div className="mt-1 ml-4 pl-3 border-l border-slate-200 space-y-0.5">
                      {settingsSubmenu.map((sub) => {
                        const subActive =
                          sub.matchPath === "/admin/settings/redirects"
                            ? pathname.startsWith("/admin/settings/redirects")
                            : pathname === "/admin/settings" && sub.tab === "general";
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={() => setMobileOpen(false)}
                            className={`block px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                              subActive
                                ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            }`}
                          >
                            {sub.name}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* User Card & Logout Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2">
          {!collapsed ? (
            <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between">
              <div className="overflow-hidden">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {currentAdmin.name}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-medium">
                  <Shield className="w-3 h-3 text-emerald-600" />
                  <span>{currentAdmin.role.replace("_", " ")}</span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 pt-1">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1 hover:text-emerald-600 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              {!collapsed && <span>View Website</span>}
            </Link>
            {!collapsed && <span className="text-[10px] text-slate-400">v1.0</span>}
          </div>
        </div>
      </aside>
    </>
  );
}
