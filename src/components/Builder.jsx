/* ====================================================================
   BUILDER (create and edit quizzes)
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Plus,
  GripVertical,
  Copy,
  TimerReset,
  Upload,
  ImagePlus,
  Loader2,
  Crop as CropIcon,
  Sparkles,
  FileJson,
  X,
} from "lucide-react";
import {
  uid,
  mediaSource,
  fileToDataUrl,
  makeQuestion,
  makeCategory,
  makeRound,
  moveItem,
  makeHint,
  hintHasContent,
  normalizeQuiz,
  roundsFromImport,
  questionsFromImport,
  MORPH_EFFECTS,
  HINT_TYPES,
  BATCHABLE_TYPES,
  makeAnyChar,
  anyCellValue,
  ANYTHINGLE_TRAITS,
} from "../lib/model.js";
import { TYPES, FOCUS, inputCls, cardCls, Button, IconButton, TypeBadge, ConfirmDelete, optionsFor } from "./ui.jsx";
import { TraitForm, LibraryPicker } from "./anythingleTraits.jsx";
import { ANYTHINGLE_DB, ANYTHINGLE_FRANCHISES, findAnyChar } from "../data/anythingle.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { ROUND_TEMPLATES, roundCreatorPrompt } from "../data/templates.js";
import LeafletMap from "./LeafletMap.jsx";
import MapillaryEmbed from "./MapillaryEmbed.jsx";
import NflWizardModal from "./NflWizardModal.jsx";

// Round types whose questions each carry a per-question `points` field (so the
// round-level "set all points" bulk control applies).
const POINTS_TYPES = [
  "classic",
  "hints",
  "connect",
  "video",
  "clip",
  "image",
  "morph",
  "fusion",
  "choice",
  "truefalse",
  "higherlower",
  "number",
  "anythingle",
  "map",
  "whoknows",
  "crowdsays",
  "typeit",
  "spectrum",
  "toplist",
];

const addBtnCls = `inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS}`;
const panelCls = "rounded-xl bg-stone-50 p-3 dark:bg-stone-800/50";
const rowLabelCls = "mb-1 flex items-center justify-between text-xs text-stone-400 dark:text-stone-500";

/**
 * Reorder control: reliable up/down buttons + a drag grip. SortableList passes
 * `up`/`down` (callbacks, or null at the ends) alongside the grip's drag props;
 * the buttons work everywhere (incl. touch, where native HTML5 drag does not).
 */
function DragHandle({ up, down, moveTo, index, count, duplicate, ...gripProps }) {
  const arrowCls = `rounded p-0.5 text-stone-300 transition hover:bg-stone-100 hover:text-stone-500 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-stone-300 dark:text-stone-600 dark:hover:bg-stone-800 ${FOCUS}`;
  const iconBtn = `rounded p-1 text-stone-300 transition hover:bg-stone-100 hover:text-stone-500 dark:text-stone-600 dark:hover:bg-stone-800 ${FOCUS}`;
  // "Move to position": type a 1-based target index to jump the item there.
  const showMove = typeof count === "number" && count > 1 && moveTo;
  return (
    <span className="inline-flex items-center">
      <span className="flex flex-col">
        <button type="button" onClick={up || undefined} disabled={!up} aria-label="Move up" className={arrowCls}>
          <ChevronUp size={13} />
        </button>
        <button type="button" onClick={down || undefined} disabled={!down} aria-label="Move down" className={arrowCls}>
          <ChevronDown size={13} />
        </button>
      </span>
      <button
        type="button"
        className={`cursor-grab rounded-lg p-1.5 text-stone-300 transition hover:bg-stone-100 hover:text-stone-500 active:cursor-grabbing dark:text-stone-600 dark:hover:bg-stone-800 ${FOCUS}`}
        {...gripProps}
      >
        <GripVertical size={15} />
      </button>
      {showMove && (
        <input
          type="number"
          min="1"
          max={count}
          value={index + 1}
          aria-label="Move to position"
          title="Move to position"
          onChange={(e) => {
            const to = Math.max(1, Math.min(count, Math.round(+e.target.value) || 1)) - 1;
            if (to !== index) moveTo(to);
          }}
          className={`w-9 rounded border border-transparent bg-transparent px-1 py-0.5 text-center text-xs tabular-nums text-stone-400 transition hover:border-stone-200 focus:border-stone-300 focus:outline-none dark:text-stone-500 dark:hover:border-stone-700 ${FOCUS}`}
        />
      )}
      {duplicate && (
        <button type="button" onClick={duplicate} aria-label="Duplicate" title="Duplicate" className={iconBtn}>
          <Copy size={14} />
        </button>
      )}
    </span>
  );
}

/**
 * Render a vertically sortable list (native HTML5 drag-and-drop). Dragging is
 * gated to the handle: `children(item, index, handleProps)` must spread
 * handleProps onto a DragHandle so a drag only starts from there.
 */
function SortableList({ items, getKey, onReorder, onDuplicate, gap = "space-y-3", itemClassName = "", children }) {
  const { t } = useI18n();
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  // A row is only draggable while its handle is held, so inputs inside the
  // row keep normal text selection the rest of the time.
  const [armedIdx, setArmedIdx] = useState(null);
  const reset = () => {
    setDragIdx(null);
    setOverIdx(null);
    setArmedIdx(null);
  };
  // Disarm on any pointer release, even if it lands off the handle or no drag
  // ever started — otherwise a row could stay permanently draggable.
  useEffect(() => {
    if (armedIdx === null) return;
    const clear = () => setArmedIdx(null);
    window.addEventListener("mouseup", clear);
    window.addEventListener("touchend", clear);
    window.addEventListener("touchcancel", clear);
    return () => {
      window.removeEventListener("mouseup", clear);
      window.removeEventListener("touchend", clear);
      window.removeEventListener("touchcancel", clear);
    };
  }, [armedIdx]);
  return (
    <div className={gap}>
      {items.map((item, i) => (
        <div
          key={getKey(item, i)}
          draggable={armedIdx === i}
          onDragStart={(e) => {
            if (armedIdx !== i) return e.preventDefault();
            setDragIdx(i);
            e.dataTransfer.effectAllowed = "move";
            try {
              e.dataTransfer.setData("text/plain", String(i));
            } catch {
              /* some browsers disallow setData here; drag still works */
            }
          }}
          onDragOver={(e) => {
            if (dragIdx === null) return;
            e.preventDefault();
            if (overIdx !== i) setOverIdx(i);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragIdx !== null && dragIdx !== i) onReorder(dragIdx, i);
            reset();
          }}
          onDragEnd={reset}
          className={`${itemClassName} transition ${dragIdx === i ? "opacity-40" : ""} ${
            overIdx === i && dragIdx !== null && dragIdx !== i ? "ring-2 ring-indigo-400" : ""
          }`}
        >
          {children(item, i, {
            "aria-label": t("builder.dragToReorder"),
            title: t("builder.dragToReorder"),
            onMouseDown: () => setArmedIdx(i),
            onTouchStart: () => setArmedIdx(i),
            // Reliable fallback to the flaky native drag (and the only option on
            // touch): step the item up/down. null at the ends disables the arrow.
            up: i > 0 ? () => onReorder(i, i - 1) : null,
            down: i < items.length - 1 ? () => onReorder(i, i + 1) : null,
            // jump-to-position + clone-in-place (DragHandle renders the controls)
            index: i,
            count: items.length,
            moveTo: (to) => onReorder(i, to),
            duplicate: onDuplicate ? () => onDuplicate(i) : null,
          })}
        </div>
      ))}
    </div>
  );
}

/** Crop an image in a modal (cropperjs is lazy-loaded so it stays out of the home bundle). */
function CropModal({ src, onApply, onClose, t }) {
  const imgRef = useRef(null);
  const cropperRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [loading, setLoading] = useState(true);

  // Key only on the image source so an unrelated parent re-render can't tear
  // down and re-init the live cropper (which would reset the user's selection).
  useEffect(() => {
    let alive = true;
    let cropper = null;
    (async () => {
      try {
        const [{ default: Cropper }] = await Promise.all([import("cropperjs"), import("cropperjs/dist/cropper.css")]);
        if (!alive || !imgRef.current) return;
        cropper = new Cropper(imgRef.current, {
          viewMode: 1,
          autoCropArea: 1,
          background: false,
          ready: () => alive && setLoading(false),
        });
        cropperRef.current = cropper;
      } catch {
        if (alive) onCloseRef.current();
      }
    })();
    return () => {
      alive = false;
      cropper?.destroy?.();
      cropperRef.current = null;
    };
  }, [src]);

  const apply = () => {
    const c = cropperRef.current;
    if (!c) return;
    const canvas = c.getCroppedCanvas({ maxWidth: 1600, maxHeight: 1600, imageSmoothingQuality: "high" });
    if (canvas) onApply(canvas.toDataURL("image/jpeg", 0.86));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-stone-200 bg-white p-4 shadow-xl dark:border-stone-800 dark:bg-stone-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <CropIcon size={18} /> {t("builder.cropImage")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <ChevronLeft size={16} />
          </IconButton>
        </div>
        <div className="relative max-h-[60vh] overflow-hidden rounded-xl bg-stone-100 dark:bg-stone-800">
          <img ref={imgRef} src={src} alt="" className="block max-w-full" style={{ maxHeight: "60vh" }} />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center text-stone-400">
              <Loader2 size={22} className="animate-spin" />
            </div>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={apply} disabled={loading}>
            <CropIcon size={16} /> {t("builder.applyCrop")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Import one or more rounds from pasted JSON or a .quiz.json file into the quiz. */
function RoundImportModal({ onClose, onAdd, t }) {
  const fileRef = useRef(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  let rounds = [];
  if (text.trim()) {
    try {
      rounds = roundsFromImport(JSON.parse(text));
    } catch {
      rounds = [];
    }
  }
  const onFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setText(String(r.result));
    r.onerror = () => setErr(t("builder.importBad"));
    r.readAsText(f);
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <FileJson size={18} /> {t("builder.importRound")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <p className="mb-2 text-sm text-stone-500 dark:text-stone-400">{t("builder.importRoundHint")}</p>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
        <Button variant="outline" className="mb-2 px-3 py-2" onClick={() => fileRef.current?.click()}>
          <Upload size={15} /> {t("builder.importFile")}
        </Button>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setErr("");
          }}
          placeholder={t("builder.importPaste")}
          rows={6}
          className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 font-mono text-xs text-stone-900 placeholder-stone-400 focus:border-stone-400 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
        />
        {(err || text.trim()) && (
          <p
            className={`mt-2 text-sm ${rounds.length ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
          >
            {err || (rounds.length ? t("builder.importFound", { n: rounds.length }) : t("builder.importBad"))}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => onAdd(rounds)} disabled={!rounds.length}>
            <Plus size={16} /> {t("builder.importAdd", { n: rounds.length })}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Import individual QUESTION(s) into an existing round. Accepts a single question,
 * an array of questions, a round, or a quiz — pulling questions of `type` and
 * coercing them. Appends to the round (caller assigns fresh ids).
 */
function QuestionImportModal({ type, onClose, onAdd, t }) {
  const fileRef = useRef(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  let qs = [];
  if (text.trim()) {
    try {
      qs = questionsFromImport(JSON.parse(text), type);
    } catch {
      qs = [];
    }
  }
  const onFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setText(String(r.result));
    r.onerror = () => setErr(t("builder.importBad"));
    r.readAsText(f);
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <FileJson size={18} /> {t("builder.importQuestions")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <p className="mb-2 text-sm text-stone-500 dark:text-stone-400">
          {t("builder.importQuestionsHint", { label: t(`round.${type}.label`) })}
        </p>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
        <Button variant="outline" className="mb-2 px-3 py-2" onClick={() => fileRef.current?.click()}>
          <Upload size={15} /> {t("builder.importFile")}
        </Button>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setErr("");
          }}
          placeholder={t("builder.importPaste")}
          rows={6}
          className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 font-mono text-xs text-stone-900 placeholder-stone-400 focus:border-stone-400 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
        />
        {(err || text.trim()) && (
          <p
            className={`mt-2 text-sm ${qs.length ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
          >
            {err || (qs.length ? t("builder.importFound", { n: qs.length }) : t("builder.importBad"))}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => onAdd(qs)} disabled={!qs.length}>
            <Plus size={16} /> {t("builder.importAdd", { n: qs.length })}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Round-level Creator Room: pick a type, copy a tailored AI prompt, paste the JSON back. */
function RoundCreatorModal({ onClose, onAdd, t }) {
  const [type, setType] = useState("classic");
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  // Auto-clear the "copied!" flag, cancelling the timer if the modal closes first.
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);
  const prompt = roundCreatorPrompt(type);
  let rounds = [];
  if (text.trim()) {
    try {
      rounds = roundsFromImport(JSON.parse(text));
    } catch {
      rounds = [];
    }
  }
  // navigator.clipboard needs a secure context; fall back to execCommand over http.
  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(prompt);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = prompt;
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) setCopied(true);
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles size={18} /> {t("builder.creatorRound")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <p className="mb-2 text-sm text-stone-500 dark:text-stone-400">{t("builder.creatorRoundHint")}</p>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={inputCls}
          aria-label={t("builder.roundType")}
        >
          {Object.keys(TYPES).map((k) => (
            <option key={k} value={k}>
              {t(`round.${k}.label`)}
            </option>
          ))}
        </select>
        <div className="relative mt-2">
          <textarea
            readOnly
            value={prompt}
            onFocus={(e) => e.target.select()}
            rows={6}
            className="w-full resize-none rounded-xl bg-stone-100 p-3 pr-20 font-mono text-xs leading-relaxed text-stone-600 focus:outline-none dark:bg-stone-800 dark:text-stone-300"
          />
          <button
            onClick={copy}
            className={`absolute right-2 top-2 rounded-lg bg-white px-2 py-1 text-xs font-medium text-stone-600 shadow-sm transition hover:text-indigo-600 dark:bg-stone-900 dark:text-stone-300 ${FOCUS}`}
          >
            {copied ? t("ai.copied") : t("ai.copyPrompt")}
          </button>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("builder.importPaste")}
          rows={5}
          className="mt-3 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 font-mono text-xs text-stone-900 placeholder-stone-400 focus:border-stone-400 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
        />
        {text.trim() && (
          <p
            className={`mt-2 text-sm ${rounds.length ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
          >
            {rounds.length ? t("builder.importFound", { n: rounds.length }) : t("builder.importBad")}
          </p>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => onAdd(rounds)} disabled={!rounds.length}>
            <Plus size={16} /> {t("builder.importAdd", { n: rounds.length })}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Picture field: paste a URL or upload an image (downscaled to a data URL). */
function ImageField({ value, onChange }) {
  const { t } = useI18n();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [cropping, setCropping] = useState(false);
  const isData = value.startsWith("data:");
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      onChange(await fileToDataUrl(file));
    } catch (ex) {
      setErr(ex?.message || t("builder.couldntProcess"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          className={inputCls}
          placeholder={t("builder.imageUrl")}
          value={isData ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          disabled={busy}
        />
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        <Button
          variant="outline"
          className="shrink-0 px-3 py-2"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {t("builder.upload")}
        </Button>
      </div>
      {err && <p className="mt-1 text-xs text-red-500">{err}</p>}
      {value ? (
        <div className="relative mt-2">
          <img
            src={value}
            alt="Preview"
            className="max-h-56 w-full rounded-xl border border-stone-200 bg-white object-contain dark:border-stone-700 dark:bg-stone-900"
            onError={() => setErr(t("builder.imageLoadErr"))}
          />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <button
              onClick={() => setCropping(true)}
              className={`inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-xs font-medium text-stone-600 shadow-sm transition hover:text-indigo-600 dark:bg-stone-900/90 dark:text-stone-300 ${FOCUS}`}
            >
              <CropIcon size={12} /> {t("builder.crop")}
            </button>
            <button
              onClick={() => onChange("")}
              className={`rounded-lg bg-white/90 px-2 py-1 text-xs font-medium text-stone-600 shadow-sm transition hover:text-red-600 dark:bg-stone-900/90 dark:text-stone-300 ${FOCUS}`}
            >
              {t("builder.remove")}
            </button>
          </div>
          {isData && <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">{t("builder.uploadedImage")}</p>}
        </div>
      ) : (
        <div className="mt-2 flex aspect-[3/1] w-full items-center justify-center rounded-xl border border-dashed border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500">
          <ImagePlus size={20} className="mr-2" /> {t("builder.noPictureYet")}
        </div>
      )}
      {cropping && (
        <CropModal
          src={value}
          onApply={(url) => {
            onChange(url);
            setCropping(false);
          }}
          onClose={() => setCropping(false)}
          t={t}
        />
      )}
    </div>
  );
}

const HINT_TYPE_KEY = {
  text: "builder.hintTypeText",
  image: "builder.hintTypeImage",
  audio: "builder.hintTypeAudio",
  video: "builder.hintTypeVideo",
  map: "builder.hintTypeMap",
};
const hintTypeOf = (h) => (typeof h === "string" ? "text" : HINT_TYPES.includes(h?.type) ? h.type : "text");

/** Start/end (seconds) trim inputs for audio/video; null = no bound. */
function TrimInputs({ start, end, onChange, t }) {
  const toSec = (v) => (v === "" ? null : Math.max(0, +v || 0));
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="text-xs text-stone-400 dark:text-stone-500">{t("builder.trim")}</span>
      <input
        type="number"
        min="0"
        placeholder={t("builder.startSec")}
        className={`${inputCls} w-24 py-1`}
        value={start ?? ""}
        onChange={(e) => onChange({ start: toSec(e.target.value) })}
      />
      <input
        type="number"
        min="0"
        placeholder={t("builder.endSec")}
        className={`${inputCls} w-24 py-1`}
        value={end ?? ""}
        onChange={(e) => onChange({ end: toSec(e.target.value) })}
      />
    </div>
  );
}

/**
 * Optional media attachment for a jeopardy clue: none, or ONE typed media hint
 * (image/audio/video/map) shown beside — or instead of — the text clue.
 * Mirrors the hint-ladder editors; text isn't offered (the clue field is text).
 */
function ClueMediaField({ value, onChange, t }) {
  const type = value ? hintTypeOf(value) : "none";
  return (
    <div className="w-full">
      <div className="flex items-center gap-2">
        <span className="text-xs text-stone-400 dark:text-stone-500">{t("builder.clueMedia")}</span>
        <select
          value={type}
          onChange={(e) => onChange(e.target.value === "none" ? null : makeHint(e.target.value))}
          aria-label={t("builder.clueMedia")}
          className={`${inputCls} w-32 py-1`}
        >
          <option value="none">{t("builder.clueMediaNone")}</option>
          {HINT_TYPES.filter((ty) => ty !== "text").map((ty) => (
            <option key={ty} value={ty}>
              {t(HINT_TYPE_KEY[ty])}
            </option>
          ))}
        </select>
      </div>
      {value && type === "image" && (
        <div className="mt-2">
          <ImageField value={value.url || ""} onChange={(url) => onChange({ type: "image", url })} />
        </div>
      )}
      {value && (type === "audio" || type === "video") && (
        <div className="mt-2">
          <input
            className={inputCls}
            placeholder={t(type === "audio" ? "builder.audioUrl" : "builder.videoUrl")}
            value={value.url || ""}
            onChange={(e) => onChange({ ...value, type, url: e.target.value })}
          />
          <TrimInputs start={value.start} end={value.end} onChange={(p) => onChange({ ...value, type, ...p })} t={t} />
        </div>
      )}
      {value && type === "map" && (
        <div className="mt-2">
          <input
            className={`${inputCls} mb-2`}
            placeholder={t("builder.locationLabel")}
            value={value.name || ""}
            onChange={(e) =>
              onChange({ type: "map", lat: value.lat ?? null, lng: value.lng ?? null, name: e.target.value })
            }
          />
          <LeafletMap
            answer={value.lat != null ? { lat: value.lat, lng: value.lng, label: value.name } : undefined}
            onPick={(lat, lng) => onChange({ type: "map", lat, lng, name: value.name || "" })}
            className="h-56"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Ladder scoring control: the value when only the first clue is shown (`points`)
 * decaying down to the value when everything is revealed (`minPoints`). Used by
 * the hint/connect editors (which otherwise had no points control).
 */
function LadderPoints({ item, onChange, t }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-stone-400 dark:text-stone-500">
      <span>{t("builder.ladderPoints")}</span>
      <input
        type="number"
        aria-label={t("builder.points")}
        title={t("builder.points")}
        className={`${inputCls} w-20 py-1`}
        value={item.points ?? 30}
        onChange={(e) => onChange({ points: Math.max(1, +e.target.value || 0) })}
      />
      <span aria-hidden>→</span>
      <input
        type="number"
        min="1"
        aria-label={t("builder.minPoints")}
        title={t("builder.minPoints")}
        className={`${inputCls} w-20 py-1`}
        value={item.minPoints ?? 10}
        onChange={(e) => onChange({ minPoints: Math.max(1, Math.round(+e.target.value) || 1) })}
      />
    </div>
  );
}

/** A standalone "min points (fully revealed)" input for the clip/morph/fusion
 *  ladders, sitting beside their existing points + steps controls. */
function MinPointsField({ value, onChange, t }) {
  return (
    <label className="inline-flex items-center gap-1 text-xs text-stone-400 dark:text-stone-500">
      {t("builder.minPoints")}
      <input
        type="number"
        min="1"
        className={`${inputCls} w-16 py-1`}
        value={value ?? 1}
        onChange={(e) => onChange(Math.max(1, Math.round(+e.target.value) || 1))}
      />
    </label>
  );
}

function HintsField({ hints, onChange, t }) {
  const set = (i, val) => onChange(hints.map((h, j) => (j === i ? val : h)));
  const del = (i) => onChange(hints.filter((_, j) => j !== i));
  const count = hints.filter(hintHasContent).length;
  return (
    <div className="space-y-2">
      <SortableList
        items={hints}
        getKey={(_, i) => i}
        onReorder={(f, to) => onChange(moveItem(hints, f, to))}
        gap="space-y-2"
      >
        {(h, i, hp) => {
          const type = hintTypeOf(h);
          return (
            <div className="rounded-lg border border-stone-200 p-2 dark:border-stone-700">
              <div className="mb-1.5 flex items-center gap-2">
                <DragHandle {...hp} />
                <span className="text-xs font-bold text-stone-400 dark:text-stone-500">{i + 1}</span>
                <select
                  value={type}
                  onChange={(e) => set(i, makeHint(e.target.value))}
                  aria-label={t("builder.hintType")}
                  className={`${inputCls} w-28 py-1`}
                >
                  {HINT_TYPES.map((ty) => (
                    <option key={ty} value={ty}>
                      {t(HINT_TYPE_KEY[ty])}
                    </option>
                  ))}
                </select>
                <div className="ml-auto flex items-center">
                  <ConfirmDelete label={t("builder.deleteHint")} onConfirm={() => del(i)} />
                </div>
              </div>
              {type === "text" && (
                <input
                  className={inputCls}
                  placeholder={t("builder.hintText")}
                  value={typeof h === "string" ? h : ""}
                  onChange={(e) => set(i, e.target.value)}
                />
              )}
              {type === "image" && (
                <ImageField value={h.url || ""} onChange={(url) => set(i, { type: "image", url })} />
              )}
              {type === "audio" && (
                <>
                  <input
                    className={inputCls}
                    placeholder={t("builder.audioUrl")}
                    value={h.url || ""}
                    onChange={(e) => set(i, { ...h, type: "audio", url: e.target.value })}
                  />
                  <TrimInputs
                    start={h.start}
                    end={h.end}
                    onChange={(p) => set(i, { ...h, type: "audio", ...p })}
                    t={t}
                  />
                </>
              )}
              {type === "video" && (
                <>
                  <input
                    className={inputCls}
                    placeholder={t("builder.videoUrl")}
                    value={h.url || ""}
                    onChange={(e) => set(i, { ...h, type: "video", url: e.target.value })}
                  />
                  <TrimInputs
                    start={h.start}
                    end={h.end}
                    onChange={(p) => set(i, { ...h, type: "video", ...p })}
                    t={t}
                  />
                </>
              )}
              {type === "map" && (
                <div>
                  <input
                    className={`${inputCls} mb-2`}
                    placeholder={t("builder.locationLabel")}
                    value={h.name || ""}
                    onChange={(e) =>
                      set(i, { type: "map", lat: h.lat ?? null, lng: h.lng ?? null, name: e.target.value })
                    }
                  />
                  <LeafletMap
                    answer={h.lat != null ? { lat: h.lat, lng: h.lng, label: h.name } : undefined}
                    onPick={(lat, lng) => set(i, { type: "map", lat, lng, name: h.name || "" })}
                    className="h-56"
                  />
                </div>
              )}
            </div>
          );
        }}
      </SortableList>
      <button
        onClick={() => onChange([...hints, makeHint("text")])}
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS}`}
      >
        <Plus size={13} /> {t("builder.addHint")}
      </button>
      <p className="text-xs text-stone-400 dark:text-stone-500">
        {t("builder.hintsSummary", { count, pts: (count || 1) * 10 })}
      </p>
    </div>
  );
}

/** A picked Anythingle character shown as a tidy read-only card (traits at a glance). */
function AnyTargetCard({ char, onEdit, onClear, t }) {
  return (
    <div className="rounded-xl border border-pink-200 bg-pink-50/60 p-3 dark:border-pink-500/30 dark:bg-pink-500/10">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{char.name}</p>
          {char.franchise && char.franchise !== "Standalone" && (
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">{char.franchise}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" className="px-2.5 py-1 text-xs" onClick={onEdit}>
            {t("builder.anyEditTraits")}
          </Button>
          <Button variant="outline" className="px-2.5 py-1 text-xs" onClick={onClear}>
            {t("builder.anyChange")}
          </Button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ANYTHINGLE_TRAITS.map((tr) => {
          const v = anyCellValue(char, tr.key);
          if (!v) return null;
          return (
            <span
              key={tr.key}
              className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[11px] text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
            >
              <span className="text-stone-400 dark:text-stone-500">{t(`any.trait.${tr.key}`)}:</span> {v}
            </span>
          );
        })}
      </div>
      {(char.quote?.en || char.quote?.de) && (
        <div className="mt-2 space-y-0.5 border-t border-pink-200/60 pt-2 text-xs italic text-stone-500 dark:border-pink-500/20 dark:text-stone-400">
          {char.quote?.en && <p className="truncate">EN: “{char.quote.en}”</p>}
          {char.quote?.de && <p className="truncate">DE: „{char.quote.de}"</p>}
        </div>
      )}
      {Array.isArray(char.colors) && char.colors.length > 0 && (
        <div className="mt-2 flex items-center gap-1.5 border-t border-pink-200/60 pt-2 dark:border-pink-500/20">
          {char.colors.map((c, i) => (
            <span
              key={i}
              className="h-5 w-5 rounded border border-stone-200 dark:border-stone-700"
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Anythingle question editor: prompt + scoring, then a search-the-library-first
 * secret picker. Pick a character from the ~1500-row DB (its traits fill in and
 * show as a card), or create a custom one with the full trait form. No pool —
 * the DB + in-play manual-add cover guessing.
 */
function AnythingleQ({ q, onPatch }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const target = q.target || makeAnyChar();
  const hasTarget = !!(target.name || "").trim();
  return (
    <>
      <input
        className={inputCls}
        placeholder={t("builder.question")}
        value={q.q || ""}
        onChange={(e) => onPatch({ q: e.target.value })}
      />
      <div className="mt-2 flex flex-wrap items-end gap-4">
        <label className="text-xs text-stone-500 dark:text-stone-400">
          {t("builder.points")}
          <input
            type="number"
            className={`${inputCls} mt-1 w-24`}
            value={q.points ?? 30}
            onChange={(e) => onPatch({ points: Math.max(1, Math.floor(+e.target.value || 30)) })}
          />
        </label>
        <label className="text-xs text-stone-500 dark:text-stone-400">
          {t("builder.anyMaxGuesses")}
          <input
            type="number"
            className={`${inputCls} mt-1 w-24`}
            value={q.maxGuesses ?? 8}
            onChange={(e) => onPatch({ maxGuesses: Math.max(1, Math.min(20, Math.floor(+e.target.value || 8))) })}
          />
        </label>
      </div>

      <div className="mt-3">
        <p className="text-sm font-semibold">{t("builder.anyTarget")}</p>
        <p className="mb-2 text-xs text-stone-400 dark:text-stone-500">{t("builder.anySecretHint")}</p>
        {editing ? (
          <div className="rounded-xl border border-pink-200 bg-pink-50/40 p-3 dark:border-pink-500/30 dark:bg-pink-500/10">
            <TraitForm value={target} onChange={(c) => onPatch({ target: c })} franchises={ANYTHINGLE_FRANCHISES} />
            <div className="mt-2 flex gap-2">
              <Button className="px-3 py-1.5 text-sm" disabled={!hasTarget} onClick={() => setEditing(false)}>
                {t("builder.anyDone")}
              </Button>
              <Button
                variant="outline"
                className="px-3 py-1.5 text-sm"
                onClick={() => {
                  onPatch({ target: makeAnyChar() });
                  setEditing(false);
                }}
              >
                {t("builder.anyChange")}
              </Button>
            </div>
          </div>
        ) : hasTarget ? (
          <AnyTargetCard
            char={target}
            t={t}
            onEdit={() => setEditing(true)}
            onClear={() => onPatch({ target: makeAnyChar() })}
          />
        ) : (
          <div className="space-y-2">
            <LibraryPicker
              entries={ANYTHINGLE_DB}
              placeholder={t("builder.anySearchLib")}
              className="max-w-md"
              onPick={(n) => {
                const hit = findAnyChar(n);
                if (hit) onPatch({ target: { ...hit, id: target.id } });
              }}
            />
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs font-medium text-pink-600 hover:underline dark:text-pink-400"
            >
              {t("builder.anyCreateCustom")}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/** Quiz editor; works on a draft copy and hands the result to onSave. */
export default function Builder({ initial, note, onSave, onCancel }) {
  const { t } = useI18n();
  const [quiz, setQuiz] = useState(initial);
  const [picker, setPicker] = useState(false);
  const [importing, setImporting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [nflOpen, setNflOpen] = useState(false);
  const [collapsed, setCollapsed] = useState({}); // round id -> collapsed?
  const toggleCollapsed = (rid) => setCollapsed((c) => ({ ...c, [rid]: !c[rid] }));
  const [bulkPts, setBulkPts] = useState({}); // round id -> pending "set all points" value
  const [qImport, setQImport] = useState(null); // round id currently importing questions into

  // Functional updaters so back-to-back writes in one event compose (e.g. the
  // map search sets {lat,lng} and {name} in the same tick) instead of clobbering.
  const setRound = (rid, patch) =>
    setQuiz((prev) => ({ ...prev, rounds: prev.rounds.map((r) => (r.id === rid ? { ...r, ...patch } : r)) }));
  const reorderRounds = (from, to) => setQuiz((prev) => ({ ...prev, rounds: moveItem(prev.rounds, from, to) }));
  const reorderQuestions = (r, from, to) => setRound(r.id, { questions: moveItem(r.questions, from, to) });
  const reorderCategories = (r, from, to) => setRound(r.id, { categories: moveItem(r.categories, from, to) });
  const setTimer = (r, raw) => {
    const v = raw.trim();
    setRound(r.id, { timer: v === "" ? null : Math.max(0, Math.round(+v)) || null });
  };
  const addRound = (type) => {
    setQuiz((prev) => ({ ...prev, rounds: [...prev.rounds, makeRound(type)] }));
    setPicker(false);
  };
  // Insert a starter round from a template (normalized so it gets fresh ids).
  const addTemplateRound = (tpl) => {
    const round = normalizeQuiz({ rounds: [tpl.round] })?.rounds?.[0];
    if (round) setQuiz((prev) => ({ ...prev, rounds: [...prev.rounds, round] }));
    setPicker(false);
  };
  // Insert imported (already-normalized) rounds, re-id'd so they never collide.
  const reId = (r) => ({
    ...r,
    id: uid(),
    ...(r.questions ? { questions: r.questions.map((q) => ({ ...q, id: uid() })) } : {}),
    ...(r.categories
      ? {
          categories: r.categories.map((c) => ({
            ...c,
            id: uid(),
            questions: c.questions.map((q) => ({ ...q, id: uid() })),
          })),
        }
      : {}),
  });
  const addImportedRounds = (rounds) => {
    if (rounds?.length) setQuiz((prev) => ({ ...prev, rounds: [...prev.rounds, ...rounds.map(reId)] }));
    setImporting(false);
    setCreating(false);
    setPicker(false);
  };
  const qRow = (r, item, patch) =>
    setQuiz((prev) => ({
      ...prev,
      rounds: prev.rounds.map((rd) =>
        rd.id !== r.id
          ? rd
          : { ...rd, questions: rd.questions.map((x) => (x.id === item.id ? { ...x, ...patch } : x)) },
      ),
    }));
  const qDel = (r, item) => setRound(r.id, { questions: r.questions.filter((x) => x.id !== item.id) });
  const setCat = (r, cid, patch) =>
    setRound(r.id, { categories: r.categories.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  const setCatQ = (r, c, item, patch) =>
    setCat(r, c.id, { questions: c.questions.map((y) => (y.id === item.id ? { ...y, ...patch } : y)) });
  // Clone-in-place helpers (insert a fresh-id copy right after the original).
  const insertAfter = (arr, i, item) => {
    const copy = [...arr];
    copy.splice(i + 1, 0, item);
    return copy;
  };
  const dupRound = (i) => setQuiz((prev) => ({ ...prev, rounds: insertAfter(prev.rounds, i, reId(prev.rounds[i])) }));
  const dupQuestion = (r, i) =>
    setRound(r.id, { questions: insertAfter(r.questions, i, { ...r.questions[i], id: uid() }) });
  const dupCategory = (r, i) =>
    setRound(r.id, {
      categories: insertAfter(r.categories, i, {
        ...r.categories[i],
        id: uid(),
        questions: r.categories[i].questions.map((q) => ({ ...q, id: uid() })),
      }),
    });
  // Bulk-set the same points value on every question in a round (the ones that
  // carry a per-question `points` field).
  const setAllPoints = (r, pts) => setRound(r.id, { questions: r.questions.map((q) => ({ ...q, points: pts })) });
  // Append imported questions (already coerced to the round type) with fresh ids.
  const addImportedQuestions = (rid, qs) => {
    if (qs?.length)
      setQuiz((prev) => ({
        ...prev,
        rounds: prev.rounds.map((r) =>
          r.id !== rid ? r : { ...r, questions: [...(r.questions || []), ...qs.map((q) => ({ ...q, id: uid() }))] },
        ),
      }));
    setQImport(null);
  };

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={onCancel}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-500 transition hover:bg-stone-100 dark:hover:bg-stone-800 ${FOCUS}`}
        >
          <ChevronLeft size={16} /> {t("common.cancel")}
        </button>
        <Button
          className="px-5 py-2.5"
          onClick={() => onSave({ ...quiz, title: quiz.title.trim() || t("builder.untitledQuiz") })}
        >
          {t("builder.saveQuiz")}
        </Button>
      </div>
      {note && (
        <p className="mb-4 rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
          {note}
        </p>
      )}
      <input
        className="w-full border-0 bg-transparent text-3xl font-bold tracking-tight placeholder-stone-300 focus:outline-none dark:placeholder-stone-600 xmas:placeholder-stone-500 xmas:dark:placeholder-stone-400"
        placeholder={t("builder.quizTitle")}
        value={quiz.title}
        onChange={(e) => setQuiz({ ...quiz, title: e.target.value })}
      />

      <SortableList
        items={quiz.rounds}
        getKey={(r) => r.id}
        onReorder={reorderRounds}
        onDuplicate={dupRound}
        gap="mt-8 space-y-6"
      >
        {(r, idx, handleProps) => {
          const timed = r.timer != null;
          const isCollapsed = !!collapsed[r.id];
          const qCount = r.categories
            ? r.categories.reduce((n, c) => n + (c.questions?.length || 0), 0)
            : r.questions?.length || 0;
          return (
            <div className={`${cardCls} p-4 shadow-sm md:p-5`}>
              <div className={`flex items-center gap-2 ${isCollapsed ? "" : "mb-4"}`}>
                <DragHandle {...handleProps} />
                <button
                  type="button"
                  onClick={() => toggleCollapsed(r.id)}
                  aria-label={isCollapsed ? t("builder.expandRound") : t("builder.collapseRound")}
                  title={isCollapsed ? t("builder.expandRound") : t("builder.collapseRound")}
                  className={`rounded p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-600 dark:text-stone-500 dark:hover:bg-stone-800 ${FOCUS}`}
                >
                  <ChevronDown size={16} className={`transition ${isCollapsed ? "-rotate-90" : ""}`} />
                </button>
                <TypeBadge type={r.type} />
                <input
                  className="min-w-0 flex-1 rounded-lg border-0 bg-transparent px-2 py-1 font-semibold placeholder-stone-300 focus:outline-none dark:placeholder-stone-600"
                  placeholder={t("builder.roundTitle", { label: t(`round.${r.type}.label`) })}
                  value={r.title}
                  onChange={(e) => setRound(r.id, { title: e.target.value })}
                />
                <label
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs transition ${
                    timed
                      ? "border-indigo-200 text-indigo-600 dark:border-indigo-500/40 dark:text-indigo-300"
                      : "border-stone-200 text-stone-400 dark:border-stone-700 dark:text-stone-500"
                  }`}
                  title={t("builder.secondsTitle")}
                >
                  <TimerReset size={13} />
                  <input
                    type="number"
                    min="0"
                    aria-label={t("builder.secondsTitle")}
                    className="w-9 bg-transparent text-center focus:outline-none"
                    placeholder="—"
                    value={r.timer ?? ""}
                    onChange={(e) => setTimer(r, e.target.value)}
                  />
                  s
                </label>
                <ConfirmDelete
                  label={t("builder.deleteRound")}
                  onConfirm={() => setQuiz({ ...quiz, rounds: quiz.rounds.filter((x) => x.id !== r.id) })}
                />
              </div>

              {isCollapsed && (
                <p className="px-1 text-sm text-stone-400 dark:text-stone-500">
                  {t("builder.collapsedSummary", { n: qCount })}
                </p>
              )}
              {!isCollapsed && (
                <>
                  {r.type !== "jeopardy" && (
                    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-stone-400 dark:text-stone-500">
                      {POINTS_TYPES.includes(r.type) && r.questions?.length > 0 && (
                        <>
                          <span>{t("builder.setAllPoints")}</span>
                          <input
                            type="number"
                            className={`${inputCls} w-20`}
                            value={bulkPts[r.id] ?? ""}
                            onChange={(e) => setBulkPts((v) => ({ ...v, [r.id]: e.target.value }))}
                          />
                          <button
                            type="button"
                            disabled={bulkPts[r.id] == null || bulkPts[r.id] === ""}
                            onClick={() => setAllPoints(r, Math.max(0, Math.round(+bulkPts[r.id]) || 0))}
                            className={`${addBtnCls} disabled:opacity-40`}
                          >
                            {t("builder.apply")}
                          </button>
                          <span className="text-stone-300 dark:text-stone-600">·</span>
                        </>
                      )}
                      <button type="button" onClick={() => setQImport(r.id)} className={addBtnCls}>
                        <FileJson size={14} /> {t("builder.importQuestions")}
                      </button>
                      {BATCHABLE_TYPES.includes(r.type) && (
                        <>
                          <span className="text-stone-300 dark:text-stone-600">·</span>
                          <span>{t("builder.revealMode")}</span>
                          <select
                            className={`${inputCls} w-auto py-1`}
                            value={r.reveal === "end" ? "end" : "each"}
                            onChange={(e) => setRound(r.id, { reveal: e.target.value === "end" ? "end" : "each" })}
                            title={t(r.reveal === "end" ? "builder.revealEndHint" : "builder.revealEachHint")}
                          >
                            <option value="each">{t("builder.revealEach")}</option>
                            <option value="end">{t("builder.revealEnd")}</option>
                          </select>
                        </>
                      )}
                    </div>
                  )}
                  {/* classic */}
                  {r.type === "classic" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={inputCls}
                              placeholder={t("builder.question")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 flex gap-2">
                              <input
                                className={inputCls}
                                placeholder={t("builder.answer")}
                                value={item.a}
                                onChange={(e) => qRow(r, item, { a: e.target.value })}
                              />
                              <input
                                type="number"
                                aria-label={t("builder.points")}
                                className={`${inputCls} w-20`}
                                title={t("builder.points")}
                                value={item.points}
                                onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                              />
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("classic")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* jeopardy */}
                  {r.type === "jeopardy" && (
                    <>
                      <SortableList
                        items={r.categories}
                        getKey={(c) => c.id}
                        onReorder={(f, to) => reorderCategories(r, f, to)}
                        onDuplicate={(f) => dupCategory(r, f)}
                        gap="space-y-4"
                      >
                        {(c, _ci, hp) => (
                          <div className={panelCls}>
                            <div className="mb-2 flex items-center gap-2">
                              <DragHandle {...hp} />
                              <input
                                className={inputCls}
                                placeholder={t("builder.categoryName")}
                                value={c.name}
                                onChange={(e) => setCat(r, c.id, { name: e.target.value })}
                              />
                              <ConfirmDelete
                                label={t("builder.deleteCategory")}
                                onConfirm={() =>
                                  setRound(r.id, { categories: r.categories.filter((x) => x.id !== c.id) })
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              {c.questions.map((item) => (
                                <div
                                  key={item.id}
                                  className="rounded-lg border border-stone-100 p-2 dark:border-stone-800/60"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      type="number"
                                      aria-label={t("builder.points")}
                                      className={`${inputCls} w-20`}
                                      value={item.points}
                                      onChange={(e) => setCatQ(r, c, item, { points: +e.target.value || 0 })}
                                    />
                                    <input
                                      className={`${inputCls} min-w-32 flex-1`}
                                      placeholder={t("builder.clue")}
                                      value={item.clue}
                                      onChange={(e) => setCatQ(r, c, item, { clue: e.target.value })}
                                    />
                                    <input
                                      className={`${inputCls} min-w-28 flex-1`}
                                      placeholder={t("builder.answer")}
                                      value={item.answer}
                                      onChange={(e) => setCatQ(r, c, item, { answer: e.target.value })}
                                    />
                                    <ConfirmDelete
                                      label={t("builder.deleteClue")}
                                      onConfirm={() =>
                                        setCat(r, c.id, { questions: c.questions.filter((y) => y.id !== item.id) })
                                      }
                                    />
                                  </div>
                                  <div className="mt-1.5">
                                    <ClueMediaField
                                      value={item.media || null}
                                      onChange={(media) => setCatQ(r, c, item, { media })}
                                      t={t}
                                    />
                                  </div>
                                </div>
                              ))}
                              <button
                                onClick={() =>
                                  setCat(r, c.id, {
                                    questions: [
                                      ...c.questions,
                                      { id: uid(), clue: "", answer: "", points: (c.questions.length + 1) * 100 },
                                    ],
                                  })
                                }
                                className={`rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS} inline-flex items-center gap-1`}
                              >
                                <Plus size={13} /> {t("builder.addClue")}
                              </button>
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { categories: [...r.categories, makeCategory()] })}
                        className={`mt-4 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addCategory")}
                      </button>
                    </>
                  )}

                  {/* hints */}
                  {r.type === "hints" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.itemN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteItem")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={`${inputCls} mb-2`}
                              placeholder={t("builder.theAnswer")}
                              value={item.answer}
                              onChange={(e) => qRow(r, item, { answer: e.target.value })}
                            />
                            <LadderPoints item={item} onChange={(p) => qRow(r, item, p)} t={t} />
                            <HintsField hints={item.hints} onChange={(h) => qRow(r, item, { hints: h })} t={t} />
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("hints")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addItem", {})}
                      </button>
                    </>
                  )}

                  {/* what-connects: typed clues + the common link */}
                  {r.type === "connect" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.itemN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteItem")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={`${inputCls} mb-2`}
                              placeholder={t("builder.theConnection")}
                              value={item.answer}
                              onChange={(e) => qRow(r, item, { answer: e.target.value })}
                            />
                            <LadderPoints item={item} onChange={(p) => qRow(r, item, p)} t={t} />
                            <HintsField hints={item.clues} onChange={(c) => qRow(r, item, { clues: c })} t={t} />
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("connect")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addItem", {})}
                      </button>
                    </>
                  )}

                  {/* video + clip ladder (clip adds the step count below) */}
                  {(r.type === "video" || r.type === "clip") && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => {
                          const src = mediaSource(item.url);
                          const ok = !!src;
                          return (
                            <div className={panelCls}>
                              <div className={rowLabelCls}>
                                <span className="flex items-center gap-1">
                                  <DragHandle {...hp} /> {t("builder.clipN", { n: i + 1 })}
                                </span>
                                <ConfirmDelete label={t("builder.deleteClip")} onConfirm={() => qDel(r, item)} />
                              </div>
                              <input
                                className={inputCls}
                                placeholder={t("builder.ytLink")}
                                value={item.url}
                                onChange={(e) => qRow(r, item, { url: e.target.value })}
                              />
                              <p
                                className={`mt-1 text-xs ${item.url ? (ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500") : "text-stone-400 dark:text-stone-500"}`}
                              >
                                {item.url ? (ok ? t("builder.ytOk") : t("builder.ytBad")) : t("builder.ytPaste")}
                              </p>
                              {src?.kind === "spotify" && (
                                <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">
                                  {t("builder.spotifyNote")}
                                </p>
                              )}
                              <label className="mt-2 inline-flex cursor-pointer select-none items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 rounded accent-indigo-600"
                                  checked={!!item.audioOnly}
                                  onChange={(e) => qRow(r, item, { audioOnly: e.target.checked })}
                                />
                                {t("builder.audioOnly")}
                              </label>
                              <label className="mt-2 inline-flex cursor-pointer select-none items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 rounded accent-indigo-600"
                                  checked={!!item.reverse}
                                  onChange={(e) => qRow(r, item, { reverse: e.target.checked })}
                                />
                                {t("builder.reverse")}
                              </label>
                              <TrimInputs start={item.start} end={item.end} onChange={(p) => qRow(r, item, p)} t={t} />
                              {r.type === "clip" && (
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                  <span className="text-xs text-stone-400 dark:text-stone-500">
                                    {t("builder.clipSteps")}
                                  </span>
                                  <input
                                    type="number"
                                    min="1"
                                    max="8"
                                    className={`${inputCls} w-20 py-1`}
                                    value={item.steps ?? 4}
                                    onChange={(e) =>
                                      qRow(r, item, { steps: Math.max(1, Math.min(8, +e.target.value || 4)) })
                                    }
                                  />
                                  <span className="text-xs text-stone-400 dark:text-stone-500">
                                    {t("builder.clipStepsHint")}
                                  </span>
                                  <MinPointsField
                                    value={item.minPoints}
                                    onChange={(v) => qRow(r, item, { minPoints: v })}
                                    t={t}
                                  />
                                </div>
                              )}
                              <input
                                className={`${inputCls} mt-2`}
                                placeholder={t("builder.afterClip")}
                                value={item.q}
                                onChange={(e) => qRow(r, item, { q: e.target.value })}
                              />
                              <div className="mt-2 flex gap-2">
                                <input
                                  className={inputCls}
                                  placeholder={t("builder.answer")}
                                  value={item.a}
                                  onChange={(e) => qRow(r, item, { a: e.target.value })}
                                />
                                <input
                                  type="number"
                                  aria-label={t("builder.points")}
                                  className={`${inputCls} w-20`}
                                  title={t("builder.points")}
                                  value={item.points}
                                  onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                />
                              </div>
                            </div>
                          );
                        }}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion(r.type)] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addClip")}
                      </button>
                    </>
                  )}

                  {/* image */}
                  {r.type === "image" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.pictureN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deletePicture")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <ImageField value={item.url} onChange={(url) => qRow(r, item, { url })} />
                            <input
                              className={`${inputCls} mt-2`}
                              placeholder={t("builder.imageQ")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 flex gap-2">
                              <input
                                className={inputCls}
                                placeholder={t("builder.answer")}
                                value={item.a}
                                onChange={(e) => qRow(r, item, { a: e.target.value })}
                              />
                              <input
                                type="number"
                                aria-label={t("builder.points")}
                                className={`${inputCls} w-20`}
                                title={t("builder.points")}
                                value={item.points}
                                onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                              />
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("image")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addPicture")}
                      </button>
                    </>
                  )}

                  {/* morph */}
                  {r.type === "morph" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.pictureN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deletePicture")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <ImageField value={item.url} onChange={(url) => qRow(r, item, { url })} />
                            <input
                              className={`${inputCls} mt-2`}
                              placeholder={t("builder.answer")}
                              value={item.a}
                              onChange={(e) => qRow(r, item, { a: e.target.value })}
                            />
                            <div className="mt-2 flex flex-wrap gap-2">
                              <select
                                aria-label={t("builder.effect")}
                                className={`${inputCls} w-32`}
                                value={item.effect}
                                onChange={(e) => qRow(r, item, { effect: e.target.value })}
                              >
                                {MORPH_EFFECTS.map((eff) => (
                                  <option key={eff} value={eff}>
                                    {t(`builder.effect${eff.charAt(0).toUpperCase()}${eff.slice(1)}`)}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                aria-label={t("builder.points")}
                                className={`${inputCls} w-24`}
                                title={t("builder.fullPoints")}
                                value={item.points}
                                onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                              />
                              <MinPointsField
                                value={item.minPoints}
                                onChange={(v) => qRow(r, item, { minPoints: v })}
                                t={t}
                              />
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("morph")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addPicture")}
                      </button>
                    </>
                  )}

                  {/* fusion */}
                  {r.type === "fusion" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.pictureN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deletePicture")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <p className="mb-1 text-xs font-medium text-stone-400 dark:text-stone-500">
                                  {t("builder.imageA")}
                                </p>
                                <ImageField value={item.urlA} onChange={(url) => qRow(r, item, { urlA: url })} />
                              </div>
                              <div>
                                <p className="mb-1 text-xs font-medium text-stone-400 dark:text-stone-500">
                                  {t("builder.imageB")}
                                </p>
                                <ImageField value={item.urlB} onChange={(url) => qRow(r, item, { urlB: url })} />
                              </div>
                            </div>
                            <input
                              className={`${inputCls} mt-2`}
                              placeholder={t("builder.fusionAnswer")}
                              value={item.a}
                              onChange={(e) => qRow(r, item, { a: e.target.value })}
                            />
                            <div className="mt-2 flex flex-wrap gap-2">
                              <label className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2 text-xs text-stone-500 dark:border-stone-700 dark:text-stone-400">
                                {t("builder.steps")}
                                <input
                                  type="number"
                                  min="1"
                                  max="8"
                                  aria-label={t("builder.steps")}
                                  className="w-12 bg-transparent py-2 text-center focus:outline-none"
                                  value={item.steps}
                                  onChange={(e) =>
                                    qRow(r, item, { steps: Math.max(1, Math.min(8, +e.target.value || 4)) })
                                  }
                                />
                              </label>
                              <input
                                type="number"
                                aria-label={t("builder.points")}
                                className={`${inputCls} w-24`}
                                title={t("builder.fullPoints")}
                                value={item.points}
                                onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                              />
                              <MinPointsField
                                value={item.minPoints}
                                onChange={(v) => qRow(r, item, { minPoints: v })}
                                t={t}
                              />
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("fusion")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addPicture")}
                      </button>
                    </>
                  )}

                  {/* choice (multiple choice) */}
                  {r.type === "choice" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={inputCls}
                              placeholder={t("builder.question")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 space-y-1.5">
                              {item.options.map((opt, oi) => (
                                <div key={oi} className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name={`correct-${item.id}`}
                                    checked={item.correct === oi}
                                    onChange={() => qRow(r, item, { correct: oi })}
                                    title={t("builder.markCorrect")}
                                    className="h-4 w-4 shrink-0 accent-emerald-600"
                                  />
                                  <input
                                    className={`${inputCls} flex-1`}
                                    placeholder={t("builder.optionN", { n: oi + 1 })}
                                    value={opt}
                                    onChange={(e) =>
                                      qRow(r, item, {
                                        options: item.options.map((o, j) => (j === oi ? e.target.value : o)),
                                      })
                                    }
                                  />
                                  {item.options.length > 2 && (
                                    <ConfirmDelete
                                      label={t("builder.deleteOption")}
                                      onConfirm={() => {
                                        const options = item.options.filter((_, j) => j !== oi);
                                        // Keep `correct` pointing at the SAME answer: shift it down when a
                                        // preceding option is removed (a plain max-clamp would silently
                                        // re-point it at a different answer and corrupt auto-scoring).
                                        const correct =
                                          oi < item.correct
                                            ? item.correct - 1
                                            : Math.min(item.correct, options.length - 1);
                                        qRow(r, item, { options, correct });
                                      }}
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              {item.options.length < 6 ? (
                                <button
                                  onClick={() => qRow(r, item, { options: [...item.options, ""] })}
                                  className={`rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS} inline-flex items-center gap-1`}
                                >
                                  <Plus size={13} /> {t("builder.addOption")}
                                </button>
                              ) : (
                                <span />
                              )}
                              <input
                                type="number"
                                aria-label={t("builder.points")}
                                className={`${inputCls} w-20`}
                                title={t("builder.points")}
                                value={item.points}
                                onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                              />
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("choice")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* crowd-says (opinion vote — no correct answer, a scoring mode instead) */}
                  {r.type === "crowdsays" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={inputCls}
                              placeholder={t("builder.question")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 space-y-1.5">
                              {item.options.map((opt, oi) => (
                                <div key={oi} className="flex items-center gap-2">
                                  <span className="w-5 shrink-0 text-center text-xs font-bold text-stone-400">
                                    {String.fromCharCode(65 + oi)}
                                  </span>
                                  <input
                                    className={`${inputCls} flex-1`}
                                    placeholder={t("builder.optionN", { n: oi + 1 })}
                                    value={opt}
                                    onChange={(e) =>
                                      qRow(r, item, {
                                        options: item.options.map((o, j) => (j === oi ? e.target.value : o)),
                                      })
                                    }
                                  />
                                  {item.options.length > 2 && (
                                    <ConfirmDelete
                                      label={t("builder.deleteOption")}
                                      onConfirm={() =>
                                        qRow(r, item, { options: item.options.filter((_, j) => j !== oi) })
                                      }
                                    />
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {item.options.length < 6 && (
                                <button
                                  onClick={() => qRow(r, item, { options: [...item.options, ""] })}
                                  className={`rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS} inline-flex items-center gap-1`}
                                >
                                  <Plus size={13} /> {t("builder.addOption")}
                                </button>
                              )}
                              <span className="ml-auto text-xs text-stone-400 dark:text-stone-500">
                                {t("builder.crowdMode")}
                              </span>
                              <select
                                className={`${inputCls} w-auto`}
                                value={item.mode || "majority"}
                                onChange={(e) => qRow(r, item, { mode: e.target.value })}
                                title={t(
                                  `builder.crowd${item.mode === "minority" ? "Minority" : item.mode === "poll" ? "Poll" : "Majority"}Hint`,
                                )}
                              >
                                <option value="majority">{t("builder.crowdMajority")}</option>
                                <option value="minority">{t("builder.crowdMinority")}</option>
                                <option value="poll">{t("builder.crowdPoll")}</option>
                              </select>
                              {item.mode !== "poll" && (
                                <input
                                  type="number"
                                  aria-label={t("builder.points")}
                                  className={`${inputCls} w-20`}
                                  title={t("builder.points")}
                                  value={item.points}
                                  onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("crowdsays")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* true/false + higher/lower (binary auto-scored) */}
                  {(r.type === "truefalse" || r.type === "higherlower") && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => {
                          const opts = optionsFor(r.type, item, t);
                          return (
                            <div className={panelCls}>
                              <div className={rowLabelCls}>
                                <span className="flex items-center gap-1">
                                  <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                                </span>
                                <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                              </div>
                              <input
                                className={inputCls}
                                placeholder={r.type === "truefalse" ? t("builder.statement") : t("builder.question")}
                                value={item.q}
                                onChange={(e) => qRow(r, item, { q: e.target.value })}
                              />
                              <p className="mt-2 text-xs font-medium text-stone-400 dark:text-stone-500">
                                {t("builder.correctAnswer")}
                              </p>
                              <div className="mt-1 flex gap-2">
                                {opts.map((opt, oi) => (
                                  <button
                                    key={oi}
                                    onClick={() => qRow(r, item, { correct: oi })}
                                    className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition ${FOCUS} ${
                                      item.correct === oi
                                        ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                                        : "border-stone-200 text-stone-600 dark:border-stone-700 dark:text-stone-300"
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                              <div className="mt-2 flex gap-2">
                                <input
                                  className={inputCls}
                                  placeholder={t("builder.revealNote")}
                                  value={item.note || ""}
                                  onChange={(e) => qRow(r, item, { note: e.target.value })}
                                />
                                <input
                                  type="number"
                                  aria-label={t("builder.points")}
                                  className={`${inputCls} w-20`}
                                  title={t("builder.points")}
                                  value={item.points}
                                  onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                />
                              </div>
                            </div>
                          );
                        }}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion(r.type)] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* number (closest guess) */}
                  {r.type === "number" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={inputCls}
                              placeholder={t("builder.question")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 flex flex-wrap items-end gap-2">
                              <label className="flex-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.numberAnswer")}
                                <input
                                  type="number"
                                  step="any"
                                  className={`${inputCls} mt-1`}
                                  placeholder={t("builder.numberAnswer")}
                                  value={item.answer ?? ""}
                                  onChange={(e) =>
                                    qRow(r, item, { answer: e.target.value === "" ? null : +e.target.value })
                                  }
                                />
                              </label>
                              <label className="w-28 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.unit")}
                                <input
                                  className={`${inputCls} mt-1`}
                                  value={item.unit}
                                  onChange={(e) => qRow(r, item, { unit: e.target.value })}
                                />
                              </label>
                              <label className="w-20 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.points")}
                                <input
                                  type="number"
                                  className={`${inputCls} mt-1`}
                                  value={item.points}
                                  onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                />
                              </label>
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("number")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* type it (free-text, auto-graded) */}
                  {r.type === "typeit" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => {
                          const accept = item.accept || [];
                          return (
                            <div className={panelCls}>
                              <div className={rowLabelCls}>
                                <span className="flex items-center gap-1">
                                  <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                                </span>
                                <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                              </div>
                              <input
                                className={inputCls}
                                placeholder={t("builder.question")}
                                value={item.q}
                                onChange={(e) => qRow(r, item, { q: e.target.value })}
                              />
                              <div className="mt-2 flex flex-wrap items-end gap-2">
                                <label className="flex-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                                  {t("builder.typeAnswer")}
                                  <input
                                    className={`${inputCls} mt-1`}
                                    placeholder={t("builder.typeAnswer")}
                                    value={item.answer}
                                    onChange={(e) => qRow(r, item, { answer: e.target.value })}
                                  />
                                </label>
                                <label className="w-20 text-xs font-medium text-stone-500 dark:text-stone-400">
                                  {t("builder.points")}
                                  <input
                                    type="number"
                                    className={`${inputCls} mt-1`}
                                    value={item.points}
                                    onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                  />
                                </label>
                              </div>
                              <p className="mt-3 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.alsoAccept")}
                                <span className="ml-1 font-normal text-stone-400 dark:text-stone-500">
                                  — {t("builder.alsoAcceptHint")}
                                </span>
                              </p>
                              <div className="mt-1.5 space-y-1.5">
                                {accept.map((alt, ai) => (
                                  <div key={ai} className="flex items-center gap-2">
                                    <input
                                      className={`${inputCls} flex-1`}
                                      placeholder={t("builder.acceptN", { n: ai + 1 })}
                                      value={alt}
                                      onChange={(e) =>
                                        qRow(r, item, {
                                          accept: accept.map((a, j) => (j === ai ? e.target.value : a)),
                                        })
                                      }
                                    />
                                    <ConfirmDelete
                                      label={t("builder.deleteOption")}
                                      onConfirm={() => qRow(r, item, { accept: accept.filter((_, j) => j !== ai) })}
                                    />
                                  </div>
                                ))}
                              </div>
                              {accept.length < 12 && (
                                <button
                                  onClick={() => qRow(r, item, { accept: [...accept, ""] })}
                                  className={`mt-2 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS} inline-flex items-center gap-1`}
                                >
                                  <Plus size={13} /> {t("builder.addAccept")}
                                </button>
                              )}
                            </div>
                          );
                        }}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("typeit")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* spectrum (slider estimate) */}
                  {r.type === "spectrum" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={inputCls}
                              placeholder={t("builder.question")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 flex flex-wrap gap-2">
                              <label className="flex-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.spectrumLeft")}
                                <input
                                  className={`${inputCls} mt-1`}
                                  value={item.left}
                                  onChange={(e) => qRow(r, item, { left: e.target.value })}
                                />
                              </label>
                              <label className="flex-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.spectrumRight")}
                                <input
                                  className={`${inputCls} mt-1`}
                                  value={item.right}
                                  onChange={(e) => qRow(r, item, { right: e.target.value })}
                                />
                              </label>
                            </div>
                            <label className="mt-2 block text-xs font-medium text-stone-500 dark:text-stone-400">
                              {t("builder.spectrumTarget")} — {item.target}
                              <span className="ml-1 font-normal text-stone-400 dark:text-stone-500">
                                ({t("builder.spectrumHint")})
                              </span>
                              <input
                                type="range"
                                min="0"
                                max="100"
                                step="1"
                                className="mt-1 w-full accent-violet-500"
                                value={item.target}
                                onChange={(e) => qRow(r, item, { target: +e.target.value })}
                              />
                            </label>
                            <div className="mt-2 flex flex-wrap items-end gap-2">
                              <label className="w-28 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.spectrumBand")}
                                <input
                                  type="number"
                                  min="1"
                                  max="50"
                                  className={`${inputCls} mt-1`}
                                  title={t("builder.spectrumBandHint")}
                                  value={item.band}
                                  onChange={(e) =>
                                    qRow(r, item, {
                                      band: Math.max(1, Math.min(50, Math.floor(+e.target.value || 15))),
                                    })
                                  }
                                />
                              </label>
                              <label className="w-20 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.points")}
                                <input
                                  type="number"
                                  className={`${inputCls} mt-1`}
                                  value={item.points}
                                  onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                />
                              </label>
                            </div>
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("spectrum")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* top list (Tenable board) */}
                  {r.type === "toplist" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => {
                          const entries = item.entries || [];
                          return (
                            <div className={panelCls}>
                              <div className={rowLabelCls}>
                                <span className="flex items-center gap-1">
                                  <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                                </span>
                                <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                              </div>
                              <div className="flex flex-wrap items-end gap-2">
                                <input
                                  className={`${inputCls} min-w-40 flex-1`}
                                  placeholder={t("builder.question")}
                                  value={item.q}
                                  onChange={(e) => qRow(r, item, { q: e.target.value })}
                                />
                                <label className="w-20 text-xs font-medium text-stone-500 dark:text-stone-400">
                                  {t("builder.points")}
                                  <input
                                    type="number"
                                    className={`${inputCls} mt-1`}
                                    value={item.points}
                                    onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                                  />
                                </label>
                              </div>
                              <p className="mb-1.5 mt-3 text-xs font-medium text-stone-500 dark:text-stone-400">
                                {t("builder.topEntries")}
                              </p>
                              <SortableList
                                items={entries}
                                getKey={(_, ei) => ei}
                                onReorder={(f, to) => qRow(r, item, { entries: moveItem(entries, f, to) })}
                                gap="space-y-1.5"
                              >
                                {(en, ei, ehp) => (
                                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-stone-200 p-1.5 dark:border-stone-700">
                                    <DragHandle {...ehp} />
                                    <span className="w-6 shrink-0 text-center font-pixel text-[10px] text-stone-400">
                                      {ei + 1}
                                    </span>
                                    <input
                                      className={`${inputCls} min-w-28 flex-1`}
                                      placeholder={t("builder.topEntryN", { n: ei + 1 })}
                                      value={en.name}
                                      onChange={(e) =>
                                        qRow(r, item, {
                                          entries: entries.map((x, j) =>
                                            j === ei ? { ...x, name: e.target.value } : x,
                                          ),
                                        })
                                      }
                                    />
                                    <input
                                      className={`${inputCls} w-28`}
                                      placeholder={t("builder.topValue")}
                                      title={t("builder.topValue")}
                                      value={en.value}
                                      onChange={(e) =>
                                        qRow(r, item, {
                                          entries: entries.map((x, j) =>
                                            j === ei ? { ...x, value: e.target.value } : x,
                                          ),
                                        })
                                      }
                                    />
                                    <input
                                      className={`${inputCls} w-36`}
                                      placeholder={t("builder.topAliases")}
                                      title={t("builder.topAliases")}
                                      value={(en.aliases || []).join(",")}
                                      onChange={(e) =>
                                        qRow(r, item, {
                                          entries: entries.map((x, j) =>
                                            j === ei ? { ...x, aliases: e.target.value.split(",") } : x,
                                          ),
                                        })
                                      }
                                    />
                                    {entries.length > 2 && (
                                      <ConfirmDelete
                                        label={t("builder.deleteOption")}
                                        onConfirm={() => qRow(r, item, { entries: entries.filter((_, j) => j !== ei) })}
                                      />
                                    )}
                                  </div>
                                )}
                              </SortableList>
                              {entries.length < 15 && (
                                <button
                                  onClick={() =>
                                    qRow(r, item, { entries: [...entries, { name: "", aliases: [], value: "" }] })
                                  }
                                  className={`mt-2 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS} inline-flex items-center gap-1`}
                                >
                                  <Plus size={13} /> {t("builder.addTopEntry")}
                                </button>
                              )}
                            </div>
                          );
                        }}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("toplist")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* who knows more (auction) */}
                  {r.type === "whoknows" && (
                    <>
                      <div className="mb-3 flex items-center gap-2">
                        <span className="text-xs text-stone-400 dark:text-stone-500">
                          {t("builder.wkSecsPerAnswer")}
                        </span>
                        <input
                          type="number"
                          min="3"
                          className={`${inputCls} w-24 py-1`}
                          value={r.timer ?? 20}
                          onChange={(e) => setRound(r.id, { timer: Math.max(3, Math.floor(+e.target.value || 20)) })}
                        />
                      </div>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => {
                          const answers = item.answers || [];
                          return (
                            <div className={panelCls}>
                              <div className={rowLabelCls}>
                                <span className="flex items-center gap-1">
                                  <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                                </span>
                                <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                              </div>
                              <input
                                className={inputCls}
                                placeholder={t("builder.question")}
                                value={item.q}
                                onChange={(e) => qRow(r, item, { q: e.target.value })}
                              />
                              <div className="mt-2 flex items-center gap-2 text-xs text-stone-400 dark:text-stone-500">
                                <span>{t("builder.wkPointsPer")}</span>
                                <input
                                  type="number"
                                  min="1"
                                  className={`${inputCls} w-20 py-1`}
                                  value={item.points ?? 1}
                                  onChange={(e) =>
                                    qRow(r, item, { points: Math.max(1, Math.round(+e.target.value) || 1) })
                                  }
                                />
                              </div>
                              <label className="mt-2 inline-flex cursor-pointer select-none items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 rounded accent-indigo-600"
                                  checked={!!item.ordered}
                                  onChange={(e) => qRow(r, item, { ordered: e.target.checked })}
                                />
                                {t("builder.wkOrdered")}
                              </label>
                              <SortableList
                                items={answers}
                                getKey={(_, ai) => ai}
                                onReorder={(f, to) => qRow(r, item, { answers: moveItem(answers, f, to) })}
                                gap="mt-2 space-y-1.5"
                              >
                                {(ans, ai, ahp) => (
                                  <div className="flex items-center gap-1.5">
                                    <DragHandle {...ahp} />
                                    {item.ordered && (
                                      <span className="w-5 shrink-0 text-right text-xs font-bold text-stone-400">
                                        {ai + 1}
                                      </span>
                                    )}
                                    <input
                                      className={`${inputCls} flex-1`}
                                      placeholder={t("builder.wkAnswer")}
                                      value={ans}
                                      onChange={(e) =>
                                        qRow(r, item, {
                                          answers: answers.map((a, j) => (j === ai ? e.target.value : a)),
                                        })
                                      }
                                    />
                                    <button
                                      onClick={() => qRow(r, item, { answers: answers.filter((_, j) => j !== ai) })}
                                      aria-label={t("builder.deleteOption")}
                                      className={`shrink-0 rounded-md border border-stone-200 p-1 text-stone-400 hover:text-red-500 dark:border-stone-700 ${FOCUS}`}
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                )}
                              </SortableList>
                              <button
                                onClick={() => qRow(r, item, { answers: [...answers, ""] })}
                                className={`mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800 ${FOCUS}`}
                              >
                                <Plus size={13} /> {t("builder.wkAddAnswer")}
                              </button>
                            </div>
                          );
                        }}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("whoknows")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* anythingle (Wordle x Guess-Who) */}
                  {r.type === "anythingle" && (
                    <>
                      <p className="mb-3 text-xs text-stone-500 dark:text-stone-400">{t("round.anythingle.desc")}</p>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.questionN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deleteQuestion")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <AnythingleQ q={item} onPatch={(patch) => qRow(r, item, patch)} />
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("anythingle")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addQuestion")}
                      </button>
                    </>
                  )}

                  {/* map */}
                  {r.type === "map" && (
                    <>
                      <SortableList
                        items={r.questions}
                        getKey={(x) => x.id}
                        onReorder={(f, to) => reorderQuestions(r, f, to)}
                        onDuplicate={(f) => dupQuestion(r, f)}
                      >
                        {(item, i, hp) => (
                          <div className={panelCls}>
                            <div className={rowLabelCls}>
                              <span className="flex items-center gap-1">
                                <DragHandle {...hp} /> {t("builder.placeN", { n: i + 1 })}
                              </span>
                              <ConfirmDelete label={t("builder.deletePlace")} onConfirm={() => qDel(r, item)} />
                            </div>
                            <input
                              className={inputCls}
                              placeholder={t("builder.mapQ")}
                              value={item.q}
                              onChange={(e) => qRow(r, item, { q: e.target.value })}
                            />
                            <div className="mt-2 flex gap-2">
                              <input
                                className={inputCls}
                                placeholder={t("builder.locationLabel")}
                                value={item.name}
                                onChange={(e) => qRow(r, item, { name: e.target.value })}
                              />
                              <input
                                type="number"
                                aria-label={t("builder.points")}
                                title={t("builder.points")}
                                className={`${inputCls} w-20`}
                                value={item.points ?? 10}
                                onChange={(e) => qRow(r, item, { points: +e.target.value || 0 })}
                              />
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                              {[
                                { field: "tileLayer", label: t("builder.tvMapLayer") },
                                { field: "phoneTileLayer", label: t("builder.phoneMapLayer") },
                              ].map(({ field, label }) => (
                                <div key={field} className="flex flex-col gap-1">
                                  <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
                                    {label}
                                  </span>
                                  <div className="inline-flex rounded-xl border border-stone-200 p-0.5 dark:border-stone-700">
                                    {[
                                      { k: "map", label: t("builder.layerMap") },
                                      { k: "satellite", label: t("builder.layerSatellite") },
                                    ].map(({ k, label: kl }) => (
                                      <button
                                        key={k}
                                        onClick={() => qRow(r, item, { [field]: k })}
                                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${FOCUS} ${
                                          (item[field] || "map") === k
                                            ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                                            : "text-stone-500 hover:text-stone-700 dark:hover:text-stone-300"
                                        }`}
                                      >
                                        {kl}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="mt-2">
                              <LeafletMap
                                answer={
                                  item.lat != null ? { lat: item.lat, lng: item.lng, label: item.name } : undefined
                                }
                                onPick={(lat, lng) => qRow(r, item, { lat, lng })}
                                onSearchName={(name) => name && qRow(r, item, { name })}
                                tileLayer={item.tileLayer}
                                search
                                mapillary
                                className="h-80"
                              />
                              <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">
                                {item.lat != null
                                  ? t("builder.pinnedAt", { lat: item.lat, lng: item.lng })
                                  : t("builder.clickToPin")}
                              </p>
                            </div>
                            <input
                              className={`${inputCls} mt-2`}
                              placeholder={t("builder.streetUrl")}
                              value={item.street || ""}
                              onChange={(e) => qRow(r, item, { street: e.target.value })}
                            />
                            <p className="mt-1 text-xs text-stone-400 dark:text-stone-500">{t("builder.streetHint")}</p>
                            {item.street && (
                              <MapillaryEmbed
                                street={item.street}
                                className="mt-2 h-56"
                                empty={t("builder.streetBad")}
                              />
                            )}
                          </div>
                        )}
                      </SortableList>
                      <button
                        onClick={() => setRound(r.id, { questions: [...r.questions, makeQuestion("map")] })}
                        className={`mt-3 ${addBtnCls}`}
                      >
                        <Plus size={15} /> {t("builder.addPlace")}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          );
        }}
      </SortableList>

      <div className="mt-6">
        {picker ? (
          <div className={`${cardCls} p-4`}>
            <p className="mb-3 text-sm font-medium text-stone-500 dark:text-stone-400">{t("builder.chooseFormat")}</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TYPES).map(([key, meta]) => {
                const Icon = meta.icon;
                return (
                  <button
                    key={key}
                    onClick={() => addRound(key)}
                    className={`inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium transition hover:border-stone-400 hover:bg-stone-50 dark:border-stone-700 dark:hover:border-stone-500 dark:hover:bg-stone-800 ${FOCUS}`}
                  >
                    <Icon size={16} className="text-stone-500 dark:text-stone-400" /> {t(`round.${key}.label`)}
                  </button>
                );
              })}
              <button
                onClick={() => setPicker(false)}
                className={`rounded-xl px-3 py-2.5 text-sm text-stone-400 transition hover:bg-stone-100 dark:hover:bg-stone-800 ${FOCUS}`}
              >
                {t("common.cancel")}
              </button>
            </div>

            <p className="mb-2 mt-5 text-sm font-medium text-stone-500 dark:text-stone-400">
              {t("builder.fromTemplate")}
            </p>
            <div className="flex flex-wrap gap-2">
              {ROUND_TEMPLATES.map((tpl) => {
                const Icon = TYPES[tpl.type]?.icon || Sparkles;
                return (
                  <button
                    key={tpl.key}
                    onClick={() => addTemplateRound(tpl)}
                    className={`inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-medium transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-stone-700 dark:bg-stone-800/50 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 ${FOCUS}`}
                  >
                    <Icon size={16} className="text-indigo-500" />
                    <span className="truncate">{tpl.round.title}</span>
                  </button>
                );
              })}
            </div>

            <p className="mb-2 mt-5 text-sm font-medium text-stone-500 dark:text-stone-400">{t("builder.orImport")}</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setImporting(true)}
                className={`inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium transition hover:border-stone-400 hover:bg-stone-50 dark:border-stone-700 dark:hover:border-stone-500 dark:hover:bg-stone-800 ${FOCUS}`}
              >
                <FileJson size={16} className="text-stone-500 dark:text-stone-400" /> {t("builder.importRound")}
              </button>
              <button
                onClick={() => setCreating(true)}
                className={`inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-stone-700 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 ${FOCUS}`}
              >
                <Sparkles size={16} className="text-indigo-500" /> {t("builder.creatorRound")}
              </button>
              <button
                onClick={() => setNflOpen(true)}
                className={`inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium transition hover:border-emerald-400 hover:bg-emerald-50 dark:border-stone-700 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-500/10 ${FOCUS}`}
              >
                <span aria-hidden>🏈</span> {t("builder.nflWizard")}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setPicker(true)}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 px-4 py-4 font-medium text-stone-500 transition hover:border-stone-400 hover:text-stone-700 dark:border-stone-700 dark:text-stone-400 dark:hover:border-stone-600 dark:hover:text-stone-200 xmas:bg-white/60 xmas:dark:bg-stone-900/70 ${FOCUS}`}
          >
            <Plus size={18} /> {t("builder.addRound")}
          </button>
        )}
      </div>

      {importing && <RoundImportModal onClose={() => setImporting(false)} onAdd={addImportedRounds} t={t} />}
      {creating && <RoundCreatorModal onClose={() => setCreating(false)} onAdd={addImportedRounds} t={t} />}
      {nflOpen && (
        <NflWizardModal
          onClose={() => setNflOpen(false)}
          onAdd={(round) => {
            // Generated rounds are raw data — normalize (fresh ids) like a template insert.
            const norm = normalizeQuiz({ rounds: [round] })?.rounds?.[0];
            if (norm) setQuiz((prev) => ({ ...prev, rounds: [...prev.rounds, norm] }));
          }}
          t={t}
        />
      )}
      {qImport != null &&
        (() => {
          const r = quiz.rounds.find((x) => x.id === qImport);
          if (!r) return null;
          return (
            <QuestionImportModal
              type={r.type}
              onClose={() => setQImport(null)}
              onAdd={(qs) => addImportedQuestions(r.id, qs)}
              t={t}
            />
          );
        })()}
    </div>
  );
}
