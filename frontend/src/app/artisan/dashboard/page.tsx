"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileText,
  Home,
  Leaf,
  LoaderCircle,
  MessageSquareText,
  Mic,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

type Product = {
  id: string;
  artisan_id: string | null;
  product_title_hi: string;
  product_title_en: string;
  category: string;
  material: string | null;
  shape: string | null;
  dimensions: string | null;
  manufacturing_time: string | null;
  apparent_use: string | null;
  visible_colors: string[];
  visible_design: string | null;
  description_hi: string | null;
  description_en: string | null;
  original_image_url: string | null;
  processed_image_url: string | null;
  needs_confirmation: string[];
  tags: string[];
  status: "draft" | "published" | "archived";
  created_at: string | null;
  updated_at: string | null;
};

type ProductListResponse = {
  status?: string;
  count?: number;
  products?: Product[];
  detail?: string;
};

function resolveImageUrl(path?: string | null) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function formatDate(value?: string | null) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(status: Product["status"]) {
  if (status === "published") return "Published";
  if (status === "archived") return "Archived";
  return "Draft";
}

export default function ArtisanDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/v1/products?limit=100`, {
        method: "GET",
        cache: "no-store",
      });
      const responseText = await response.text();
      let data: ProductListResponse;

      try {
        data = JSON.parse(responseText) as ProductListResponse;
      } catch {
        throw new Error(`Invalid backend response (HTTP ${response.status}).`);
      }

      if (!response.ok) {
        throw new Error(data.detail || "Could not load your products.");
      }

      setProducts(Array.isArray(data.products) ? data.products : []);
    } catch (err) {
      console.error("HunarSetu dashboard products error:", err);
      setError(
        err instanceof TypeError
          ? "Cannot connect to HunarSetu backend. Check that FastAPI is running on port 8000."
          : err instanceof Error
            ? err.message
            : "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const draftCount = products.filter((product) => product.status === "draft").length;
  const publishedCount = products.filter((product) => product.status === "published").length;
  const archivedCount = products.filter((product) => product.status === "archived").length;
  const confirmationCount = products.filter(
    (product) => (product.needs_confirmation || []).length > 0
  ).length;

  const stats = [
    {
      label: "Total products",
      value: loading ? "—" : String(products.length),
      note: loading ? "Loading your catalogue" : "Saved in your product catalogue",
      icon: Package,
    },
    {
      label: "Published products",
      value: loading ? "—" : String(publishedCount),
      note: "Listings marked as published",
      icon: CheckCircle2,
    },
    {
      label: "Draft products",
      value: loading ? "—" : String(draftCount),
      note: "Saved and awaiting your review",
      icon: FileText,
    },
    {
      label: "Needs confirmation",
      value: loading ? "—" : String(confirmationCount),
      note: `${archivedCount} archived product${archivedCount === 1 ? "" : "s"}`,
      icon: AlertCircle,
    },
  ];

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return products;
    return products.filter((product) =>
      [product.product_title_en, product.product_title_hi, product.category, ...(product.tags || [])]
        .filter(Boolean)
        .some((value) => value.toLocaleLowerCase().includes(query))
    );
  }, [products, searchQuery]);

  const navigation = [
    { label: "Overview", icon: Home, href: "/artisan/dashboard", active: true },
    { label: "My Products", icon: Package, href: "#products", active: false },
    { label: "Enquiries", icon: MessageSquareText, href: "#enquiries", active: false },
  ];

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#292E2A]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#E8E8DF] bg-white lg:flex">
        <div className="flex items-center gap-3 px-6 py-7">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#285C49] text-white">
            <Leaf size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#285C49]">HunarSetu</h1>
            <p className="text-[11px] text-gray-500">Craftsmanship meets opportunity</p>
          </div>
        </div>

        <div className="px-4 pt-5">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
            Workspace
          </p>
          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                    item.active
                      ? "bg-[#EAF1EB] text-[#285C49]"
                      : "text-gray-500 hover:bg-[#F7F6F1] hover:text-[#285C49]"
                  }`}
                >
                  <Icon size={19} />
                  {item.label}
                </a>
              );
            })}
            <div className="flex items-center justify-between rounded-xl px-4 py-3 text-sm text-gray-400">
              <span className="flex items-center gap-3"><ShoppingBag size={19} /> Orders</span>
              <span className="text-[10px]">Soon</span>
            </div>
          </nav>
        </div>

        <div className="mt-auto space-y-2 p-4">
          <div className="rounded-2xl bg-[#F4F3EC] p-4">
            <div className="mb-2 flex items-center gap-2">
              <CircleHelp size={18} className="text-[#285C49]" />
              <span className="text-sm font-semibold">Need help?</span>
            </div>
            <p className="text-xs leading-5 text-gray-500">
              Create a product catalogue with a photograph and a Hindi voice description.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="flex w-full cursor-not-allowed items-center gap-3 rounded-xl px-4 py-3 text-sm text-gray-400"
            title="Account settings will be available after authentication is added."
          >
            <Settings size={19} /> Settings
          </button>
          <div className="flex items-center gap-3 border-t border-gray-100 px-3 pt-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DCE9DD] font-semibold text-[#285C49]">
              A
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Artisan workspace</p>
              <p className="text-xs text-gray-400">Prototype account</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-[#E8E8DF] bg-[#F7F6F1]/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
            <div>
              <p className="text-xs text-gray-400">Artisan workspace</p>
              <p className="text-sm font-semibold text-[#285C49]">Your digital shop</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-[#E8E8DF] bg-white px-3 py-2 text-xs sm:flex">
                <span>🇮🇳</span> हिन्दी
              </div>
              <div className="rounded-full bg-white p-2.5 text-gray-500 shadow-sm" aria-label="Notifications">
                <Bell size={19} />
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCE9DD] text-sm font-semibold text-[#285C49] lg:hidden">
                A
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-8 px-5 py-8 sm:px-8">
          {/* Welcome Section */}
          <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="mb-2 text-sm font-medium text-[#A66B4D]">आज, आपका दिन शुभ हो!</p>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">नमस्ते! <span>👋</span></h2>
              <p className="mt-2 text-sm text-gray-500">
                आज आप अपने हुनर को नए बाज़ार तक पहुँचाने के लिए तैयार हैं?
              </p>
            </div>
            <Link
              href="/artisan/products/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#285C49] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E4939]"
            >
              <Plus size={19} /> नया उत्पाद जोड़ें
            </Link>
          </section>

          {/* AI Hero Card */}
          <section className="relative overflow-hidden rounded-3xl bg-[#285C49] p-6 text-white sm:p-9">
            <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border-[38px] border-white/5" />
            <div className="pointer-events-none absolute -bottom-24 right-40 h-60 w-60 rounded-full bg-[#D98D64]/10 blur-2xl" />
            <div className="relative z-10 max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs text-[#F2D9C9]">
                <Sparkles size={14} /> आपकी AI से चलने वाली डिजिटल दुकान
              </div>
              <h3 className="text-2xl font-bold leading-tight sm:text-3xl">
                आपका हुनर,<br />अब पूरी दुनिया तक।
              </h3>
              <p className="mt-3 max-w-lg text-sm leading-6 text-white/75">
                बस एक फोटो लें और अपने उत्पाद के बारे में बोलें। HunarSetu आपके लिए एक पेशेवर डिजिटल कैटलॉग तैयार करेगा।
              </p>
              <Link
                href="/artisan/products/new"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F7F2E9] px-5 py-3 text-sm font-bold text-[#285C49] transition hover:bg-white"
              >
                <Sparkles size={17} /> AI के साथ उत्पाद बनाएँ <ChevronRight size={17} />
              </Link>
            </div>
            <div className="relative z-10 mt-8 flex flex-wrap gap-3 text-xs sm:absolute sm:bottom-9 sm:right-9 sm:mt-0 sm:flex-col">
              <span className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2"><Camera size={15} /> AI Image Studio</span>
              <span className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2"><Mic size={15} /> Voice Cataloguing</span>
              <span className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2"><Sparkles size={15} /> Gemini Catalogue</span>
            </div>
          </section>

          {/* Live product statistics */}
          <section>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">आपकी दुकान एक नज़र में</h3>
                <p className="mt-1 text-xs text-gray-400">Live figures from your saved product catalogue</p>
              </div>
              <button
                type="button"
                onClick={() => void loadProducts()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DCE6DC] bg-white px-3 py-2 text-xs font-semibold text-[#285C49] disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {stats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="rounded-2xl border border-[#EAE9E1] bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">{stat.label}</span>
                      <div className="rounded-xl bg-[#EAF1EB] p-2.5 text-[#285C49]"><Icon size={19} /></div>
                    </div>
                    <p className="mt-4 text-2xl font-bold tracking-tight">{stat.value}</p>
                    <p className="mt-2 text-xs text-gray-400">{stat.note}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Products and marketplace placeholder */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section id="products" className="space-y-4 xl:col-span-2">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h3 className="text-lg font-bold">आपके उत्पाद</h3>
                  <p className="mt-1 text-xs text-gray-400">आपके डिजिटल कैटलॉग में सहेजे गए उत्पाद</p>
                </div>
                <label className="relative block w-full sm:max-w-xs">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search your products"
                    className="w-full rounded-xl border border-[#E8E8DF] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#285C49]"
                  />
                </label>
              </div>

              {error && (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <p className="flex items-center gap-2 font-semibold"><AlertCircle size={17} /> Could not load products</p>
                  <p className="mt-1">{error}</p>
                  <button type="button" onClick={() => void loadProducts()} className="mt-3 font-semibold underline">Try again</button>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-[#EAE9E1] bg-white">
                {loading ? (
                  <div className="flex items-center justify-center gap-3 p-10 text-sm text-gray-500">
                    <LoaderCircle size={19} className="animate-spin text-[#285C49]" /> Loading your saved products...
                  </div>
                ) : !error && filteredProducts.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF1EB] text-[#285C49]"><Package size={25} /></div>
                    <h4 className="mt-4 font-semibold">{searchQuery ? "No matching products" : "Your catalogue is ready for its first product"}</h4>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-gray-500">
                      {searchQuery ? "Try another product name, category or tag." : "Create a catalogue in AI Studio and save it as a draft. Your saved products will appear here."}
                    </p>
                    {!searchQuery && (
                      <Link href="/artisan/products/new" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#285C49] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E4939]">
                        <Plus size={17} /> Create your first product
                      </Link>
                    )}
                  </div>
                ) : (
                  filteredProducts.map((product, index) => {
                    const imageUrl = resolveImageUrl(product.processed_image_url || product.original_image_url);
                    const statusClasses = product.status === "published"
                      ? "bg-[#EAF1EB] text-[#285C49]"
                      : product.status === "archived"
                        ? "bg-gray-100 text-gray-600"
                        : "bg-[#F9ECDD] text-[#9A633A]";
                    return (
                      <div
                        key={product.id}
                        className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${index !== filteredProducts.length - 1 ? "border-b border-gray-100" : ""}`}
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          <div
                            role="img"
                            aria-label={`Photograph of ${product.product_title_en || product.product_title_hi}`}
                            className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EAE1D3] bg-cover bg-center"
                            style={imageUrl ? { backgroundImage: `url("${imageUrl}")` } : undefined}
                          >
                            {!imageUrl && <div className="flex h-full items-center justify-center text-[#285C49]"><Package size={25} /></div>}
                          </div>
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold">{product.product_title_en || product.product_title_hi}</h4>
                            {product.product_title_hi && product.product_title_en && (
                              <p className="mt-1 truncate text-xs text-gray-500">{product.product_title_hi}</p>
                            )}
                            <p className="mt-1 text-xs text-gray-400">{product.category} · Added {formatDate(product.created_at)}</p>
                            {(product.needs_confirmation || []).length > 0 && (
                              <p className="mt-1 text-[11px] text-[#9A633A]">{product.needs_confirmation.length} detail(s) need confirmation</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          <span className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClasses}`}>
                            {statusLabel(product.status)}
                          </span>
                          <Link
                            href={`/artisan/products/${product.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE6DC] px-3 py-2 text-xs font-semibold text-[#285C49] transition hover:bg-[#EAF1EB]"
                          >
                            Manage <ChevronRight size={15} />
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Enquiries are not connected to the database yet */}
            <section id="enquiries" className="space-y-4">
              <div>
                <h3 className="text-lg font-bold">नई पूछताछ</h3>
                <p className="mt-1 text-xs text-gray-400">खरीदारों के हाल के संदेश</p>
              </div>
              <div className="rounded-2xl border border-dashed border-[#D8DED4] bg-white p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4F3EC] text-[#285C49]"><MessageSquareText size={21} /></div>
                <h4 className="mt-4 text-sm font-semibold">Buyer enquiries are coming next</h4>
                <p className="mt-2 text-xs leading-5 text-gray-500">
                  The buyer marketplace and enquiry workflow have not been connected yet. This section will show real buyer messages when that module is implemented.
                </p>
                <span className="mt-4 inline-flex rounded-full bg-gray-100 px-3 py-1.5 text-[10px] font-semibold text-gray-500">Not connected yet</span>
              </div>
            </section>
          </div>

          {/* Bottom Information */}
          <section className="rounded-2xl border border-[#E6E7DC] bg-[#EEF1E8] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#285C49]"><Sparkles size={22} /></div>
              <div>
                <h3 className="text-sm font-bold">एक सुझाव आपके लिए</h3>
                <p className="mt-1 text-xs leading-5 text-gray-600">
                  अपने उत्पादों की तस्वीरें साफ और अच्छी रोशनी में लें। इससे खरीदारों को आपके हस्तशिल्प को बेहतर तरीके से देखने में मदद मिलेगी।
                </p>
              </div>
            </div>
          </section>

          <footer className="pb-4 text-center text-xs text-gray-400">HunarSetu © 2026 · Your Craft. Your Identity. Your Market.</footer>
        </main>
      </div>
    </div>
  );
}
