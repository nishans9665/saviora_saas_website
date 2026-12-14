import { PrismaClient, AdminRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting Saviora database seed...");

  // 1. Initial Super Admin Bootstrap
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@saviora.app";
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD || "SavioraAdmin2026!#";

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const superAdmin = await prisma.adminUser.create({
      data: {
        name: "Saviora Super Admin",
        email: adminEmail,
        passwordHash,
        role: AdminRole.SUPER_ADMIN,
        isActive: true,
      },
    });
    console.log(`✅ Super Admin created: ${superAdmin.email}`);
  } else {
    console.log(`ℹ️ Super Admin already exists: ${existingAdmin.email}`);
  }

  // 2. Default Blog Categories
  const categories = [
    { name: "Personal Finance", slug: "personal-finance", description: "Mastering your personal money, cash flow, and financial freedom." },
    { name: "Budgeting & Saving", slug: "budgeting-saving", description: "Smart budgeting methods, spending limits, and emergency fund growth." },
    { name: "Expense Tracking", slug: "expense-tracking", description: "Techniques and habits to record and analyze daily spending." },
    { name: "Financial Analytics", slug: "financial-analytics", description: "Understanding financial charts, reports, and projections." },
    { name: "Product Updates", slug: "product-updates", description: "Latest features, fixes, and announcements from the Saviora team." },
  ];

  for (const cat of categories) {
    await prisma.blogCategory.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }
  console.log(`✅ Seeded ${categories.length} blog categories.`);

  // 3. Default Blog Tags
  const tags = [
    { name: "Budgeting", slug: "budgeting" },
    { name: "Savings Goals", slug: "savings-goals" },
    { name: "Expense Tracker", slug: "expense-tracker" },
    { name: "Cash Flow", slug: "cash-flow" },
    { name: "Personal Wealth", slug: "personal-wealth" },
    { name: "Multi Currency", slug: "multi-currency" },
  ];

  for (const tag of tags) {
    await prisma.blogTag.upsert({
      where: { slug: tag.slug },
      update: {},
      create: tag,
    });
  }
  console.log(`✅ Seeded ${tags.length} blog tags.`);

  // 4. Default Website Settings
  const defaultSettings = [
    { key: "site_name", value: JSON.stringify("Saviora"), group: "general" },
    { key: "site_tagline", value: JSON.stringify("Personal Finance & Budget Tracker"), group: "general" },
    { key: "contact_email", value: JSON.stringify("info@saviora.app"), group: "contact" },
    { key: "support_email", value: JSON.stringify("support@saviora.com"), group: "contact" },
    { key: "posts_per_page", value: JSON.stringify(9), group: "blog" },
    { key: "default_seo_title", value: JSON.stringify("Saviora – Personal Finance & Budget Tracker"), group: "seo" },
    { key: "default_seo_description", value: JSON.stringify("Manage your money with Saviora. Track income and expenses, plan monthly budgets, monitor savings goals, and understand your finances in one place."), group: "seo" },
  ];

  for (const setting of defaultSettings) {
    await prisma.websiteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }
  console.log(`✅ Seeded default website settings.`);


  // 5. Default Help Center Categories (Phase 9)
  const helpCategories = [
    {
      name: "Getting Started",
      slug: "getting-started",
      description: "Learn the basics of Saviora, account setup, and navigating your financial workspace.",
      icon: "Rocket",
      displayOrder: 1,
      isActive: true,
    },
    {
      name: "Account & Profile",
      slug: "account-and-profile",
      description: "Manage your personal profile, preferences, login settings, and account options.",
      icon: "UserCircle",
      displayOrder: 2,
      isActive: true,
    },
    {
      name: "Income Tracking",
      slug: "income-tracking",
      description: "Record salary, freelance earnings, and multiple income streams accurately.",
      icon: "TrendingUp",
      displayOrder: 3,
      isActive: true,
    },
    {
      name: "Expense Tracking",
      slug: "expense-tracking",
      description: "Log daily spending, organize expense categories, and review payment methods.",
      icon: "Receipt",
      displayOrder: 4,
      isActive: true,
    },
    {
      name: "Budget Planning",
      slug: "budget-planning",
      description: "Create monthly budgets, set category limits, and monitor remaining balances.",
      icon: "PieChart",
      displayOrder: 5,
      isActive: true,
    },
    {
      name: "Savings Goals",
      slug: "savings-goals",
      description: "Set target amounts, track contributions, and monitor progress toward your milestones.",
      icon: "Target",
      displayOrder: 6,
      isActive: true,
    },
    {
      name: "Financial Analytics & Reports",
      slug: "financial-analytics-and-reports",
      description: "Understand charts, financial health insights, and PDF or CSV report exports.",
      icon: "BarChart3",
      displayOrder: 7,
      isActive: true,
    },
    {
      name: "Recurring Transactions",
      slug: "recurring-transactions",
      description: "Automate repeating bills, subscriptions, rent, and regular income schedules.",
      icon: "Repeat",
      displayOrder: 8,
      isActive: true,
    },
    {
      name: "Multi-Currency Management",
      slug: "multi-currency-management",
      description: "Configure your preferred currency and manage multi-currency personal finances.",
      icon: "Globe",
      displayOrder: 9,
      isActive: true,
    },
    {
      name: "Subscription & Billing",
      slug: "subscription-and-billing",
      description: "Details about the 90-day Pro trial, Saviora Pro plans, upgrades, and cancellations.",
      icon: "CreditCard",
      displayOrder: 10,
      isActive: true,
    },
    {
      name: "Security & Privacy",
      slug: "security-and-privacy",
      description: "Learn how Saviora protects your data, passwords, and personal financial privacy.",
      icon: "ShieldCheck",
      displayOrder: 11,
      isActive: true,
    },
    {
      name: "Troubleshooting",
      slug: "troubleshooting",
      description: "Resolve common sign-in, sync, mobile app, and display issues quickly.",
      icon: "Wrench",
      displayOrder: 12,
      isActive: true,
    },
  ];

  for (const cat of helpCategories) {
    await prisma.helpCategory.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }
  console.log(`✅ Seeded ${helpCategories.length} Help Center categories.`);

  // 6. Default Help Center Tags
  const helpTags = [
    { name: "Getting Started", slug: "getting-started" },
    { name: "Monthly Budget", slug: "monthly-budget" },
    { name: "Expenses", slug: "expenses" },
    { name: "Income", slug: "income" },
    { name: "Savings", slug: "savings" },
    { name: "Reports & Export", slug: "reports-export" },
    { name: "Recurring Bills", slug: "recurring-bills" },
    { name: "Multi-Currency", slug: "multi-currency" },
    { name: "Saviora Pro", slug: "saviora-pro" },
    { name: "Android App", slug: "android-app" },
    { name: "Security", slug: "security" },
  ];

  for (const tag of helpTags) {
    await prisma.helpTag.upsert({
      where: { slug: tag.slug },
      update: {},
      create: tag,
    });
  }
  console.log(`✅ Seeded ${helpTags.length} Help Center tags.`);

  console.log("🎉 Database seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
