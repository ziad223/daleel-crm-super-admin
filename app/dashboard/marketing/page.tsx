"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Globe,
  Sparkles,
  Layers,
  Tag,
  HelpCircle,
  Phone,
  Search,
  Save,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Megaphone,
  Inbox,
  BadgeCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { providerGet, providerSend, type ApiError } from "@/lib/provider-api";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";

type BrandIdentity = {
  brand_name_ar: string;
  brand_name_en: string;
  brand_tagline_ar: string;
  brand_tagline_en: string;
};

type AnnouncementBar = {
  enabled: boolean;
  text_ar: string;
  text_en: string;
  cta_label_ar: string;
  cta_label_en: string;
  cta_href: string;
};

type HeroSection = {
  badge_ar: string;
  badge_en: string;
  title_ar: string;
  title_en: string;
  subtitle_ar: string;
  subtitle_en: string;
  primary_cta_ar: string;
  primary_cta_en: string;
  primary_cta_href: string;
  secondary_cta_ar: string;
  secondary_cta_en: string;
  secondary_cta_href: string;
};

type FeatureItem = {
  id: string;
  icon: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
};

type FaqItem = {
  id: string;
  question_ar: string;
  question_en: string;
  answer_ar: string;
  answer_en: string;
};

type ContactInfo = {
  email: string;
  phone: string;
  whatsapp: string;
  address_ar: string;
  address_en: string;
  working_hours_ar: string;
  working_hours_en: string;
};

type SocialLinks = {
  twitter: string;
  linkedin: string;
  instagram: string;
  youtube: string;
  whatsapp_url: string;
};

type SeoSettings = {
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
};

type CtaSection = {
  title_ar: string;
  title_en: string;
  subtitle_ar: string;
  subtitle_en: string;
  primary_cta_ar: string;
  primary_cta_en: string;
  primary_cta_href: string;
  secondary_cta_ar: string;
  secondary_cta_en: string;
  secondary_cta_href: string;
  footnote_ar: string;
  footnote_en: string;
};

type CmsPayload = {
  brand: BrandIdentity;
  announcement_bar: AnnouncementBar;
  hero: HeroSection;
  features: FeatureItem[];
  faq: FaqItem[];
  contact_info: ContactInfo;
  social_links: SocialLinks;
  seo: SeoSettings;
  cta: CtaSection;
};

type CmsResponse = {
  data: {
    cms: CmsPayload;
    show_live_plans: boolean;
    updated_at: string | null;
  };
};

type TabKey = "brand" | "hero" | "features" | "pricing" | "faq" | "contact" | "seo";

const DEFAULT_BRAND: BrandIdentity = {
  brand_name_ar: "نضيد CRM",
  brand_name_en: "Nadheed CRM",
  brand_tagline_ar: "نظام إدارة علاقات العملاء",
  brand_tagline_en: "Enterprise CRM Platform",
};

const ICON_OPTIONS = [
  "TrendingUp",
  "MessageCircle",
  "FileSpreadsheet",
  "Sliders",
  "BarChart3",
  "ShieldCheck",
  "Sparkles",
  "Zap",
  "Layers",
  "Users",
  "Globe",
  "Lock",
];

const EMPTY_CMS: CmsPayload = {
  brand: { ...DEFAULT_BRAND },
  announcement_bar: {
    enabled: true,
    text_ar: "",
    text_en: "",
    cta_label_ar: "",
    cta_label_en: "",
    cta_href: "/demo",
  },
  hero: {
    badge_ar: "",
    badge_en: "",
    title_ar: "",
    title_en: "",
    subtitle_ar: "",
    subtitle_en: "",
    primary_cta_ar: "",
    primary_cta_en: "",
    primary_cta_href: "/demo",
    secondary_cta_ar: "",
    secondary_cta_en: "",
    secondary_cta_href: "/pricing",
  },
  features: [],
  faq: [],
  contact_info: {
    email: "",
    phone: "",
    whatsapp: "",
    address_ar: "",
    address_en: "",
    working_hours_ar: "",
    working_hours_en: "",
  },
  social_links: {
    twitter: "",
    linkedin: "",
    instagram: "",
    youtube: "",
    whatsapp_url: "",
  },
  seo: {
    title_ar: "",
    title_en: "",
    description_ar: "",
    description_en: "",
  },
  cta: {
    title_ar: "",
    title_en: "",
    subtitle_ar: "",
    subtitle_en: "",
    primary_cta_ar: "",
    primary_cta_en: "",
    primary_cta_href: "/demo",
    secondary_cta_ar: "",
    secondary_cta_en: "",
    secondary_cta_href: "/contact",
    footnote_ar: "",
    footnote_en: "",
  },
};

export default function MarketingCmsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [activeTab, setActiveTab] = useState<TabKey>("hero");
  const [cms, setCms] = useState<CmsPayload>(EMPTY_CMS);
  const [showLivePlans, setShowLivePlans] = useState<boolean>(true);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const loadCms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await providerGet<CmsResponse>("/api/v1/super/marketing/cms");
      setCms({
        ...EMPTY_CMS,
        ...res.data.cms,
        brand: { ...DEFAULT_BRAND, ...(res.data.cms?.brand ?? {}) },
        announcement_bar: { ...EMPTY_CMS.announcement_bar, ...(res.data.cms?.announcement_bar ?? {}) },
        hero: { ...EMPTY_CMS.hero, ...(res.data.cms?.hero ?? {}) },
        features: Array.isArray(res.data.cms?.features) ? res.data.cms.features : [],
        faq: Array.isArray(res.data.cms?.faq) ? res.data.cms.faq : [],
        contact_info: { ...EMPTY_CMS.contact_info, ...(res.data.cms?.contact_info ?? {}) },
        social_links: { ...EMPTY_CMS.social_links, ...(res.data.cms?.social_links ?? {}) },
        seo: { ...EMPTY_CMS.seo, ...(res.data.cms?.seo ?? {}) },
        cta: { ...EMPTY_CMS.cta, ...(res.data.cms?.cta ?? {}) },
      });
      setShowLivePlans(Boolean(res.data.show_live_plans));
      setUpdatedAt(res.data.updated_at ?? null);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error(apiErr?.message || (isAr ? "تعذر تحميل إعدادات الموقع التسويقي" : "Failed to load Marketing CMS"));
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    void loadCms();
  }, [loadCms]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await providerSend<CmsResponse>("/api/v1/super/marketing/cms", "PUT", {
        cms,
        show_live_plans: showLivePlans,
      });
      setUpdatedAt(res.data.updated_at ?? new Date().toISOString());
      toast.success(
        isAr
          ? "تم حفظ ونشر التعديلات على الموقع التسويقي فوراً"
          : "Marketing website changes saved and cache refreshed",
      );
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error(apiErr?.message || (isAr ? "تعذر حفظ الإعدادات" : "Failed to save CMS settings"));
    } finally {
      setSaving(false);
    }
  };

  const addFeature = () => {
    setCms((prev) => ({
      ...prev,
      features: [
        ...prev.features,
        {
          id: `feature-${Date.now()}`,
          icon: "Sparkles",
          title_ar: "",
          title_en: "",
          description_ar: "",
          description_en: "",
        },
      ],
    }));
  };

  const updateFeature = (index: number, patch: Partial<FeatureItem>) => {
    setCms((prev) => ({
      ...prev,
      features: prev.features.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const moveFeature = (index: number, direction: -1 | 1) => {
    setCms((prev) => {
      const next = [...prev.features];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, features: next };
    });
  };

  const removeFeature = (index: number) => {
    setCms((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index),
    }));
  };

  const addFaq = () => {
    setCms((prev) => ({
      ...prev,
      faq: [
        ...prev.faq,
        {
          id: `faq-${Date.now()}`,
          question_ar: "",
          question_en: "",
          answer_ar: "",
          answer_en: "",
        },
      ],
    }));
  };

  const updateFaq = (index: number, patch: Partial<FaqItem>) => {
    setCms((prev) => ({
      ...prev,
      faq: prev.faq.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const moveFaq = (index: number, direction: -1 | 1) => {
    setCms((prev) => {
      const next = [...prev.faq];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, faq: next };
    });
  };

  const removeFaq = (index: number) => {
    setCms((prev) => ({
      ...prev,
      faq: prev.faq.filter((_, i) => i !== index),
    }));
  };

  const tabs: { key: TabKey; labelAr: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "brand", labelAr: "هوية المنصة", labelEn: "Platform Brand", icon: BadgeCheck },
    { key: "hero", labelAr: "الواجهة وشريط الإعلان", labelEn: "Hero & Announcement", icon: Sparkles },
    { key: "features", labelAr: "المميزات", labelEn: "Features", icon: Layers },
    { key: "pricing", labelAr: "عرض الباقات", labelEn: "Pricing Display", icon: Tag },
    { key: "faq", labelAr: "الأسئلة الشائعة", labelEn: "FAQ", icon: HelpCircle },
    { key: "contact", labelAr: "التواصل والسوشيال", labelEn: "Contact & Social", icon: Phone },
    { key: "seo", labelAr: "الـ SEO ودعوة الإجراء", labelEn: "SEO & CTA", icon: Search },
  ];

  const inputClass = "input";
  const labelClass = "label";

  return (
    <section className="space-y-6">
      <PageHeader
        icon={<Globe className="h-5 w-5" />}
        title={isAr ? "استوديو محتوى الموقع التسويقي (CMS)" : "Marketing Website CMS Studio"}
        subtitle={
          <>
            {isAr
              ? "تحكم بهوية المنصة ومحتوى الموقع التسويقي بالعربية والإنجليزية مع مزامنة فورية للباقات وتحديث ذاكرة Redis تلقائياً."
              : "Manage platform brand identity and bilingual copy across the public marketing site with instant Redis cache refresh."}
            {updatedAt && (
              <span className="block text-xs text-slate-400 mt-1">
                {isAr ? "آخر تحديث:" : "Last updated:"} {new Date(updatedAt).toLocaleString(isAr ? "ar-EG" : "en-US")}
              </span>
            )}
          </>
        }
        actions={
          <>
            <Link href="/dashboard/marketing/inquiries" className="btn-outline">
              <Inbox className="h-4 w-4 text-[var(--primary)]" />
              <span>{isAr ? "طلبات التواصل" : "Inquiries Inbox"}</span>
            </Link>
            <button
              type="button"
              onClick={() => void loadCms()}
              disabled={loading}
              className="btn-outline"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              <span>{isAr ? "تحديث" : "Reload"}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || loading}
              className="btn-primary"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? (isAr ? "جاري الحفظ..." : "Saving...") : isAr ? "حفظ ونشر" : "Save & Publish"}</span>
            </button>
          </>
        }
      />

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                active
                  ? "bg-[var(--primary)] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {isAr ? tab.labelAr : tab.labelEn}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {isAr ? "جاري تحميل إعدادات الموقع..." : "Loading CMS configuration..."}
        </div>
      ) : (
        <div className="space-y-6">
          {/* TAB 0: PLATFORM BRAND IDENTITY */}
          {activeTab === "brand" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6 shadow-2xs">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-border)]">
                    <BadgeCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isAr ? "هوية واسم المنصة (Platform Brand Identity)" : "Platform Brand Identity"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isAr
                        ? "يظهر اسم المنصة والشعار الفرعي تلقائياً في ترويسة وتذييل وصفحات الموقع التسويقي العام فور الحفظ."
                        : "Displayed dynamically across the public marketing website header, footer, metadata, and CTA sections immediately after saving."}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
                  <span className="font-bold text-slate-900 block">
                    {isAr ? cms.brand.brand_name_ar || DEFAULT_BRAND.brand_name_ar : cms.brand.brand_name_en || DEFAULT_BRAND.brand_name_en}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {isAr ? cms.brand.brand_tagline_ar || DEFAULT_BRAND.brand_tagline_ar : cms.brand.brand_tagline_en || DEFAULT_BRAND.brand_tagline_en}
                  </span>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className={labelClass}>{isAr ? "اسم المنصة (عربي)" : "Platform Brand Name (AR)"}</label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder={DEFAULT_BRAND.brand_name_ar}
                    value={cms.brand.brand_name_ar}
                    onChange={(e) =>
                      setCms((p) => ({ ...p, brand: { ...p.brand, brand_name_ar: e.target.value } }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "اسم المنصة (إنجليزي)" : "Platform Brand Name (EN)"}</label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={80}
                    placeholder={DEFAULT_BRAND.brand_name_en}
                    value={cms.brand.brand_name_en}
                    onChange={(e) =>
                      setCms((p) => ({ ...p, brand: { ...p.brand, brand_name_en: e.target.value } }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "الشعار الفرعي (عربي)" : "Brand Tagline (AR)"}</label>
                  <input
                    type="text"
                    maxLength={140}
                    placeholder={DEFAULT_BRAND.brand_tagline_ar}
                    value={cms.brand.brand_tagline_ar}
                    onChange={(e) =>
                      setCms((p) => ({ ...p, brand: { ...p.brand, brand_tagline_ar: e.target.value } }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "الشعار الفرعي (إنجليزي)" : "Brand Tagline (EN)"}</label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={140}
                    placeholder={DEFAULT_BRAND.brand_tagline_en}
                    value={cms.brand.brand_tagline_en}
                    onChange={(e) =>
                      setCms((p) => ({ ...p, brand: { ...p.brand, brand_tagline_en: e.target.value } }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: HERO & ANNOUNCEMENT BAR */}
          {activeTab === "hero" && (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Megaphone className="h-4 w-4 text-emerald-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      {isAr ? "شريط الإعلان العلوي (Announcement Bar)" : "Top Announcement Bar"}
                    </h3>
                  </div>
                  <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cms.announcement_bar.enabled}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          announcement_bar: { ...prev.announcement_bar, enabled: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    {isAr ? "تفعيل الشريط العلوي" : "Enable Announcement Bar"}
                  </label>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className={labelClass}>{isAr ? "نص الإعلان (عربي)" : "Announcement Text (AR)"}</label>
                    <input
                      type="text"
                      value={cms.announcement_bar.text_ar}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          announcement_bar: { ...prev.announcement_bar, text_ar: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص الإعلان (إنجليزي)" : "Announcement Text (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.announcement_bar.text_en}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          announcement_bar: { ...prev.announcement_bar, text_en: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص زر الإعلان (عربي)" : "CTA Label (AR)"}</label>
                    <input
                      type="text"
                      value={cms.announcement_bar.cta_label_ar}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          announcement_bar: { ...prev.announcement_bar, cta_label_ar: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص زر الإعلان (إنجليزي)" : "CTA Label (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.announcement_bar.cta_label_en}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          announcement_bar: { ...prev.announcement_bar, cta_label_en: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>{isAr ? "رابط زر الإعلان" : "CTA Destination Path / URL"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="/demo"
                      value={cms.announcement_bar.cta_href}
                      onChange={(e) =>
                        setCms((prev) => ({
                          ...prev,
                          announcement_bar: { ...prev.announcement_bar, cta_href: e.target.value },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                  {isAr ? "القسم الرئيسي للواجهة (Hero Section)" : "Homepage Hero Section"}
                </h3>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className={labelClass}>{isAr ? "الشارة العلوية (عربي)" : "Hero Badge (AR)"}</label>
                    <input
                      type="text"
                      value={cms.hero.badge_ar}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, badge_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "الشارة العلوية (إنجليزي)" : "Hero Badge (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.hero.badge_en}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, badge_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "العنوان الرئيسي (عربي)" : "Hero Title (AR)"}</label>
                    <input
                      type="text"
                      value={cms.hero.title_ar}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, title_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "العنوان الرئيسي (إنجليزي)" : "Hero Title (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.hero.title_en}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, title_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "الوصف التعريفي (عربي)" : "Hero Subtitle (AR)"}</label>
                    <textarea
                      rows={3}
                      value={cms.hero.subtitle_ar}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, subtitle_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "الوصف التعريفي (إنجليزي)" : "Hero Subtitle (EN)"}</label>
                    <textarea
                      rows={3}
                      dir="ltr"
                      value={cms.hero.subtitle_en}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, subtitle_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>{isAr ? "الزر الأساسي (عربي)" : "Primary CTA (AR)"}</label>
                    <input
                      type="text"
                      value={cms.hero.primary_cta_ar}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, primary_cta_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "الزر الأساسي (إنجليزي)" : "Primary CTA (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.hero.primary_cta_en}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, primary_cta_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "رابط الزر الأساسي" : "Primary CTA Link"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.hero.primary_cta_href}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, primary_cta_href: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "رابط الزر الثانوي" : "Secondary CTA Link"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.hero.secondary_cta_href}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, secondary_cta_href: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "الزر الثانوي (عربي)" : "Secondary CTA (AR)"}</label>
                    <input
                      type="text"
                      value={cms.hero.secondary_cta_ar}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, secondary_cta_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "الزر الثانوي (إنجليزي)" : "Secondary CTA (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.hero.secondary_cta_en}
                      onChange={(e) => setCms((p) => ({ ...p, hero: { ...p.hero, secondary_cta_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: FEATURES */}
          {activeTab === "features" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isAr ? "بطاقات مميزات النظام" : "Platform Feature Highlights"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isAr
                      ? "تظهر هذه المميزات في الصفحة الرئيسية وصفحة المميزات بالترتيب المحدد."
                      : "Displayed on the marketing homepage and features page in this exact order."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFeature}
                  className="btn-primary btn-sm"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? "إضافة ميزة" : "Add Feature"}</span>
                </button>
              </div>

              {cms.features.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  {isAr ? "لا توجد مميزات مخصصة حالياً. أضف أول ميزة." : "No features added yet."}
                </div>
              ) : (
                <div className="space-y-4">
                  {cms.features.map((feat, idx) => (
                    <div key={feat.id || idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-slate-700">
                          #{idx + 1} · {feat.title_ar || feat.title_en || (isAr ? "ميزة جديدة" : "New Feature")}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={feat.icon}
                            onChange={(e) => updateFeature(idx, { icon: e.target.value })}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                          >
                            {ICON_OPTIONS.map((iconName) => (
                              <option key={iconName} value={iconName}>
                                {iconName}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => moveFeature(idx, -1)}
                            disabled={idx === 0}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                            title={isAr ? "تحريك للأعلى" : "Move Up"}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFeature(idx, 1)}
                            disabled={idx === cms.features.length - 1}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                            title={isAr ? "تحريك للأسفل" : "Move Down"}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFeature(idx)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            title={isAr ? "حذف" : "Remove"}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className={labelClass}>{isAr ? "العنوان (عربي)" : "Title (AR)"}</label>
                          <input
                            type="text"
                            value={feat.title_ar}
                            onChange={(e) => updateFeature(idx, { title_ar: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{isAr ? "العنوان (إنجليزي)" : "Title (EN)"}</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={feat.title_en}
                            onChange={(e) => updateFeature(idx, { title_en: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{isAr ? "الوصف (عربي)" : "Description (AR)"}</label>
                          <textarea
                            rows={2}
                            value={feat.description_ar}
                            onChange={(e) => updateFeature(idx, { description_ar: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{isAr ? "الوصف (إنجليزي)" : "Description (EN)"}</label>
                          <textarea
                            rows={2}
                            dir="ltr"
                            value={feat.description_en}
                            onChange={(e) => updateFeature(idx, { description_en: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PRICING DISPLAY */}
          {activeTab === "pricing" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isAr ? "ربط صفحة الأسعار مع كتالوج الباقات الحي" : "Live Plan Catalog Pricing Sync"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {isAr
                      ? "عند التفعيل، تعرض صفحة الأسعار والصفحة الرئيسية الباقات النشطة والحدود والمزايا مباشرة من قاعدة البيانات (بدون كشف المعرفات الداخلية)."
                      : "When enabled, the marketing homepage and pricing page automatically pull active plans, pricing, limits, and feature flags from the live catalog (with zero internal UUIDs exposed)."}
                  </p>
                </div>

                <label className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={showLivePlans}
                    onChange={(e) => setShowLivePlans(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-bold text-slate-800">
                    {isAr ? "عرض الباقات الحية تلقائياً" : "Show Live Plans"}
                  </span>
                </label>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900 space-y-1">
                    <p className="font-bold">
                      {isAr ? "إبطال تلقائي لذاكرة التخزين المؤقت (Redis)" : "Automatic Redis Cache Invalidation"}
                    </p>
                    <p className="text-emerald-800/90">
                      {isAr
                        ? "أي تعديل تجريه على الأسعار أو الحدود في صفحة «الباقات والخطط» سيُحدّث الموقع التسويقي فوراً مع حماية عقود الشركات الحالية (Price Grandfathering)."
                        : "Updating prices, features, or limits inside Plans immediately invalidates `platform:marketing:public_payload` while keeping existing company contracts grandfathered."}
                    </p>
                  </div>
                </div>
                <Link
                  href="/dashboard/plans"
                  className="btn-primary btn-sm shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{isAr ? "إدارة الباقات والأسعار" : "Manage Plans"}</span>
                </Link>
              </div>
            </div>
          )}

          {/* TAB 4: FAQ */}
          {activeTab === "faq" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isAr ? "الأسئلة الشائعة (FAQ)" : "Frequently Asked Questions"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isAr ? "تُعرض في الصفحة الرئيسية وصفحة الأسئلة الشائعة." : "Rendered on both the homepage preview and full FAQ page."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFaq}
                  className="btn-primary btn-sm"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? "إضافة سؤال" : "Add Question"}</span>
                </button>
              </div>

              {cms.faq.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  {isAr ? "لا توجد أسئلة مضافة حالياً." : "No FAQ items yet."}
                </div>
              ) : (
                <div className="space-y-4">
                  {cms.faq.map((item, idx) => (
                    <div key={item.id || idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-slate-700">
                          Q{idx + 1} · {item.question_ar || item.question_en || (isAr ? "سؤال جديد" : "New Question")}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveFaq(idx, -1)}
                            disabled={idx === 0}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFaq(idx, 1)}
                            disabled={idx === cms.faq.length - 1}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFaq(idx)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className={labelClass}>{isAr ? "السؤال (عربي)" : "Question (AR)"}</label>
                          <input
                            type="text"
                            value={item.question_ar}
                            onChange={(e) => updateFaq(idx, { question_ar: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{isAr ? "السؤال (إنجليزي)" : "Question (EN)"}</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={item.question_en}
                            onChange={(e) => updateFaq(idx, { question_en: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{isAr ? "الإجابة (عربي)" : "Answer (AR)"}</label>
                          <textarea
                            rows={3}
                            value={item.answer_ar}
                            onChange={(e) => updateFaq(idx, { answer_ar: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{isAr ? "الإجابة (إنجليزي)" : "Answer (EN)"}</label>
                          <textarea
                            rows={3}
                            dir="ltr"
                            value={item.answer_en}
                            onChange={(e) => updateFaq(idx, { answer_en: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CONTACT & SOCIAL */}
          {activeTab === "contact" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                  {isAr ? "بيانات التواصل الرسمية" : "Official Contact Information"}
                </h3>
                <div>
                  <label className={labelClass}>{isAr ? "البريد الإلكتروني للمبيعات" : "Sales / Contact Email"}</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={cms.contact_info.email}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, email: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "رقم الهاتف" : "Phone Number"}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.contact_info.phone}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, phone: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "رقم واتساب" : "WhatsApp Number"}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.contact_info.whatsapp}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, whatsapp: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "العنوان (عربي)" : "Address (AR)"}</label>
                  <input
                    type="text"
                    value={cms.contact_info.address_ar}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, address_ar: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "العنوان (إنجليزي)" : "Address (EN)"}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.contact_info.address_en}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, address_en: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "ساعات العمل (عربي)" : "Working Hours (AR)"}</label>
                  <input
                    type="text"
                    value={cms.contact_info.working_hours_ar}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, working_hours_ar: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "ساعات العمل (إنجليزي)" : "Working Hours (EN)"}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.contact_info.working_hours_en}
                    onChange={(e) => setCms((p) => ({ ...p, contact_info: { ...p.contact_info, working_hours_en: e.target.value } }))}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                  {isAr ? "روابط الشبكات الاجتماعية" : "Social Media Links"}
                </h3>
                {(
                  [
                    ["twitter", "X / Twitter URL"],
                    ["linkedin", "LinkedIn URL"],
                    ["instagram", "Instagram URL"],
                    ["youtube", "YouTube URL"],
                    ["whatsapp_url", "WhatsApp Direct URL (https://wa.me/...)"],
                  ] as const
                ).map(([key, placeholder]) => (
                  <div key={key}>
                    <label className={labelClass}>{placeholder}</label>
                    <input
                      type="url"
                      dir="ltr"
                      placeholder="https://..."
                      value={cms.social_links[key]}
                      onChange={(e) =>
                        setCms((p) => ({ ...p, social_links: { ...p.social_links, [key]: e.target.value } }))
                      }
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: SEO & CTA */}
          {activeTab === "seo" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                  {isAr ? "إعدادات محركات البحث (SEO Metadata)" : "SEO Metadata"}
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className={labelClass}>{isAr ? "عنوان الموقع (عربي)" : "Meta Title (AR)"}</label>
                    <input
                      type="text"
                      value={cms.seo.title_ar}
                      onChange={(e) => setCms((p) => ({ ...p, seo: { ...p.seo, title_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "عنوان الموقع (إنجليزي)" : "Meta Title (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.seo.title_en}
                      onChange={(e) => setCms((p) => ({ ...p, seo: { ...p.seo, title_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "وصف الموقع (عربي)" : "Meta Description (AR)"}</label>
                    <textarea
                      rows={3}
                      value={cms.seo.description_ar}
                      onChange={(e) => setCms((p) => ({ ...p, seo: { ...p.seo, description_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "وصف الموقع (إنجليزي)" : "Meta Description (EN)"}</label>
                    <textarea
                      rows={3}
                      dir="ltr"
                      value={cms.seo.description_en}
                      onChange={(e) => setCms((p) => ({ ...p, seo: { ...p.seo, description_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                  {isAr ? "قسم الدعوة لاتخاذ إجراء (Final CTA Banner)" : "Final Call-to-Action Banner"}
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className={labelClass}>{isAr ? "العنوان (عربي)" : "CTA Title (AR)"}</label>
                    <input
                      type="text"
                      value={cms.cta.title_ar}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, title_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "العنوان (إنجليزي)" : "CTA Title (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.cta.title_en}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, title_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "النص الفرعي (عربي)" : "CTA Subtitle (AR)"}</label>
                    <textarea
                      rows={2}
                      value={cms.cta.subtitle_ar}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, subtitle_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "النص الفرعي (إنجليزي)" : "CTA Subtitle (EN)"}</label>
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={cms.cta.subtitle_en}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, subtitle_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص الزر الأساسي (عربي)" : "Primary Button (AR)"}</label>
                    <input
                      type="text"
                      value={cms.cta.primary_cta_ar}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, primary_cta_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص الزر الأساسي (إنجليزي)" : "Primary Button (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.cta.primary_cta_en}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, primary_cta_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص الزر الثانوي (عربي)" : "Secondary Button (AR)"}</label>
                    <input
                      type="text"
                      value={cms.cta.secondary_cta_ar}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, secondary_cta_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "نص الزر الثانوي (إنجليزي)" : "Secondary Button (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.cta.secondary_cta_en}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, secondary_cta_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "ملاحظة سفلية (عربي)" : "Footnote (AR)"}</label>
                    <input
                      type="text"
                      value={cms.cta.footnote_ar}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, footnote_ar: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{isAr ? "ملاحظة سفلية (إنجليزي)" : "Footnote (EN)"}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.cta.footnote_en}
                      onChange={(e) => setCms((p) => ({ ...p, cta: { ...p.cta, footnote_en: e.target.value } }))}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
