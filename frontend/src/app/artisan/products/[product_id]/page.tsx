"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  Save,
  Trash2,
} from "lucide-react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

type Product = {
  id: string;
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
  corrected_transcript_hi: string | null;
  corrections: Array<{ recognized_text: string; corrected_text: string; reason: string }>;
  needs_confirmation: string[];
  tags: string[];
  status: "draft" | "published" | "archived";
};

type ApiResponse = {
  status?: string;
  detail?: string;
  product?: Product;
  message?: string;
};

function resolveImageUrl(path?: string | null) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

async function readResponse(response: Response): Promise<ApiResponse> {
  const text = await response.text();
  try {
    return JSON.parse(text) as ApiResponse;
  } catch {
    throw new Error(`Invalid backend response (HTTP ${response.status}).`);
  }
}

export default function ProductDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const productId = String(params.product_id || "");

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [colorsText, setColorsText] = useState("");
  const [tagsText, setTagsText] = useState("");

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/v1/products/${productId}`, { cache: "no-store" });
      const data = await readResponse(response);
      if (!response.ok || !data.product) {
        throw new Error(data.detail || "Could not load this product.");
      }
      setProduct(data.product);
      setColorsText((data.product.visible_colors || []).join(", "));
      setTagsText((data.product.tags || []).join(", "));
    } catch (err) {
      console.error("HunarSetu product detail error:", err);
      setError(err instanceof TypeError ? "Cannot connect to HunarSetu backend." : err instanceof Error ? err.message : "Unable to load product.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  function updateField<K extends keyof Product>(field: K, value: Product[K]) {
    setProduct((previous) => previous ? { ...previous, [field]: value } : previous);
    setMessage("");
    setError("");
  }

  async function saveChanges() {
    if (!product) return;
    if (!product.product_title_hi.trim() || !product.product_title_en.trim() || !product.category.trim()) {
      setError("Hindi title, English title and category are required.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    const payload = {
      product_title_hi: product.product_title_hi.trim(),
      product_title_en: product.product_title_en.trim(),
      category: product.category.trim(),
      material: product.material?.trim() || null,
      shape: product.shape?.trim() || null,
      dimensions: product.dimensions?.trim() || null,
      manufacturing_time: product.manufacturing_time?.trim() || null,
      apparent_use: product.apparent_use?.trim() || null,
      visible_colors: colorsText.split(",").map((item) => item.trim()).filter(Boolean),
      visible_design: product.visible_design || null,
      description_hi: product.description_hi || null,
      description_en: product.description_en || null,
      corrected_transcript_hi: product.corrected_transcript_hi || null,
      corrections: product.corrections || [],
      needs_confirmation: product.needs_confirmation || [],
      tags: tagsText.split(",").map((item) => item.trim()).filter(Boolean),
      status: product.status,
    };

    try {
      const response = await fetch(`${API_URL}/api/v1/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readResponse(response);
      if (!response.ok || !data.product) {
        throw new Error(data.detail || "Could not save product changes.");
      }
      setProduct(data.product);
      setColorsText((data.product.visible_colors || []).join(", "));
      setTagsText((data.product.tags || []).join(", "));
      setMessage("Product changes saved successfully.");
    } catch (err) {
      console.error("HunarSetu product update error:", err);
      setError(err instanceof TypeError ? "Cannot connect to HunarSetu backend." : err instanceof Error ? err.message : "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct() {
    if (!product) return;
    const confirmed = window.confirm(`Delete “${product.product_title_en}”? This action cannot be undone.`);
    if (!confirmed) return;

    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/v1/products/${product.id}`, { method: "DELETE" });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Could not delete product.");
      router.push("/artisan/dashboard");
      router.refresh();
    } catch (err) {
      console.error("HunarSetu product delete error:", err);
      setError(err instanceof TypeError ? "Cannot connect to HunarSetu backend." : err instanceof Error ? err.message : "Unable to delete product.");
      setDeleting(false);
    }
  }

  const imageUrl = resolveImageUrl(product?.processed_image_url || product?.original_image_url);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F6F1] text-sm text-gray-500">
        <LoaderCircle className="mr-3 animate-spin text-[#285C49]" size={20} /> Loading product...
      </main>
    );
  }

  if (!product) {
    return (
      <main className="min-h-screen bg-[#F7F6F1] px-5 py-10">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#EAE9E1] bg-white p-7">
          <p className="font-semibold text-red-700">Product unavailable</p>
          <p className="mt-2 text-sm text-gray-600">{error || "The requested product could not be found."}</p>
          <Link href="/artisan/dashboard" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#285C49]"><ArrowLeft size={16} /> Back to dashboard</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F6F1] px-5 py-8 text-[#292E2A] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/artisan/dashboard" className="inline-flex items-center gap-2 text-sm font-medium text-[#285C49] hover:underline">
          <ArrowLeft size={18} /> Back to Dashboard
        </Link>

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A66B4D]">Product management</p>
            <h1 className="mt-2 text-3xl font-bold text-[#285C49]">Edit product</h1>
            <p className="mt-2 text-sm text-gray-500">Review the saved catalogue and update its details.</p>
          </div>
          <span className="rounded-full bg-[#EAF1EB] px-3 py-1.5 text-xs font-semibold text-[#285C49]">Saved product</span>
        </div>

        {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="mr-2 inline" size={16} />{error}</div>}
        {message && <div role="status" className="mt-6 rounded-xl bg-[#EAF1EB] p-4 text-sm font-medium text-[#285C49]"><CheckCircle2 className="mr-2 inline" size={16} />{message}</div>}

        <div className="mt-7 grid gap-6 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-4">
              <div className="aspect-square overflow-hidden rounded-xl bg-[#F2F0E9]">
                {imageUrl ? (
                  <div role="img" aria-label={product.product_title_en} className="h-full w-full bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${imageUrl}")` }} />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-gray-400">No product image</div>
                )}
              </div>
              <p className="mt-3 break-all text-[11px] text-gray-400">Product ID: {product.id}</p>
            </div>
            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-5">
              <label className="block text-xs font-semibold text-[#53645A]" htmlFor="product-status">Listing status</label>
              <select
                id="product-status"
                value={product.status}
                onChange={(event) => updateField("status", event.target.value as Product["status"])}
                className="mt-2 w-full rounded-xl border border-[#E2E3DA] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#285C49]"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
              <p className="mt-2 text-xs leading-5 text-gray-400">Publishing is currently a prototype status only. Buyer marketplace visibility is not connected yet.</p>
            </div>
            <button
              type="button"
              onClick={deleteProduct}
              disabled={deleting || saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              {deleting ? <LoaderCircle size={17} className="animate-spin" /> : <Trash2 size={17} />}
              {deleting ? "Deleting..." : "Delete product"}
            </button>
          </aside>

          <section className="space-y-6">
            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">
              <h2 className="font-bold text-[#285C49]">Product information</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {([
                  ["product_title_hi", "Product name (Hindi)"],
                  ["product_title_en", "Product name (English)"],
                  ["category", "Category"],
                  ["material", "Material"],
                  ["shape", "Shape"],
                  ["dimensions", "Dimensions"],
                  ["manufacturing_time", "Manufacturing time"],
                  ["apparent_use", "Intended use"],
                ] as const).map(([field, label]) => (
                  <label key={field} className="block">
                    <span className="mb-1.5 block text-xs font-medium text-[#53645A]">{label}</span>
                    <input
                      value={product[field] ?? ""}
                      onChange={(event) => updateField(field, event.target.value as Product[typeof field])}
                      className="w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-3 py-2.5 text-sm outline-none focus:border-[#285C49]"
                    />
                  </label>
                ))}
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#53645A]">Visible colours (comma-separated)</span>
                  <input value={colorsText} onChange={(event) => { setColorsText(event.target.value); setMessage(""); }} className="w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-3 py-2.5 text-sm outline-none focus:border-[#285C49]" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#53645A]">Visible design and artwork</span>
                  <textarea rows={3} value={product.visible_design || ""} onChange={(event) => updateField("visible_design", event.target.value)} className="w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-3 py-2.5 text-sm leading-6 outline-none focus:border-[#285C49]" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#53645A]">Search tags (comma-separated)</span>
                  <input value={tagsText} onChange={(event) => { setTagsText(event.target.value); setMessage(""); }} className="w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-3 py-2.5 text-sm outline-none focus:border-[#285C49]" />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">
              <h2 className="font-bold text-[#285C49]">Bilingual descriptions</h2>
              <label className="mt-5 block">
                <span className="mb-1.5 block text-xs font-medium text-[#53645A]">Hindi description</span>
                <textarea rows={5} value={product.description_hi || ""} onChange={(event) => updateField("description_hi", event.target.value)} className="w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-3 py-2.5 text-sm leading-7 outline-none focus:border-[#285C49]" />
              </label>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-xs font-medium text-[#53645A]">English description</span>
                <textarea rows={5} value={product.description_en || ""} onChange={(event) => updateField("description_en", event.target.value)} className="w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-3 py-2.5 text-sm leading-6 outline-none focus:border-[#285C49]" />
              </label>
            </div>

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">
              <h2 className="font-bold text-[#285C49]">Artisan confirmation notes</h2>
              {(product.needs_confirmation || []).length ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#704E32]">
                  {product.needs_confirmation.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-gray-500">No pending confirmation notes recorded.</p>
              )}
            </div>

            <button
              type="button"
              onClick={saveChanges}
              disabled={saving || deleting}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#285C49] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E4939] disabled:opacity-60"
            >
              {saving ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />}
              {saving ? "Saving changes..." : "Save product changes"}
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
