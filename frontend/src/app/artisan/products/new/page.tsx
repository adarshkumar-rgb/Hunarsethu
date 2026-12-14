"use client";

import Link from "next/link";

import Image from "next/image";

import { useEffect, useRef, useState } from "react";

import {

  ArrowLeft,

  Camera,

  CheckCircle2,

  Mic,

  Sparkles,

  Upload,

  RefreshCw,

  FileImage,

  Languages,

  WandSparkles,

  MicOff,

  AudioLines,

  Trash2,

  BrainCircuit,

  AlertCircle,

  ClipboardCheck,
  Save,

} from "lucide-react";

const API_URL = (

  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

).replace(/\/+$/, "");

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type UploadedImage = {

  imageId: string;

  originalUrl: string;

  processedUrl?: string;

};

type CorrectionItem = {

  recognized_text: string;

  corrected_text: string;

  reason: string;

};

type Catalogue = {

  corrected_transcript_hi: string;

  product_title_hi: string;

  product_title_en: string;

  category: string;

  material: string | null;

  shape: string | null;

  visible_colors: string[];

  visible_design: string;

  apparent_use: string | null;

  dimensions: string | null;

  manufacturing_time: string | null;

  description_hi: string;

  description_en: string;

  tags: string[];

  corrections: CorrectionItem[];

  needs_confirmation: string[];

};

type EditableCatalogueTextField =
  | "corrected_transcript_hi"
  | "product_title_hi"
  | "product_title_en"
  | "category"
  | "material"
  | "shape"
  | "visible_design"
  | "apparent_use"
  | "dimensions"
  | "manufacturing_time"
  | "description_hi"
  | "description_en";

type ApiResponse = {

  status?: string;

  message?: string;

  detail?: string;

  image_id?: string;

  image_url?: string;

  processed_image?: string;

  catalogue?: Catalogue;
  product?: { id?: string };

};

type SpeechAlternative = {

  transcript: string;

};

type SpeechResult = {

  isFinal: boolean;

  [index: number]: SpeechAlternative;

};

type SpeechEvent = {

  resultIndex: number;

  results: ArrayLike<SpeechResult>;

};

type SpeechErrorEvent = {

  error: string;

};

type SpeechRecognitionLike = {

  lang: string;

  continuous: boolean;

  interimResults: boolean;

  maxAlternatives: number;

  start: () => void;

  stop: () => void;

  abort: () => void;

  onresult: ((event: SpeechEvent) => void) | null;

  onerror: ((event: SpeechErrorEvent) => void) | null;

  onend: (() => void) | null;

};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechWindow = Window & {

  SpeechRecognition?: SpeechRecognitionConstructor;

  webkitSpeechRecognition?: SpeechRecognitionConstructor;

};

async function readApiResponse(response: Response): Promise<ApiResponse> {

  const text = await response.text();

  try {

    return JSON.parse(text) as ApiResponse;

  } catch {

    throw new Error(

      `Invalid server response (HTTP ${response.status}).`

    );

  }

}

function getImageUrl(path: string) {

  if (path.startsWith("http://") || path.startsWith("https://")) {

    return path;

  }

  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;

}

export default function NewProductPage() {

  const inputRef = useRef<HTMLInputElement>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [uploadedImage, setUploadedImage] =

    useState<UploadedImage | null>(null);

  const [error, setError] = useState("");

  const [uploadMessage, setUploadMessage] = useState("");

  const [isDragging, setIsDragging] = useState(false);

  const [isUploading, setIsUploading] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);

  const [previewMode, setPreviewMode] =

    useState<"original" | "enhanced">("original");

  // Voice states

  const [voiceText, setVoiceText] = useState("");

  const [rawTranscript, setRawTranscript] = useState("");

  const [interimText, setInterimText] = useState("");

  const [isListening, setIsListening] = useState(false);

  const [voiceError, setVoiceError] = useState("");

  // Gemini states

  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);

  const [isCorrecting, setIsCorrecting] = useState(false);

  const [catalogueError, setCatalogueError] = useState("");

  const [catalogueMessage, setCatalogueMessage] = useState("");

  const [activeDescription, setActiveDescription] =

    useState<"hindi" | "english">("hindi");

  // Product persistence states
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [savedProductId, setSavedProductId] = useState<string | null>(null);

  // Browser image preview

  useEffect(() => {

    if (!selectedFile) {

      setPreviewUrl(null);

      return;

    }

    const url = URL.createObjectURL(selectedFile);

    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);

  }, [selectedFile]);

  // Cleanup microphone on page exit

  useEffect(() => {

    return () => {

      recognitionRef.current?.abort();

      recognitionRef.current = null;

    };

  }, []);

  // Select and validate product image

  function handleFile(file?: File) {

    if (!file) return;

    if (isUploading || isProcessing || isCorrecting) return;

    setError("");

    setUploadMessage("");

    setUploadedImage(null);

    setPreviewMode("original");

    setVoiceText("");

    setInterimText("");

    setVoiceError("");

    setCatalogue(null);

    setCatalogueError("");

    setCatalogueMessage("");

    setRawTranscript("");
    setSavedProductId(null);
    setSaveError("");
    setSaveMessage("");

    if (!ALLOWED_TYPES.includes(file.type)) {

      setSelectedFile(null);

      setError("Please upload a JPG, PNG or WebP image.");

      return;

    }

    if (file.size > MAX_FILE_SIZE) {

      setSelectedFile(null);

      setError("Image size must be less than 5 MB.");

      return;

    }

    setSelectedFile(file);

  }

  // Remove selected image

  function removeImage() {

    if (isUploading || isProcessing || isCorrecting) return;

    setSelectedFile(null);

    setUploadedImage(null);

    setError("");

    setUploadMessage("");

    setPreviewMode("original");

    setVoiceText("");

    setInterimText("");

    setVoiceError("");

    setCatalogue(null);

    setCatalogueError("");

    setCatalogueMessage("");

    setRawTranscript("");
    setSavedProductId(null);
    setSaveError("");
    setSaveMessage("");

    setIsDragging(false);

    if (inputRef.current) {

      inputRef.current.value = "";

    }

  }

  // Open the native file picker only while image actions are idle.

  function openFilePicker() {

    if (isUploading || isProcessing || isCorrecting) return;

    inputRef.current?.click();

  }

  // Upload image

  async function uploadProductImage() {

    console.log("HunarSetu: Upload button clicked");

    if (!selectedFile) {

      setError("Please select an image.");

      return;

    }

    setIsUploading(true);

    setError("");

    setUploadMessage("Uploading your product image...");

    const formData = new FormData();

    formData.append("file", selectedFile);

    try {

      const response = await fetch(

        `${API_URL}/api/v1/images/upload`,

        {

          method: "POST",

          body: formData,

        }

      );

      const data = await readApiResponse(response);

      if (!response.ok) {

        throw new Error(

          data.detail || "Image upload failed."

        );

      }

      if (!data.image_id || !data.image_url) {

        throw new Error("Invalid upload response.");

      }

      setUploadedImage({

        imageId: data.image_id,

        originalUrl: getImageUrl(data.image_url),

      });

      setUploadMessage("Image successfully saved!");

      console.log("Image uploaded:", data.image_id);

    } catch (err) {

      console.error("Upload error:", err);

      setUploadMessage("");

      setError(

        err instanceof TypeError

          ? "Cannot connect to HunarSetu backend."

          : err instanceof Error

            ? err.message

            : "Unable to upload image."

      );

    } finally {

      setIsUploading(false);

    }

  }

  // Kaggle background removal through FastAPI

  async function removeBackground() {

    if (!uploadedImage || isProcessing) return;

    setIsProcessing(true);

    setError("");

    setUploadMessage("Sending image to Kaggle GPU...");

    try {

      const response = await fetch(

        `${API_URL}/api/v1/images/${uploadedImage.imageId}/remove-background`,

        { method: "POST" }

      );

      const data = await readApiResponse(response);

      if (!response.ok) {

        throw new Error(

          data.detail || "Background removal failed."

        );

      }

      if (!data.processed_image) {

        throw new Error("Processed image URL not returned.");

      }

      setUploadedImage((previous) =>

        previous

          ? {

              ...previous,

              processedUrl: getImageUrl(data.processed_image!),

            }

          : previous

      );

      setPreviewMode("enhanced");

      setUploadMessage("Background removed successfully!");

    } catch (err) {

      console.error("Background removal error:", err);

      setUploadMessage("");

      setError(

        err instanceof Error

          ? err.message

          : "Unable to process image."

      );

    } finally {

      setIsProcessing(false);

    }

  }

  // Start Hindi speech recognition

  function startVoiceRecording() {

    setVoiceError("");

    if (isListening) return;

    const speechWindow = window as SpeechWindow;

    const Recognition =

      speechWindow.SpeechRecognition ||

      speechWindow.webkitSpeechRecognition;

    if (!Recognition) {

      setVoiceError(

        "Speech recognition is not supported in this browser. Try Chrome or type manually."

      );

      return;

    }

    const recognition = new Recognition();

    recognition.lang = "hi-IN";

    recognition.continuous = true;

    recognition.interimResults = true;

    recognition.maxAlternatives = 1;

    setVoiceText("");

    setRawTranscript("");
    setSavedProductId(null);
    setSaveError("");
    setSaveMessage("");

    setInterimText("");

    setCatalogue(null);

    setCatalogueError("");

    setCatalogueMessage("");

    recognition.onresult = (event: SpeechEvent) => {

      let finalTranscript = "";

      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {

        const result = event.results[i];

        const transcript = result[0]?.transcript || "";

        if (result.isFinal) {

          finalTranscript += transcript;

        } else {

          interimTranscript += transcript;

        }

      }

      if (finalTranscript.trim()) {

        setVoiceText((previous) =>

          previous.trim()

            ? `${previous.trim()} ${finalTranscript.trim()}`

            : finalTranscript.trim()

        );

      }

      setInterimText(interimTranscript);

    };

    recognition.onerror = (event: SpeechErrorEvent) => {

      console.error("Speech recognition error:", event.error);

      const messages: Record<string, string> = {

        "not-allowed":

          "Microphone access denied. Allow microphone access in your browser.",

        "no-speech":

          "No speech detected. Please try again.",

        "audio-capture":

          "No microphone detected.",

        "network":

          "Speech service network error. Check your internet.",

        "service-not-allowed":

          "Speech recognition service unavailable.",

        "language-not-supported":

          "Hindi speech recognition is unavailable.",

        "aborted": "",

      };

      setVoiceError(

        messages[event.error] ||

        `Speech error: ${event.error}`

      );

      setIsListening(false);

      setInterimText("");

    };

    recognition.onend = () => {

      setIsListening(false);

      setInterimText("");

      recognitionRef.current = null;

    };

    recognitionRef.current = recognition;

    setIsListening(true);

    try {

      recognition.start();

    } catch (err) {

      console.error(err);

      setIsListening(false);

      setVoiceError("Unable to start microphone.");

      recognitionRef.current = null;

    }

  }

  // Stop recording

  function stopVoiceRecording() {

    recognitionRef.current?.stop();

    setIsListening(false);

  }

  // Clear transcript

  function clearVoiceText() {

    recognitionRef.current?.abort();

    recognitionRef.current = null;

    setIsListening(false);

    setVoiceText("");

    setRawTranscript("");
    setSavedProductId(null);
    setSaveError("");
    setSaveMessage("");

    setInterimText("");

    setVoiceError("");

    setCatalogue(null);

    setCatalogueError("");

    setCatalogueMessage("");

  }

  // Ask Gemini to correct the Hindi transcript and generate catalogue

  async function generateCatalogue() {

    if (!uploadedImage) {

      setCatalogueError("Upload a product image first.");

      return;

    }

    if (!voiceText.trim()) {

      setCatalogueError("Please provide a product description.");

      return;

    }

    if (isCorrecting || isListening) return;

    const transcriptToSubmit = voiceText.trim();

    setIsCorrecting(true);
    setSaveError("");
    setSaveMessage("");

    setCatalogueError("");

    setCatalogueMessage(

      "Gemini is analysing your photograph and Hindi description..."

    );

    setCatalogue(null);

    console.log("HunarSetu: Starting Gemini catalogue generation");

    try {

      const response = await fetch(

        `${API_URL}/api/v1/catalog/correct`,

        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({

            image_id: uploadedImage.imageId,

            transcript: transcriptToSubmit,

          }),

        }

      );

      const data = await readApiResponse(response);

      console.log("Gemini response:", data);

      if (!response.ok) {

        throw new Error(

          data.detail || "AI catalogue generation failed."

        );

      }

      if (!data.catalogue?.corrected_transcript_hi) {

        throw new Error("Gemini returned incomplete catalogue information.");

      }

      setCatalogue(data.catalogue);
      setRawTranscript(transcriptToSubmit);

      // Select the AI-corrected transcript for review

      setVoiceText(data.catalogue.corrected_transcript_hi);

      setActiveDescription("hindi");

      setCatalogueMessage(

        "AI catalogue generated successfully. Please review the information."

      );

    } catch (err) {

      console.error("Gemini catalogue error:", err);

      setCatalogueMessage("");

      setCatalogueError(

        err instanceof TypeError

          ? "Cannot connect to HunarSetu backend."

          : err instanceof Error

            ? err.message

            : "Unable to generate catalogue."

      );

    } finally {

      setIsCorrecting(false);

    }

  }

  // Update editable text fields and clear stale save feedback.
  function updateCatalogueText(field: EditableCatalogueTextField, value: string) {
    setCatalogue((previous) =>
      previous ? { ...previous, [field]: value } : previous
    );
    setSaveError("");
    setSaveMessage("");
  }

  function updateCatalogueList(field: "visible_colors" | "tags", value: string) {
    // Keep empty trailing entries while typing so commas remain editable.
    const items = value.split(",").map((item) => item.trim());

    setCatalogue((previous) =>
      previous ? { ...previous, [field]: items } : previous
    );
    setSaveError("");
    setSaveMessage("");
  }

  // Keep the transcript box and catalogue transcript in sync.
  function updateHindiDescription(value: string) {
    setVoiceText(value);
    updateCatalogueText("corrected_transcript_hi", value);
  }

  // Save the reviewed catalogue as a draft. Subsequent saves update that record.
  async function saveProduct() {
    if (!uploadedImage || !catalogue) {
      setSaveError("Generate a catalogue and upload its product image first.");
      return;
    }

    if (
      !catalogue.product_title_hi.trim() ||
      !catalogue.product_title_en.trim() ||
      !catalogue.category.trim()
    ) {
      setSaveError("Hindi title, English title and category are required.");
      return;
    }

    setIsSavingProduct(true);
    setSaveError("");
    setSaveMessage("");

    const createPayload = {
      image_id: uploadedImage.imageId,
      product_title_hi: catalogue.product_title_hi.trim(),
      product_title_en: catalogue.product_title_en.trim(),
      category: catalogue.category.trim(),
      material: catalogue.material?.trim() || null,
      shape: catalogue.shape?.trim() || null,
      dimensions: catalogue.dimensions?.trim() || null,
      manufacturing_time: catalogue.manufacturing_time?.trim() || null,
      apparent_use: catalogue.apparent_use?.trim() || null,
      visible_colors: catalogue.visible_colors.filter(Boolean),
      visible_design: catalogue.visible_design,
      description_hi: catalogue.description_hi,
      description_en: catalogue.description_en,
      raw_transcript: rawTranscript || voiceText.trim(),
      corrected_transcript_hi: catalogue.corrected_transcript_hi,
      corrections: catalogue.corrections,
      needs_confirmation: catalogue.needs_confirmation,
      tags: catalogue.tags.filter(Boolean),
      status: "draft" as const,
    };

    const isUpdate = Boolean(savedProductId);
    const endpoint = savedProductId
      ? `${API_URL}/api/v1/products/${savedProductId}`
      : `${API_URL}/api/v1/products`;

    // ProductUpdateRequest does not accept image_id or raw_transcript.
    const requestBody = savedProductId
      ? (({ image_id: _imageId, raw_transcript: _rawTranscript, ...updates }) => updates)(createPayload)
      : createPayload;

    try {
      const response = await fetch(endpoint, {
        method: isUpdate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const data = await readApiResponse(response);

      if (!response.ok) {
        throw new Error(data.detail || "Could not save your product.");
      }

      const productId = data.product?.id || savedProductId;
      if (!productId) {
        throw new Error("The server saved the product but did not return its ID.");
      }

      setSavedProductId(productId);
      setSaveMessage(
        isUpdate
          ? "Your product changes have been saved."
          : "Your product has been saved as a draft in HunarSetu."
      );
    } catch (err) {
      console.error("Product save error:", err);
      setSaveError(
        err instanceof TypeError
          ? "Cannot connect to HunarSetu backend."
          : err instanceof Error
            ? err.message
            : "Unable to save product."
      );
    } finally {
      setIsSavingProduct(false);
    }
  }

  const activeImage =

    previewMode === "enhanced" && uploadedImage?.processedUrl

      ? uploadedImage.processedUrl

      : uploadedImage?.originalUrl || previewUrl;

  const editableAttributeFields: Array<{
    field: EditableCatalogueTextField;
    label: string;
    placeholder?: string;
  }> = [
    { field: "product_title_hi", label: "Product name (Hindi)" },
    { field: "product_title_en", label: "Product name (English)" },
    { field: "category", label: "Category" },
    { field: "material", label: "Material", placeholder: "Confirm with artisan if unknown" },
    { field: "shape", label: "Shape" },
    { field: "dimensions", label: "Dimensions", placeholder: "Enter only when confirmed" },
    { field: "manufacturing_time", label: "Manufacturing time", placeholder: "Enter only when confirmed" },
    { field: "apparent_use", label: "Intended use" },
  ];

  return (

    <main className="min-h-screen bg-[#F7F6F1] px-5 py-8 sm:px-10">

      <div className="mx-auto max-w-5xl">

        {/* Header */}

        <Link

          href="/artisan/dashboard"

          className="inline-flex items-center gap-2 text-sm font-medium text-[#285C49] hover:underline"

        >

          <ArrowLeft size={18} />

          Back to Dashboard

        </Link>

        <div className="mt-10">

          <div className="flex items-center gap-2 text-sm font-semibold text-[#A66B4D]">

            <Sparkles size={17} />

            HUNARSETU AI STUDIO

          </div>

          <h1 className="mt-4 text-3xl font-bold text-[#285C49] sm:text-4xl">

            Create a new product

          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-500">

            Transform your handmade creation into a professional digital catalogue.

          </p>

        </div>

        {/* Progress */}

        <div className="mt-8 flex flex-wrap items-center gap-3 text-xs font-medium">

          <span className="rounded-full bg-[#285C49] px-4 py-2 text-white">

            01. Product image

          </span>

          <span className="rounded-full bg-[#EAF1EB] px-3 py-2 text-[#285C49]">

            02. Voice description

          </span>

          <span className="text-gray-400">03. AI catalogue</span>

          <span className="text-gray-400">04. Pricing</span>

        </div>

        {/* IMAGE STUDIO */}

        <div className="mt-8 grid gap-6 lg:grid-cols-3">

          <section className="lg:col-span-2">

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6 shadow-sm sm:p-8">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF1EB] text-[#285C49]">

                  <Camera size={23} />

                </div>

                <div>

                  <h2 className="font-bold">Product photograph</h2>

                  <p className="text-xs text-gray-400">

                    Upload or capture your product

                  </p>

                </div>

              </div>

              <input

                ref={inputRef}
                id="product-image"

                type="file"

                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose product image"
                disabled={isUploading || isProcessing || isCorrecting}

                className="sr-only"

                onChange={(event) => {

                  const file = event.currentTarget.files?.[0];

                  // Reset after capturing the File so the same image can be selected again.

                  event.currentTarget.value = "";

                  if (file) handleFile(file);

                }}

              />

              {!previewUrl ? (

                <label

                  htmlFor="product-image"

                  onDragEnter={(event) => {
                    event.preventDefault();
                    if (!isUploading && !isProcessing && !isCorrecting) {
                      setIsDragging(true);
                    }
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                  }}

                  onDrop={(event) => {

                    event.preventDefault();

                    setIsDragging(false);

                    if (!isUploading && !isProcessing && !isCorrecting) {

                      handleFile(event.dataTransfer.files?.[0]);

                    }

                  }}

                  className={`mt-7 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-14 text-center transition-colors ${
                    isDragging
                      ? "border-[#285C49] bg-[#EAF1EB]"
                      : "border-[#D8DED4] bg-[#FAFAF7] hover:border-[#285C49]"
                  }`}

                >

                  <Upload size={32} className="text-[#285C49]" />

                  <h3 className="mt-5 font-semibold">

                    Drop your product image here

                  </h3>

                  <p className="mt-2 text-sm text-gray-400">

                    or click to browse your files

                  </p>

                  <span className="mt-6 rounded-xl bg-[#285C49] px-6 py-3 text-sm font-semibold text-white">

                    Choose Image

                  </span>

                  <p className="mt-5 text-xs text-gray-400">

                    JPG, PNG or WebP · Maximum size 5 MB

                  </p>

                </label>

              ) : (

                <div className="mt-7">

                  {/* Image mode */}

                  <div className="mb-4 flex flex-wrap items-center gap-2">

                    <button

                      type="button"

                      onClick={() => setPreviewMode("original")}

                      className={`rounded-lg px-4 py-2 text-xs font-semibold ${

                        previewMode === "original"

                          ? "bg-[#285C49] text-white"

                          : "bg-[#F1F1EB] text-gray-600"

                      }`}

                    >

                      Original

                    </button>

                    <button

                      type="button"

                      disabled={!uploadedImage?.processedUrl}

                      onClick={() => setPreviewMode("enhanced")}

                      className={`rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-40 ${

                        previewMode === "enhanced"

                          ? "bg-[#285C49] text-white"

                          : "bg-[#F1F1EB] text-gray-600"

                      }`}

                    >

                      Enhanced

                    </button>

                  </div>

                  {/* Image preview */}

                  <div className="relative overflow-hidden rounded-2xl bg-[#F2F0E9]">

                    <div className="relative aspect-[4/3] w-full">

                      {activeImage && (

                        <Image

                          src={activeImage}

                          alt="Product preview"

                          fill

                          unoptimized

                          className="object-contain"

                        />

                      )}

                    </div>

                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-[#285C49]">

                      {previewMode === "enhanced"

                        ? "AI enhanced image"

                        : "Original image"}

                    </span>

                  </div>

                  {/* File info */}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

                    <div className="flex min-w-0 items-center gap-3">

                      <FileImage size={22} className="text-[#285C49]" />

                      <div className="min-w-0">

                        <p className="truncate text-sm font-semibold">

                          {selectedFile?.name}

                        </p>

                        <p className="text-xs text-gray-400">

                          {selectedFile

                            ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB`

                            : ""}

                        </p>

                      </div>

                    </div>

                    <div className="flex gap-2">

                      <button

                        type="button"

                        disabled={isUploading || isProcessing || isCorrecting}

                        onClick={openFilePicker}

                        className="rounded-xl border border-[#DCE6DC] px-4 py-2 text-xs font-semibold text-[#285C49] disabled:opacity-50"

                      >

                        Replace

                      </button>

                      <button

                        type="button"

                        disabled={isUploading || isProcessing || isCorrecting}

                        onClick={removeImage}

                        className="rounded-xl border border-red-100 px-4 py-2 text-xs font-semibold text-red-600 disabled:opacity-50"

                      >

                        Remove

                      </button>

                    </div>

                  </div>

                  {/* Upload */}

                  {!uploadedImage ? (

                    <button

                      type="button"

                      onClick={uploadProductImage}

                      disabled={!selectedFile || isUploading || isProcessing || isCorrecting}

                      className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#285C49] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"

                    >

                      {isUploading ? (

                        <RefreshCw size={17} className="animate-spin" />

                      ) : (

                        <Upload size={17} />

                      )}

                      {isUploading ? "Uploading image..." : "Upload to HunarSetu"}

                    </button>

                  ) : (

                    <div className="mt-5 rounded-xl bg-[#EAF1EB] p-4">

                      <p className="flex items-center gap-2 text-sm font-semibold text-[#285C49]">

                        <CheckCircle2 size={18} />

                        Original image saved

                      </p>

                      <p className="mt-2 break-all text-xs text-gray-500">

                        Image ID: {uploadedImage.imageId}

                      </p>

                    </div>

                  )}

                  {/* Kaggle AI */}

                  {uploadedImage && (

                    <button

                      type="button"

                      onClick={removeBackground}

                      disabled={isProcessing || !!uploadedImage.processedUrl}

                      className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#285C49] px-5 py-3 text-sm font-semibold text-[#285C49] disabled:opacity-60"

                    >

                      {isProcessing ? (

                        <>

                          <RefreshCw size={17} className="animate-spin" />

                          Processing with Kaggle GPU...

                        </>

                      ) : uploadedImage.processedUrl ? (

                        <>

                          <CheckCircle2 size={17} />

                          Background removed successfully

                        </>

                      ) : (

                        <>

                          <WandSparkles size={17} />

                          Remove Background with AI

                        </>

                      )}

                    </button>

                  )}

                </div>

              )}

              {uploadMessage && (

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#EAF1EB] p-4 text-sm text-[#285C49]">

                  {(isUploading || isProcessing) && (

                    <RefreshCw size={17} className="animate-spin" />

                  )}

                  {!(isUploading || isProcessing) && (

                    <CheckCircle2 size={17} />

                  )}

                  {uploadMessage}

                </div>

              )}

              {error && (

                <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

                  {error}

                </div>

              )}

            </div>

          </section>

          {/* Right panel */}

          <aside className="space-y-5">

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">

              <Sparkles size={25} className="text-[#A66B4D]" />

              <h3 className="mt-5 font-bold">AI Image Studio</h3>

              <p className="mt-2 text-sm leading-6 text-gray-500">

                Prepare product photographs for professional catalogues.

              </p>

              <div className="mt-5 space-y-3 text-xs text-gray-600">

                <p className="flex items-center gap-2">

                  <CheckCircle2 size={15} className="text-[#285C49]" />

                  Background removal

                </p>

                <p className="flex items-center gap-2">

                  <CheckCircle2 size={15} className="text-[#285C49]" />

                  Lighting correction

                </p>

                <p className="flex items-center gap-2">

                  <CheckCircle2 size={15} className="text-[#285C49]" />

                  Image formatting

                </p>

              </div>

            </div>

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">

              <Mic size={25} className="text-[#285C49]" />

              <h3 className="mt-5 font-bold">Voice cataloguing</h3>

              <p className="mt-2 text-sm leading-6 text-gray-500">

                Describe your product naturally in Hindi instead of filling out complicated forms.

              </p>

              <div className="mt-4 flex items-center gap-2 text-xs text-gray-400">

                <Languages size={15} />

                Hindi and English

              </div>

            </div>

          </aside>

        </div>

        {/* VOICE ASSISTANT */}

        <section className="mt-8 rounded-2xl border border-[#E5E4DC] bg-white p-6 shadow-sm sm:p-8">

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

            <div>

              <div className="flex items-center gap-2 text-sm font-semibold text-[#A66B4D]">

                <AudioLines size={18} />

                HUNARSETU VOICE ASSISTANT

              </div>

              <h2 className="mt-3 text-xl font-bold text-[#285C49] sm:text-2xl">

                Describe your product in Hindi

              </h2>

              <p className="mt-2 text-sm leading-6 text-gray-500">

                Speak naturally about the material, colour, size and special features.

              </p>

            </div>

            {isListening && (

              <span className="flex items-center gap-2 self-start rounded-full bg-red-50 px-4 py-2 text-xs font-semibold text-red-600">

                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />

                Recording

              </span>

            )}

          </div>

          {!uploadedImage && (

            <div className="mt-5 rounded-xl bg-[#F7F6F1] p-4 text-sm text-gray-500">

              Upload and save a product image above to begin voice cataloguing.

            </div>

          )}

          {/* Recording panel */}

          <div className="mt-7 flex flex-col items-center rounded-2xl bg-[#F7F6F1] px-5 py-8">

            <div className={`flex h-24 w-24 items-center justify-center rounded-full transition ${

              isListening

                ? "bg-red-100 text-red-600 ring-8 ring-red-50"

                : "bg-[#EAF1EB] text-[#285C49]"

            }`}>

              {isListening ? (

                <AudioLines size={40} />

              ) : (

                <Mic size={40} />

              )}

            </div>

            <h3 className="mt-5 font-bold text-[#292E2A]">

              {isListening

                ? "आपकी आवाज़ सुनी जा रही है..."

                : "अपना उत्पाद बताना शुरू करें"}

            </h3>

            <p className="mt-2 text-center text-xs text-gray-500">

              {isListening

                ? "Speak clearly and press Stop when finished."

                : "Allow microphone access when your browser asks."}

            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">

              {!isListening ? (

                <button

                  type="button"

                  onClick={startVoiceRecording}

                  disabled={!uploadedImage || isUploading || isProcessing || isCorrecting}

                  className="flex items-center gap-2 rounded-xl bg-[#285C49] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E4939] disabled:opacity-50"

                >

                  <Mic size={18} />

                  {voiceText ? "Record Again" : "Start Recording"}

                </button>

              ) : (

                <button

                  type="button"

                  onClick={stopVoiceRecording}

                  className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700"

                >

                  <MicOff size={18} />

                  Stop Recording

                </button>

              )}

              {voiceText && !isListening && (

                <button

                  type="button"

                  onClick={clearVoiceText}

                  disabled={isCorrecting}

                  className="flex items-center gap-2 rounded-xl border border-red-200 px-5 py-3 text-sm font-semibold text-red-600"

                >

                  <Trash2 size={16} />

                  Clear

                </button>

              )}

            </div>

          </div>

          {/* Interim speech */}

          {interimText && (

            <div className="mt-5 rounded-xl bg-[#F8EDE5] p-4 text-sm text-[#A66B4D]">

              <strong>Recognizing:</strong> {interimText}

            </div>

          )}

          {/* Original transcript */}

          <div className="mt-7">

            <div className="mb-3 flex items-center justify-between gap-2">

              <label htmlFor="raw-transcript" className="text-sm font-bold">

                Original transcription

              </label>

              <span className="text-xs text-gray-400">

                Raw Hindi speech

              </span>

            </div>

            <textarea

              id="raw-transcript"

              value={voiceText}

              onChange={(event) => {

                setVoiceText(event.target.value);

                setCatalogue(null);

                setCatalogueError("");

                setCatalogueMessage("");

              }}

              disabled={isListening || isCorrecting}

              placeholder="आपकी आवाज़ से प्राप्त टेक्स्ट यहाँ दिखाई देगा..."

              rows={5}

              className="w-full resize-y rounded-xl border border-[#E5E4DC] bg-[#FAFAF7] p-4 text-sm leading-7 outline-none focus:border-[#285C49] disabled:opacity-70"

            />

            <div className="mt-2 text-right text-xs text-gray-400">

              {voiceText.length} characters

            </div>

          </div>

          {voiceError && (

            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

              {voiceError}

            </div>

          )}

          {/* Gemini action */}

          <div className="mt-6 rounded-2xl bg-[#285C49] p-5 text-white sm:p-6">

            <div className="flex items-start gap-3">

              <BrainCircuit size={26} className="mt-1 shrink-0" />

              <div>

                <h3 className="font-bold">

                  Improve with Gemini AI

                </h3>

                <p className="mt-2 text-sm leading-6 text-white/75">

                  Gemini will compare your Hindi transcription with the product photograph,

                  correct recognition mistakes and generate a professional bilingual catalogue.

                </p>

              </div>

            </div>

            <button

              type="button"

              onClick={generateCatalogue}

              disabled={!uploadedImage || !voiceText.trim() || isListening || isCorrecting}

              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F7F2E9] px-5 py-3 text-sm font-bold text-[#285C49] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"

            >

              {isCorrecting ? (

                <>

                  <RefreshCw size={18} className="animate-spin" />

                  Analysing with Gemini...

                </>

              ) : (

                <>

                  <Sparkles size={18} />

                  Correct transcript and generate catalogue

                </>

              )}

            </button>

            {catalogueMessage && (

              <p className="mt-3 text-center text-xs text-white/80">

                {catalogueMessage}

              </p>

            )}

          </div>

          {catalogueError && (

            <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

              {catalogueError}

            </div>

          )}

        </section>

        {/* GEMINI RESULTS */}

        {catalogue && (

          <section className="mt-8 space-y-6 text-[#292E2A]">

            {/* Result heading */}

            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">

              <div>

                <div className="flex items-center gap-2 text-sm font-semibold text-[#285C49]">

                  <Sparkles size={18} />

                  GEMINI AI RESULTS

                </div>

                <h2 className="mt-2 text-2xl font-bold">

                  Your product catalogue

                </h2>

                <p className="mt-1 text-sm text-gray-500">

                  Review and correct the AI-generated details before publishing.

                </p>

              </div>

              <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#EAF1EB] px-4 py-2 text-xs font-semibold text-[#285C49]">

                <CheckCircle2 size={15} />

                AI analysis completed

              </span>

            </div>

            {/* Corrections */}

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6" style={{ color: "#1F2D25" }}>

              <div className="flex items-center gap-2">

                <BrainCircuit size={21} className="text-[#285C49]" />

                <h3 className="font-bold" style={{ color: "#285C49" }}>Speech recognition corrections</h3>

              </div>

              <p className="mt-2 text-xs text-gray-500">

                These are the meaningful corrections identified by Gemini.

              </p>

              {catalogue.corrections.length > 0 ? (

                <div className="mt-5 space-y-3">

                  {catalogue.corrections.map((item, index) => (

                    <div

                      key={index}

                      className="rounded-xl bg-[#F7F6F1] p-4"

                    >

                      <div className="grid gap-3 sm:grid-cols-2">

                        <div>

                          <p className="text-xs text-gray-400">

                            Recognized

                          </p>

                          <p className="mt-1 text-sm text-red-600 line-through">

                            {item.recognized_text}

                          </p>

                        </div>

                        <div>

                          <p className="text-xs text-gray-400">

                            Corrected

                          </p>

                          <p className="mt-1 text-sm font-semibold text-[#285C49]">

                            {item.corrected_text}

                          </p>

                        </div>

                      </div>

                      <p className="mt-3 text-xs leading-5 text-gray-500">

                        {item.reason}

                      </p>

                    </div>

                  ))}

                </div>

              ) : (

                <p className="mt-4 rounded-xl bg-[#F7F6F1] p-4 text-sm text-gray-600">

                  No significant speech corrections were needed.

                </p>

              )}

            </div>

            {/* Corrected transcript */}

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">

              <div className="flex items-center justify-between gap-3">

                <h3 className="font-bold">

                  Corrected Hindi transcription

                </h3>

                <badge className="bg-[#EAF1EB] text-[#285C49]">

                  Editable

                </badge>

              </div>

              <textarea

                value={catalogue.corrected_transcript_hi}

                onChange={(event) =>

                  updateHindiDescription(event.target.value)

                }

                rows={6}

                className="mt-5 w-full rounded-xl border border-[#E5E4DC] bg-[#FAFAF7] p-4 text-sm leading-7 outline-none focus:border-[#285C49]"

              />

              <p className="mt-2 text-xs text-gray-400">

                Edit the corrected transcription before using it in your catalogue.

              </p>

            </div>

            {/* Editable product details */}
            <div
              className="rounded-2xl border border-[#E5E4DC] bg-white p-6"
              style={{ color: "#1F2D25", opacity: 1 }}
            >
              <div className="flex items-center gap-2">
                <FileImage size={21} className="text-[#285C49]" />
                <div>
                  <h3 className="font-bold" style={{ color: "#285C49" }}>
                    Product details — editable
                  </h3>
                  <p className="mt-1 text-xs text-[#68756D]">
                    Review and correct these fields before saving your product.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {editableAttributeFields.map(({ field, label, placeholder }) => (
                  <label key={field} className="block rounded-xl bg-[#F7F6F1] p-4">
                    <span className="mb-2 block text-xs font-medium" style={{ color: "#53645A" }}>
                      {label}
                    </span>
                    <input
                      value={catalogue[field] ?? ""}
                      onChange={(event) => updateCatalogueText(field, event.target.value)}
                      placeholder={placeholder || `Enter ${label.toLowerCase()}`}
                      className="w-full rounded-lg border border-[#E2E3DA] bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[#285C49]"
                      style={{ color: "#1F2D25" }}
                    />
                  </label>
                ))}

                <label className="block rounded-xl bg-[#F7F6F1] p-4 sm:col-span-2">
                  <span className="mb-2 block text-xs font-medium" style={{ color: "#53645A" }}>
                    Visible colours (separate with commas)
                  </span>
                  <input
                    value={catalogue.visible_colors.join(", ")}
                    onChange={(event) => updateCatalogueList("visible_colors", event.target.value)}
                    placeholder="Red, Yellow, Green"
                    className="w-full rounded-lg border border-[#E2E3DA] bg-white px-3 py-2 text-sm outline-none focus:border-[#285C49]"
                    style={{ color: "#1F2D25" }}
                  />
                </label>

                <label className="block rounded-xl bg-[#F7F6F1] p-4 sm:col-span-2">
                  <span className="mb-2 block text-xs font-medium" style={{ color: "#53645A" }}>
                    Visible design and artwork
                  </span>
                  <textarea
                    value={catalogue.visible_design}
                    onChange={(event) => updateCatalogueText("visible_design", event.target.value)}
                    rows={3}
                    className="w-full resize-y rounded-lg border border-[#E2E3DA] bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-[#285C49]"
                    style={{ color: "#1F2D25" }}
                  />
                </label>
              </div>
            </div>

            {/* Confirmation checklist */}

            <div className="rounded-2xl border border-[#E8D9C5] bg-[#FFF9EF] p-6">

              <div className="flex items-start gap-3">

                <AlertCircle size={22} className="mt-1 shrink-0 text-[#A66B4D]" />

                <div>

                  <h3 className="font-bold text-[#704E32]">

                    Information that needs artisan confirmation

                  </h3>

                  <p className="mt-2 text-sm leading-6 text-[#856B52]">

                    The AI cannot reliably determine these details from the photograph alone.

                  </p>

                </div>

              </div>

              {catalogue.needs_confirmation.length > 0 ? (

                <div className="mt-5 space-y-3">

                  {catalogue.needs_confirmation.map((item, index) => (

                    <div key={index} className="flex items-center gap-3">

                      <input

                        id={`confirm-${index}`}

                        type="checkbox"

                        className="h-4 w-4 accent-[#285C49]"

                      />

                      <label

                        htmlFor={`confirm-${index}`}

                        className="text-sm text-[#704E32]"

                      >

                        {item}

                      </label>

                    </div>

                  ))}

                </div>

              ) : (

                <p className="mt-4 text-sm text-[#704E32]">

                  No missing details were identified. Please verify all information.

                </p>

              )}

            </div>

            {/* Editable search tags */}
            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">
              <h3 className="font-bold">Product search tags</h3>
              <p className="mt-1 text-xs text-[#68756D]">
                Separate tags with commas.
              </p>
              <input
                value={catalogue.tags.join(", ")}
                onChange={(event) => updateCatalogueList("tags", event.target.value)}
                className="mt-4 w-full rounded-xl border border-[#E2E3DA] bg-[#FAFAF7] px-4 py-3 text-sm outline-none focus:border-[#285C49]"
                style={{ color: "#1F2D25" }}
                placeholder="handmade, jute, traditional craft"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {catalogue.tags.filter(Boolean).map((tag, index) => (
                  <span
                    key={`${tag}-${index}`}
                    className="rounded-full bg-[#EAF1EB] px-3 py-1.5 text-xs font-semibold text-[#285C49]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            {/* Bilingual descriptions */}

            <div className="rounded-2xl border border-[#E5E4DC] bg-white p-6">

              <div className="flex items-center gap-3">

                <Languages className="text-[#285C49]" size={23} />

                <h3 className="font-bold">AI-generated descriptions</h3>

              </div>

              <div className="mt-5 flex gap-2">

                <button

                  type="button"

                  onClick={() => setActiveDescription("hindi")}

                  className={`rounded-lg px-5 py-2 text-sm font-semibold ${

                    activeDescription === "hindi"

                      ? "bg-[#285C49] text-white"

                      : "bg-[#F1F1EB] text-gray-600"

                  }`}

                >

                  हिन्दी

                </button>

                <button

                  type="button"

                  onClick={() => setActiveDescription("english")}

                  className={`rounded-lg px-5 py-2 text-sm font-semibold ${

                    activeDescription === "english"

                      ? "bg-[#285C49] text-white"

                      : "bg-[#F1F1EB] text-gray-600"

                  }`}

                >

                  English

                </button>

              </div>

              <div className="mt-5 rounded-xl bg-[#F7F6F1] p-5">

                <p className="mb-3 text-sm font-bold">

                  {activeDescription === "hindi"

                    ? catalogue.product_title_hi

                    : catalogue.product_title_en}

                </p>

                {activeDescription === "hindi" ? (

                  <textarea

                    value={catalogue.description_hi}

                    onChange={(event) =>
                      updateCatalogueText("description_hi", event.target.value)
                    }

                    rows={5}

                    className="w-full resize-y bg-transparent text-sm leading-7 outline-none"

                  />

                ) : (

                  <textarea

                    value={catalogue.description_en}

                    onChange={(event) =>
                      updateCatalogueText("description_en", event.target.value)
                    }

                    rows={5}

                    className="w-full resize-y bg-transparent text-sm leading-7 outline-none"

                  />

                )}

              </div>

            </div>

            {/* Review notice */}

            <div className="flex items-start gap-3 rounded-xl bg-[#EAF1EB] p-5 text-sm text-[#285C49]">

              <ClipboardCheck size={22} className="shrink-0" />

              <div>

                <p className="font-bold">Review before publishing</p>

                <p className="mt-1 text-xs leading-5">

                  AI-generated information is a draft. Verify the material,

                  dimensions and other claims with the artisan before publishing.

                </p>

              </div>

            </div>


            {/* Save reviewed catalogue to Supabase through FastAPI */}
            <div className="rounded-2xl border border-[#DCE6DC] bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#285C49]">Save your product</h3>
                  <p className="mt-1 text-sm text-[#68756D]">
                    Save this reviewed catalogue as a draft in your HunarSetu product list.
                  </p>
                </div>
                {savedProductId && (
                  <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#EAF1EB] px-3 py-1.5 text-xs font-semibold text-[#285C49]">
                    <CheckCircle2 size={14} /> Saved to database
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={saveProduct}
                disabled={isSavingProduct || isCorrecting || !uploadedImage}
                className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#285C49] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1E4939] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingProduct ? (
                  <>
                    <RefreshCw size={17} className="animate-spin" />
                    Saving product...
                  </>
                ) : savedProductId ? (
                  <>
                    <Save size={17} />
                    Save changes
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    Save product as draft
                  </>
                )}
              </button>

              {saveMessage && (
                <div className="mt-4 rounded-xl bg-[#EAF1EB] p-4 text-sm text-[#285C49]" role="status">
                  <p className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 size={17} /> {saveMessage}
                  </p>
                  {savedProductId && (
                    <p className="mt-2 break-all text-xs text-[#53645A]">
                      Product ID: {savedProductId}
                    </p>
                  )}
                </div>
              )}

              {saveError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
                  {saveError}
                </div>
              )}
            </div>

          </section>

        )}

        <footer className="mt-12 border-t border-[#E5E4DC] py-6 text-center text-xs text-gray-400">

          HunarSetu · Your Craft. Your Identity. Your Market.

        </footer>

      </div>

    </main>

  );

}
