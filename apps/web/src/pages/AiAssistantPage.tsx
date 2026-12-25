import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Camera,
  Check,
  MapPin,
  Mic,
  MicOff,
  Plus,
  Send,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Truck,
} from "lucide-react";
import type {
  AssistantQuickAction,
  CatalogPreviewItem,
} from "@rais/shared";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useDelivery } from "../context/DeliveryContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import { formatPaiseToInr, sendAssistantChat } from "../lib/api";
import { triggerHapticTap } from "../lib/haptics";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  imagePreviewUrl?: string;
  items?: CatalogPreviewItem[];
  quickActions?: AssistantQuickAction[];
  pincodeEvaluated?: string | null;
  frozenEligible?: boolean | null;
  aiPowered?: boolean;
}

function analyzeImagePromptHint(fileName: string, canvasRgb: [number, number, number]): string {
  const cleanName = fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").toLowerCase();
  const knownTerms = ["pizza", "burger", "fries", "momo", "cup", "box", "butter", "cheese", "nugget", "container", "sauce"];
  const hit = knownTerms.find((k) => cleanName.includes(k));
  if (hit) {
    return `Find products matching "${hit}" from uploaded photo`;
  }
  const [r, g, b] = canvasRgb;
  if (r > 150 && g > 110 && b < 95) {
    return "Show golden fries, nuggets, and kraft packaging boxes";
  }
  if (r > 150 && g < 100 && b < 100) {
    return "Find sauces, ketchups, and pizza supplies";
  }
  if (b >= r && b >= g) {
    return "Show frozen food items";
  }
  return "Show packaging boxes and containers";
}

const QUICK_PROMPTS = [
  "I need food packaging for my restaurant",
  "Find chicken momos",
  "Show products under ₹500",
  "What packaging is suitable for burgers?",
  "Find French fries & nuggets",
  "Repeat my previous order",
];

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export function AiAssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { activeDelivery, setPinModalOpen } = useDelivery();
  const { addToCart, openDrawer } = useCart();
  const { t, language } = useThemeLanguage();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hello! I am the RAIS Shopping Companion. Tell me what you run (cafe, QSR, bakery, or home pantry), a budget like under ₹500, or ask to check frozen delivery for your PIN.",
      quickActions: [
        { label: "Browse All Packaging", to: "/catalog?fulfilment=NATIONAL_PACKAGING" },
        { label: "Browse 50 km Frozen", to: "/catalog?fulfilment=LOCAL_FROZEN" },
      ],
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [sessionKey] = useState(() => `chat-${Date.now()}`);
  const endRef = useRef<HTMLDivElement>(null);
  const initialQueryRan = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  const sendPrompt = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || sending) return;

      triggerHapticTap("light");
      setVoiceNote(null);
      setInput("");
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: clean,
      };
      setMessages((prev) => [...prev, userMsg]);
      setSending(true);

      try {
        const res = await sendAssistantChat({
          message: clean,
          pincode: activeDelivery?.pincode ?? null,
          sessionKey,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: res.reply,
            items: res.items,
            quickActions: res.quickActions,
            pincodeEvaluated: res.pincodeEvaluated,
            frozenEligible: res.frozenEligible,
            aiPowered: res.aiPowered,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            text:
              err instanceof Error
                ? err.message
                : "Could not reach RAIS catalog assistant. Please retry.",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [activeDelivery?.pincode, sending, sessionKey],
  );

  useEffect(() => {
    const q = searchParams.get("q")?.trim();
    if (q && !initialQueryRan.current) {
      initialQueryRan.current = true;
      setSearchParams(new URLSearchParams(), { replace: true });
      void sendPrompt(q);
    }
  }, [searchParams, setSearchParams, sendPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleVoiceInput = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote(
        "Voice recognition is not supported in this browser view. Type your request below instead.",
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === "te" ? "te-IN" : language === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    setVoiceNote(null);

    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? "";
      setListening(false);
      if (spoken.trim()) {
        setInput(spoken.trim());
        void sendPrompt(spoken.trim());
      }
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceNote("Could not capture audio. Please type your request.");
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.start();
  };

  const handleVisualSnap = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    triggerHapticTap("medium");

    const previewUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let avgRgb: [number, number, number] = [180, 140, 90];
      try {
        const cvs = document.createElement("canvas");
        cvs.width = 24;
        cvs.height = 24;
        const ctx = cvs.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, 24, 24);
          const data = ctx.getImageData(0, 0, 24, 24).data;
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          const pixels = data.length / 4;
          for (let i = 0; i < data.length; i += 4) {
            rSum += data[i] ?? 0;
            gSum += data[i + 1] ?? 0;
            bSum += data[i + 2] ?? 0;
          }
          if (pixels > 0) {
            avgRgb = [Math.round(rSum / pixels), Math.round(gSum / pixels), Math.round(bSum / pixels)];
          }
        }
      } catch {
        // fallback cleanly
      }
      const queryHint = analyzeImagePromptHint(file.name, avgRgb);
      setMessages((prev) => [
        ...prev,
        {
          id: `vis-${Date.now()}`,
          role: "user",
          text: `Visual Scan: ${queryHint}`,
          imagePreviewUrl: previewUrl,
        },
      ]);
      void sendPrompt(queryHint);
    };
    img.onerror = () => {
      const queryHint = analyzeImagePromptHint(file.name, [180, 140, 90]);
      void sendPrompt(queryHint);
    };
    img.src = previewUrl;
  };

  const handleAddProduct = async (item: CatalogPreviewItem) => {
    triggerHapticTap("medium");
    try {
      await addToCart(item.id, Math.max(1, item.minOrderQty || 1), false);
      setAddedId(item.id);
      window.setTimeout(() => setAddedId(null), 1600);
    } catch {
      // handled in CartContext
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-3.5 py-5 sm:px-6 sm:py-8 space-y-5">
      {/* Assistant Neural Console Header Banner with Animated Harmonic Orb */}
      <section className="nexus-dot-grid rounded-[24px] border border-white/10 bg-[#05070C] p-5 text-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <motion.span
                animate={{
                  scale: sending || listening ? [1, 1.32, 1] : [1, 1.12, 1],
                  opacity: sending || listening ? [0.45, 0.9, 0.45] : [0.22, 0.45, 0.22],
                }}
                transition={{
                  duration: sending || listening ? 1.1 : 3.2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute inset-0 rounded-full bg-[#38BDF8]/30 blur-xs"
              />
              <motion.span
                animate={{ rotate: sending || listening ? 360 : 0 }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F3CA52]/30 via-[#0C1426] to-[#38BDF8]/25 text-[#E5B842] ring-1 ring-[#E5B842]/55"
              >
                <Sparkles className="h-5 w-5" />
              </motion.span>
            </div>
            <div>
              <div className="font-mono-tech flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-widest text-[#38BDF8]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
                LIVE D1 GROUNDED · NEURAL CATALOG
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                {t.aiWelcomeTitle}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-slate-100 hover:border-[#E5B842] cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-[#E5B842]" />
            {activeDelivery?.pincode
              ? `PIN ${activeDelivery.pincode} · ${activeDelivery.frozen.eligible ? "FROZEN OK" : "PKG ONLY"}`
              : "SET PIN"}
          </button>
        </div>

        {/* Suggested Prompts */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => void sendPrompt(q)}
              className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#E5B842] hover:text-[#E5B842] transition cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Thread */}
      <section className="space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-full sm:max-w-[88%] rounded-2xl p-4 sm:p-5 ${
                msg.role === "user"
                  ? "bg-[#070A11] text-white"
                  : "border border-black/5 bg-white text-[#171717] shadow-xs"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#737373]">
                  {msg.role === "assistant" ? (
                    <>
                      <Bot className="h-3.5 w-3.5 text-[#C59824]" />
                      RAIS Grounded Catalog Engine
                    </>
                  ) : (
                    user?.fullName ?? "You"
                  )}
                </span>
                {msg.pincodeEvaluated && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      msg.frozenEligible
                        ? "bg-sky-50 text-[#0284C7]"
                        : "bg-amber-50 text-[#9A7110]"
                    }`}
                  >
                    PIN {msg.pincodeEvaluated} ·{" "}
                    {msg.frozenEligible ? "Frozen Eligible" : "Packaging Only"}
                  </span>
                )}
              </div>

              {msg.imagePreviewUrl && (
                <div className="mb-2 overflow-hidden rounded-xl border border-white/15 max-w-[160px]">
                  <img
                    src={msg.imagePreviewUrl}
                    alt="Uploaded visual scan reference"
                    width={160}
                    height={96}
                    className="h-24 w-full object-cover"
                  />
                </div>
              )}

              <p className="text-sm leading-relaxed whitespace-pre-line">
                {msg.text}
              </p>

              {/* Inline Grounded Product Cards */}
              {msg.items && msg.items.length > 0 && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {msg.items.map((item) => {
                    const isFrozen = item.fulfilmentType === "LOCAL_FROZEN";
                    const canBuy =
                      item.pricingStatus === "CONFIGURED" &&
                      item.retailPricePaise !== null &&
                      item.stockStatus === "IN_STOCK" &&
                      !item.isTemporarilyUnavailable;
                    const effectivePrice =
                      item.promoPricePaise ?? item.retailPricePaise;
                    const justAdded = addedId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 rounded-2xl bg-[#F7F7F5] p-2.5"
                      >
                        <Link
                          to={`/products/${item.slug}`}
                          className="studio-plinth keep-light-photo h-16 w-16 shrink-0 overflow-hidden rounded-xl p-1.5"
                        >
                          <img
                            src={
                              item.imageUrl ||
                              (isFrozen
                                ? "/assets/placeholders/frozen-coldchain-view.svg"
                                : "/assets/placeholders/packaging-spec-view.svg")
                            }
                            alt={item.name}
                            width={64}
                            height={64}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain"
                          />
                        </Link>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#737373]">
                              {isFrozen ? (
                                <Snowflake className="h-3 w-3 text-[#0284C7]" />
                              ) : (
                                <Truck className="h-3 w-3 text-[#9A7110]" />
                              )}
                              <span className="truncate">{item.brandName}</span>
                            </div>
                            <Link
                              to={`/products/${item.slug}`}
                              className="mt-0.5 block text-xs font-extrabold text-[#171717] line-clamp-2 hover:text-[#B98916]"
                            >
                              {item.name}
                            </Link>
                            <div className="mt-0.5 text-[10px] text-[#737373]">
                              {item.packSize || item.unit} · MOQ{" "}
                              {item.minOrderQty}
                            </div>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#070A11]">
                              {effectivePrice !== null
                                ? formatPaiseToInr(effectivePrice)
                                : "Trade Quote"}
                            </span>

                            {canBuy ? (
                              <button
                                type="button"
                                onClick={() => void handleAddProduct(item)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer transition ${
                                  justAdded
                                    ? "bg-emerald-600 text-white"
                                    : "bg-[#070A11] text-[#E5B842] hover:bg-slate-800"
                                }`}
                              >
                                {justAdded ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    {t.addedToCart}
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3 w-3" />
                                    Add
                                  </>
                                )}
                              </button>
                            ) : (
                              <Link
                                to={`/products/${item.slug}`}
                                className="text-[11px] font-bold text-[#0284C7] hover:underline"
                              >
                                View
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {msg.quickActions && msg.quickActions.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 pt-2 border-t border-[#EAE9E4]">
                  {msg.quickActions.map((act) => (
                    <Link
                      key={act.label}
                      to={act.to}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#EAE9E4] bg-[#F7F7F5] px-3 py-1.5 text-[11px] font-bold text-[#070A11] hover:border-[#070A11]"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={openDrawer}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#E5B842]/20 px-3 py-1.5 text-[11px] font-bold text-[#070A11] cursor-pointer"
                  >
                    <ShoppingBag className="h-3 w-3" />
                    Open Cart
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-[#EAE9E4] bg-white px-4 py-3 text-xs font-semibold text-[#737373]">
              Searching RAIS live inventory &amp; pricing rules...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </section>

      {/* Floating Glass Voice + Camera Snap + Text Composer */}
      <form
        onSubmit={handleSubmit}
        className="sticky bottom-[calc(5.4rem+env(safe-area-inset-bottom))] md:bottom-4 z-30 rounded-[22px] border border-black/10 bg-white/92 p-2 shadow-[0_14px_38px_rgba(0,0,0,0.22)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#0D1322]/90 space-y-2"
      >
        {voiceNote && (
          <p className="px-2 text-[11px] font-medium text-amber-700">
            {voiceNote}
          </p>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleVisualSnap}
          className="hidden"
          aria-hidden="true"
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Visual snap product finder"
            title="Upload or capture packaging/food photo"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6E5E1] bg-[#F7F7F5] text-[#171717] hover:border-[#070A11] transition cursor-pointer"
          >
            <Camera className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleVoiceInput}
            aria-label={listening ? "Listening..." : "Voice search prompt"}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${
              listening
                ? "bg-rose-600 text-white animate-pulse"
                : "border border-[#E6E5E1] bg-[#F7F7F5] text-[#171717] hover:border-[#070A11]"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.aiInputPlaceholder}
            aria-label="Ask RAIS shopping assistant"
            className="h-10 min-w-0 flex-1 rounded-xl border border-[#E6E5E1] bg-[#FAF9F6] px-3 text-xs sm:text-sm text-[#171717] placeholder:text-[#737373] focus:border-[#070A11] focus:outline-none"
          />

          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#070A11] px-4 text-xs font-extrabold text-[#E5B842] disabled:opacity-50 hover:bg-slate-900 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </div>
      </form>
    </div>
  );
}
