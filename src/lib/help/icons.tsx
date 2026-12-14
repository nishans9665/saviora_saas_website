import React from "react";
import {
  Rocket,
  UserCircle,
  TrendingUp,
  Receipt,
  PieChart,
  Target,
  BarChart3,
  Repeat,
  Globe,
  CreditCard,
  ShieldCheck,
  Wrench,
  BookOpen,
  HelpCircle,
  Lightbulb,
  Wallet,
  Lock,
  Sparkles,
  FileText,
  Folder,
  type LucideIcon,
} from "lucide-react";

export const HELP_ICON_OPTIONS: Array<{
  key: string;
  label: string;
  icon: LucideIcon;
}> = [
  { key: "Rocket", label: "Getting Started", icon: Rocket },
  { key: "UserCircle", label: "Account & Profile", icon: UserCircle },
  { key: "TrendingUp", label: "Income", icon: TrendingUp },
  { key: "Receipt", label: "Expenses", icon: Receipt },
  { key: "PieChart", label: "Budget Planning", icon: PieChart },
  { key: "Target", label: "Savings Goals", icon: Target },
  { key: "BarChart3", label: "Analytics & Reports", icon: BarChart3 },
  { key: "Repeat", label: "Recurring", icon: Repeat },
  { key: "Globe", label: "Multi-Currency", icon: Globe },
  { key: "CreditCard", label: "Billing", icon: CreditCard },
  { key: "ShieldCheck", label: "Security & Privacy", icon: ShieldCheck },
  { key: "Wrench", label: "Troubleshooting", icon: Wrench },
  { key: "BookOpen", label: "Guide", icon: BookOpen },
  { key: "HelpCircle", label: "Help", icon: HelpCircle },
  { key: "Lightbulb", label: "Tips", icon: Lightbulb },
  { key: "Wallet", label: "Wallet", icon: Wallet },
  { key: "Lock", label: "Privacy", icon: Lock },
  { key: "Sparkles", label: "Highlights", icon: Sparkles },
  { key: "FileText", label: "Document", icon: FileText },
  { key: "Folder", label: "Folder", icon: Folder },
];

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  HELP_ICON_OPTIONS.map((item) => [item.key, item.icon])
);

export function isImageIconValue(icon?: string | null): boolean {
  if (!icon) return false;
  return (
    icon.startsWith("/") ||
    icon.startsWith("https://") ||
    icon.startsWith("http://")
  );
}

export function HelpCategoryIcon({
  icon,
  className = "w-5 h-5",
  alt = "",
}: {
  icon?: string | null;
  className?: string;
  alt?: string;
}) {
  if (isImageIconValue(icon)) {
    return (
      <img
        src={icon!}
        alt={alt}
        className={`${className} object-contain`}
        loading="lazy"
      />
    );
  }
  const IconComp = (icon && ICON_MAP[icon]) || BookOpen;
  return <IconComp className={className} aria-hidden="true" />;
}
