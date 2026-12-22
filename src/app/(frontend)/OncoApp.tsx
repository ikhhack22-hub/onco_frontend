'use client';

import Cartography from './Cartography';
import { regions, facilityTypes, wilayas, type Facility } from '@/lib/geography';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

const icons = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  box: "m12 3 9 5-9 5-9-5 9-5ZM3 8v8l9 5 9-5V8M12 13v8M7.5 5.5l9 5",
  trend: "m3 17 6-6 4 4 8-8m-6 0h6v6",
  swap: "M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0",
  chart: "M4 3v17h17M9 15v-4m5 4V6m5 9v-7",
  chevron: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  search: "M21 21l-4.3-4.3m1.3-5.7a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  filter: "M4 7h16M4 17h16M8 4v6m8 4v6",
  edit: "m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z",
  alert: "M10.3 4.8 3 18a1.4 1.4 0 0 0 1.2 2h15.6a1.4 1.4 0 0 0 1.2-2L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3v.1",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2",
  flask: "M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8",
  pill: "M8 20a5 5 0 0 1-4-8l8-8a5.7 5.7 0 0 1 8 8l-8 8c-1 1-3 1-4 0Zm0-12 8 8",
  cross: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  close: "m6 6 12 12M6 18 18 6",
  menu: "M4 6h16M4 12h16M4 18h16",
  check: "m5 12 4 4L19 6",
  hospital: "M3 21h18M5 21V5h14v16M9 21v-4h6v4M12 8v6m-3-3h6",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 14v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  trash: "M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9",
} as const;
type IconName = keyof typeof icons;
function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}><path d={icons[name]} /></svg>;
}

const FacilityContext = createContext<Facility[]>([]);
const useFacilities = () => useContext(FacilityContext);
type Lot = { id: number; drug: string; dci: string; dose: string; site: number; batch: string; qty: number; expiry: string; monthly: number; minQty: number };
const day = 86400000;
const today = () => new Date();
const dateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function timeLeft(date: string) { return Math.round((startOfDay(new Date(date)).getTime() - startOfDay(today()).getTime()) / day); }
const formatDate = (value: string) => new Intl.DateTimeFormat("fr-DZ", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
const number = (value: number) => new Intl.NumberFormat("fr-DZ").format(value);

// Re-runs `load` on mount, on an interval, and when the tab regains focus
// (so changes/expiries show up without a manual refresh). `load` receives
// `background=true` for refreshes so callers can avoid a loading flicker.
function useAutoRefresh(load: (background?: boolean) => void | Promise<void>, deps: any[], ms = 30000) {
  const fn = useRef(load);
  fn.current = load;
  useEffect(() => {
    let active = true;
    let first = true;
    const run = () => { if (!active) return; const bg = !first; first = false; void fn.current(bg); };
    run();
    const id = window.setInterval(run, ms);
    const onShow = () => { if (document.visibilityState === "visible") run(); };
    window.addEventListener("focus", onShow);
    document.addEventListener("visibilitychange", onShow);
    return () => { active = false; window.clearInterval(id); window.removeEventListener("focus", onShow); document.removeEventListener("visibilitychange", onShow); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// Ticks so time-based status (expiry/coverage) flips without a refresh.
function useNow(ms = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(id); }, [ms]);
  return now;
}
// Suggestions de saisie uniquement : aucune association thérapeutique ni disponibilité officielle.
const demoMedicines = [
  "Abiratérone", "Anastrozole", "Asparaginase", "Atézolizumab", "Azacitidine", "Bendamustine", "Bléomycine",
  "Bortézomib", "Busulfan", "Cabazitaxel", "Capécitabine", "Carboplatine", "Cétuximab", "Cyclophosphamide",
  "Cytarabine", "Dacarbazine", "Dactinomycine", "Daratumumab", "Daunorubicine", "Décitabine", "Docétaxel",
  "Doxorubicine", "Épirubicine", "Étoposide", "Exémestane", "Fludarabine", "Fluorouracile (5-FU)",
  "Fulvestrant", "Hydroxycarbamide", "Ifosfamide", "Imatinib", "Irinotécan", "Lénalidomide", "Létrozole",
  "Melphalan", "Mercaptopurine", "Méthotrexate", "Mitomycine", "Nivolumab", "Olaparib", "Osimertinib",
  "Palbociclib", "Panitumumab", "Pembrolizumab", "Pertuzumab", "Sorafénib", "Sunitinib", "Tamoxifène",
  "Témozolomide", "Topotécan", "Vinblastine", "Vincristine", "Vinorelbine",
];
const demoProtocolLabels = ["ABVD", "AC", "BEP", "CAPOX", "Carboplatine–paclitaxel", "CHOP", "FEC", "FOLFIRI", "FOLFOX", "FOLFIRINOX", "R-CHOP"];
const tumorSites = ["Sein", "Poumon", "Côlon", "Rectum", "Estomac", "Œsophage", "Pancréas", "Foie", "Prostate", "Vessie", "Rein", "Ovaire", "Col de l’utérus", "Endomètre", "Tête et cou", "Peau", "Hématologique"];
const normalizeEntry = (value: string) => value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
function medicineNames(entries: string[]) {
  return [...new Map([...demoMedicines, ...entries].filter(Boolean).map(dci => [normalizeEntry(dci), dci])).values()].sort((a, b) => a.localeCompare(b, "fr"));
}
const usable = (lot: Lot) => timeLeft(lot.expiry) >= 0 ? lot.qty : 0;
const coverage = (lot: Lot) => lot.monthly > 0 ? Math.floor(usable(lot) * 30 / lot.monthly) : null;
const stockStates = ["Rupture imminente", "Stock faible", "Péremption proche", "Excédentaire", "Stock normal"] as const;
type StockState = typeof stockStates[number];
function states(lot: Lot): StockState[] {
  const days = coverage(lot);
  const result: StockState[] = [];
  if (!usable(lot) || (days !== null && days < 10)) result.push("Rupture imminente");
  else if (usable(lot) <= lot.minQty || (days !== null && days < 30)) result.push("Stock faible");
  if (timeLeft(lot.expiry) <= 30) result.push("Péremption proche");
  if (usable(lot) > lot.minQty && days !== null && days > 90 && timeLeft(lot.expiry) > 30) result.push("Excédentaire");
  return result.length ? result : ["Stock normal"];
}
// One palette for every alert/status badge:
// available = green, out of stock = red, almost out = orange, near expiry = purple.
const TONE = {
  green: "bg-[#e7f6ef] text-[#18734f]",
  red: "bg-[#ffeded] text-[#a42d3e]",
  orange: "bg-[#fff1dc] text-[#835013]",
  purple: "bg-[#f3ecff] text-[#674395]",
  blue: "bg-[#e9f1ff] text-[#345897]",
};
function stateTone(state: string): string {
  const key = normalizeEntry(state);
  if (["stock normal", "disponible", "available", "en stock", "in stock", "normal"].includes(key)) return TONE.green;
  if (["rupture imminente", "rupture", "out of stock", "epuise", "rupture de stock"].includes(key)) return TONE.red;
  if (["stock faible", "almost out", "faible", "low stock", "presque epuise"].includes(key)) return TONE.orange;
  if (["peremption proche", "expiring soon", "expiring"].includes(key)) return TONE.purple;
  return TONE.blue;
}
const adminNav: { id: string; title: string; icon: IconName; description: string }[] = [
  { id: "users", title: "Utilisateurs", icon: "users", description: "Gérez les comptes utilisateurs, les rôles et les établissements." },
  { id: "hospitals", title: "Hôpitaux", icon: "hospital", description: "Gérez les établissements hospitaliers (ajout, modification, suppression)." },
  { id: "drugs", title: "Médicaments", icon: "pill", description: "Gérez le catalogue des médicaments (nom commercial, DCI, dosage)." },
  { id: "needs", title: "Besoins", icon: "clock", description: "Gérez les besoins (déclaration, transmission, planification)." },
];
const nav: { id: string; title: string; icon: IconName; description: string }[] = [
  { id: "dashboard", title: "Tableau de bord", icon: "grid", description: "Consultez la situation des stocks et des échanges dans le réseau." },
  { id: "cartographie", title: "Cartographie nationale", icon: "hospital", description: "Explorez le réseau hospitalier d’oncologie par wilaya." },
  { id: "stocks", title: "Gestion des stocks", icon: "box", description: "Suivez les médicaments anticancéreux et leurs lots par établissement." },
  { id: "lots", title: "Gestion des lots", icon: "box", description: "Gérez les lots réels par médicament et établissement." },
  { id: "stock-records", title: "Enregistrements de stock", icon: "box", description: "Gérez la consommation mensuelle par médicament et établissement (total calculé depuis les lots)." },
  { id: "movements", title: "Mouvements de stock", icon: "swap", description: "Consultez l’historique et enregistrez les entrées, sorties et ajustements." },
  { id: "transfers", title: "Transferts", icon: "swap", description: "Gérez les transferts interhospitaliers réels (validation, expédition, réception, annulation)." },
  { id: "forecasts", title: "Prévision des besoins", icon: "trend", description: "Anticipez les besoins mensuels et annuels à partir de la consommation." },
  { id: "exchanges", title: "Échanges interhospitaliers", icon: "swap", description: "Consultez les demandes des établissements et proposez des lots excédentaires." },
  { id: "alerts", title: "Alertes", icon: "bell", description: "Identifiez les risques de rupture, les stocks faibles et les péremptions à traiter." },
  { id: "statistics", title: "Statistiques nationales", icon: "chart", description: "Comparez la consommation et les besoins de votre réseau fictif." },
];
const workspaces = [
  { id: "oncologue", title: "Oncologue", icon: "cross", description: "Consultez les disponibilités et déclarez les besoins en médicaments de votre établissement." },
  { id: "pharmacien", title: "Pharmacien hospitalier", icon: "pill", description: "Rapprochez les besoins déclarés des stocks disponibles et transmettez les demandes à la PCH." },
  { id: "pch", title: "PCH", icon: "box", description: "Pharmacie centrale des hôpitaux · gérez le stock du dépôt central, les transferts vers les hôpitaux et la planification des demandes." },
  { id: "admin-national", title: "Administration nationale", icon: "chart", description: "Supervisez les établissements, les alertes et l’avancement des demandes par région." },
] as const;
type Workspace = typeof workspaces[number]["id"];
const pages = [...adminNav, ...nav, ...workspaces];

function canAccessView(viewId: string, role?: string) {
  if (!role) return viewId === "dashboard";
  if (role === "admin") return true;
  const adminOnly = new Set(["users", "hospitals", "drugs"]);
  if (adminOnly.has(viewId)) return false;
  const workspaceByRole: Record<string, string> = {
    pharmacien: "pharmacien",
    oncologue: "oncologue",
    pch: "pch",
    administration: "admin-national",
  };
  const allowedWorkspaces = new Set([workspaceByRole[role]].filter(Boolean));
  if (workspaces.some(w => w.id === viewId)) return allowedWorkspaces.has(viewId);
  return nav.some(n => n.id === viewId) || viewId === "dashboard";
}
function visibleWorkspacesForRole(role?: string) {
  if (role === "admin") return workspaces;
  const map: Record<string, string> = { pharmacien: "pharmacien", oncologue: "oncologue", pch: "pch", administration: "admin-national" };
  return workspaces.filter(w => w.id === map[role || ""]);
}
function visibleNavForRole(_role?: string) {
  return nav;
}
const primary = "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#087959] px-4 text-sm font-bold text-white transition-colors hover:bg-[#07654c]";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#dce4eb] bg-white px-3 text-sm font-semibold text-[#34455b] hover:bg-[#f2f6f9]";
const field = "min-h-11 w-full rounded-lg border border-[#dce4eb] bg-white px-3 text-sm text-[#263a52]";
const panel = "min-w-0 rounded-xl border border-[#e0e7ee] bg-white shadow-[0_2px_5px_#1a365006]";
const muted = "text-sm text-[#52657a]";

// Therapeutic protocols: demo labels are starting suggestions. Anything added
// through the UI is stored by the API and reused by every subsequent need.
type AddProtocolResult = { ok: boolean; name?: string; message?: string };
const AUTRE_PROTOCOL = "Autre";
const normalizeProtocol = (value: string) => normalizeEntry(value);
function protocolOptions(saved: string[]) {
  return [...new Map([...demoProtocolLabels, ...saved].filter(Boolean).map(value => [normalizeProtocol(value), value])).values()]
    .sort((a, b) => a.localeCompare(b, "fr"));
}

function useProtocolCatalog() {
  const [saved, setSaved] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authFetch("/api/protocols");
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Impossible de charger les protocoles.");
        if (active) setSaved(Array.isArray(json.data) ? json.data.map((p: any) => String(p.name || "")).filter(Boolean) : []);
      } catch (e: any) {
        if (active && e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur.");
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  async function addProtocol(rawName: string): Promise<AddProtocolResult> {
    const name = String(rawName || "").trim();
    if (!name) return { ok: false, message: "Saisissez le libellé du protocole." };
    const known = protocolOptions(saved).find(value => normalizeProtocol(value) === normalizeProtocol(name));
    if (known) return { ok: true, name: known };
    try {
      const res = await authFetch("/api/protocols", { method: "POST", body: JSON.stringify({ name }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 409) return { ok: false, message: json.message || "Impossible d’ajouter le protocole." };
      const created = String(json.data?.name || name);
      setSaved(prev => [...prev.filter(value => normalizeProtocol(value) !== normalizeProtocol(created)), created]);
      return { ok: true, name: created };
    } catch (e: any) {
      if (e?.message === "Session expirée. Veuillez vous reconnecter.") return { ok: false, message: e.message };
      return { ok: false, message: e?.message || "Impossible d’ajouter le protocole." };
    }
  }

  return { protocols: protocolOptions(saved), loading, error, addProtocol };
}

function ProtocolField({ value, onChange, protocols, onAdd, canAdd = true }: {
  value: string;
  onChange: (value: string) => void;
  protocols: string[];
  onAdd: (name: string) => Promise<AddProtocolResult>;
  canAdd?: boolean;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function registerProtocol() {
    setFeedback(null);
    const name = draft.trim();
    if (!name) { setFeedback({ kind: "error", text: "Saisissez le libellé du protocole." }); return; }
    setBusy(true);
    try {
      const result = await onAdd(name);
      if (result.ok) {
        const created = result.name || name;
        onChange(created);
        setDraft(""); setShowAdd(false);
        setFeedback({ kind: "ok", text: `Protocole « ${created} » enregistré. Il sera proposé lors des prochaines déclarations.` });
      } else setFeedback({ kind: "error", text: result.message || "Erreur." });
    } catch (e: any) {
      setFeedback({ kind: "error", text: e?.message || "Erreur." });
    } finally { setBusy(false); }
  }

  return <div className="grid gap-1.5 text-sm font-semibold">
    <span>Protocole thérapeutique</span>
    <div className="flex gap-2">
      <input name="protocol" aria-label="Protocole thérapeutique" className={field} list="need-protocols" value={value} onChange={e => {
        const next = e.target.value;
        onChange(next);
        if (next.trim().toLowerCase() === AUTRE_PROTOCOL.toLowerCase()) setShowAdd(true);
        setFeedback(null);
      }} placeholder="Libellé ou code du protocole" maxLength={80} required />
      {canAdd && <button type="button" className={secondary} onClick={() => setShowAdd(open => !open)} aria-label="Ajouter un nouveau protocole" title="Ajouter un nouveau protocole"><Icon name="plus" size={18} /></button>}
    </div>
    <datalist id="need-protocols">{protocols.map(protocol => <option key={protocol} value={protocol} />)}<option value={AUTRE_PROTOCOL} /></datalist>
    {showAdd && <div className="grid gap-2 rounded-lg border border-[#dce4eb] bg-[#f8fafc] p-3">
      <p className="text-xs font-bold text-[#41556c]">Nouveau protocole — enregistré une fois, réutilisable pour toutes les déclarations suivantes.</p>
      <div className="flex flex-wrap gap-2">
        <input className={`${field} min-w-52 flex-1`} value={draft} onChange={e => { setDraft(e.target.value); setFeedback(null); }} placeholder="Ex. : FOLFOXIRI" maxLength={80} aria-label="Libellé du nouveau protocole" />
        <button type="button" className={primary} onClick={registerProtocol} disabled={busy}>{busy ? "Ajout…" : "Enregistrer le protocole"}</button>
        <button type="button" className={secondary} onClick={() => { setShowAdd(false); setFeedback(null); }}>Annuler</button>
      </div>
      {feedback && <p role={feedback.kind === "error" ? "alert" : undefined} className={`text-xs font-semibold ${feedback.kind === "error" ? "text-[#a42d3e]" : "text-[#125c48]"}`}>{feedback.text}</p>}
    </div>}
  </div>;
}

function Badge({ state }: { state: StockState }) {
  return <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-xs font-bold ${stateTone(state)}`}><span className="size-1.5 rounded-full bg-current" />{state}</span>;
}
function Select({ label, value, change, options, placeholder }: { label: string; value: string; change: (s: string) => void; options: { value: string; label: string }[]; placeholder: string }) {
  return <div className="relative"><select aria-label={label} value={value} onChange={e => change(e.target.value)} className={`${field} appearance-none pr-8`}><option value="">{placeholder}</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select><Icon name="down" size={15} className="pointer-events-none absolute right-3 top-3.5 text-[#52657a]" /></div>;
}
function Art() {
  return <svg aria-hidden="true" viewBox="0 0 310 112" className="pointer-events-none absolute right-0 top-0 hidden h-full w-[310px] sm:block" fill="none">
    <defs><pattern id="demo-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0v18" stroke="#b5dbcb" strokeWidth=".6"/></pattern></defs>
    <path d="M105 0h205v112H105z" fill="url(#demo-grid)" opacity=".65"/><circle cx="214" cy="60" r="77" stroke="#c6e8d9"/><circle cx="214" cy="60" r="55" stroke="#c6e8d9"/><circle cx="214" cy="60" r="38" stroke="#c6e8d9"/>
    <g stroke="#429d80" strokeWidth="1.5" strokeLinejoin="round"><path d="m213 31 31 16v28l-31 16-31-16V47l31-16Z" fill="#e5f6ee"/><path d="m182 47 31 16 31-16m-31 44V63m-16-24 31 16v12l7-4V51l-31-16"/><path d="M155 51h14m-7-7v14m95 14h15m-7.5-7.5v15M254 27h7m-3.5-3.5v7"/></g>
  </svg>;
}
function Metrics({ choose }: { choose?: (s: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useAutoRefresh(async () => {
    try {
      const res = await authFetch("/api/stats/inventory-metrics");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de charger les indicateurs.");
      setData(json.data);
      setError("");
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur."); }
    finally { setLoading(false); }
  }, []);
  if (loading && !data) return <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement des indicateurs...</div>;
  if (error) return <div className={`${panel} p-5 text-sm font-semibold text-[#b64156]`}>{error}</div>;
  const items: { label: string; count: number; note: string; icon: IconName; color: string; filter: string }[] = [
    { label: "Lots en inventaire", count: data?.totalLots ?? 0, note: `${data?.hospitalsTracked ?? 0} établissements suivis`, icon: "box", color: TONE.green, filter: "" },
    { label: "Risque de rupture", count: data?.riskOfRupture ?? 0, note: "Seuil d’alerte atteint ou couverture inférieure à 30 jours", icon: "alert", color: TONE.red, filter: "risk" },
    { label: "Péremption proche", count: data?.expiringSoon ?? 0, note: "Dans les 30 prochains jours ou échus", icon: "clock", color: TONE.purple, filter: "Péremption proche" },
    { label: "Lots excédentaires", count: data?.surplusLots ?? 0, note: "Potentiellement transférables", icon: "swap", color: "bg-[#e6f5ee] text-[#0b7757]", filter: "Excédentaire" },
  ];
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{items.map(item => {
    const body = <><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-semibold text-[#465b72]">{item.label}</p><p className="mt-1 text-[29px] leading-tight font-extrabold tracking-tight tabular-nums">{number(item.count)}</p></div><span className={`grid size-10 shrink-0 place-items-center rounded-lg ${item.color}`}><Icon name={item.icon} size={20} /></span></div><p className={`mt-2 ${muted}`}>{item.note}</p></>;
    return choose ? <button key={item.label} onClick={() => choose(item.filter)} className={`${panel} p-4 text-left transition-colors hover:border-[#70ad99]`}>{body}</button> : <div key={item.label} className={`${panel} p-4`}>{body}</div>;
  })}</div>;
}
function DashboardOverview() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertError, setAlertError] = useState("");
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [historyMonths, setHistoryMonths] = useState<{ label: string; total: number }[]>([]);
  useAutoRefresh(async () => {
    try {
      const [aRes, hRes] = await Promise.all([authFetch("/api/stats/alerts"), authFetch("/api/stats/consumption-history")]);
      const aJson = await aRes.json();
      if (!aRes.ok) throw new Error(aJson.message || "Impossible de charger les alertes.");
      setAlerts(Array.isArray(aJson.data?.alerts) ? aJson.data.alerts.slice(0, 3) : []);
      const hJson = await hRes.json().catch(() => ({}));
      if (hRes.ok && Array.isArray(hJson.data?.months)) {
        setHistoryMonths(hJson.data.months.map((m: any) => ({ label: m.label, total: Number(m.total) || 0 })));
      }
      setAlertError("");
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setAlertError(e.message || "Erreur."); }
    finally { setLoadingAlerts(false); }
  }, []);
  return <>
    <Metrics />
    <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <History months={historyMonths} />
      <section className={`${panel} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold">Alertes de stock</h2><a href="#alerts" className={secondary}>Tout voir</a></div>
        <div className="mt-2 divide-y divide-[#e9eef3]">
          {loadingAlerts && <p className={`py-3 ${muted}`}>Chargement...</p>}
          {alertError && <p className="py-3 text-sm font-semibold text-[#b64156]">{alertError}</p>}
          {!loadingAlerts && !alertError && alerts.length === 0 && <p className={`py-3 ${muted}`}>Aucune alerte en cours.</p>}
          {!loadingAlerts && !alertError && alerts.map((a, i) => <div key={`${a.lot?.id || i}-${a.type}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><div><p className="text-sm font-bold">{a.drug?.name || "Médicament"}</p><p className={muted}>{a.hospital?.name || "—"}</p></div><Badge state={a.type as any} /></div>)}
        </div>
      </section>
    </div>
  </>;
}

function Stock({ initialSite = "" }: { initialSite?: string }) {
  const facilities = useFacilities();
  const [rawLots, setRawLots] = useState<any[]>([]);
  const [stockRows, setStockRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("");
  const [site, setSite] = useState(initialSite);
  const [state, setState] = useState("");
  const [page, setPage] = useState(1);

  useNow(); // re-render so time-based states (expiry/coverage) update live
  useAutoRefresh(async () => {
    try {
      const [lotsRes, stocksRes] = await Promise.all([authFetch('/api/lots'), authFetch('/api/stocks')]);
      const lotsJson = await lotsRes.json();
      const stocksJson = await stocksRes.json().catch(() => ({}));
      if (!lotsRes.ok) throw new Error(lotsJson.message || 'Impossible de charger les lots.');
      setRawLots(Array.isArray(lotsJson.data) ? lotsJson.data : []);
      setStockRows(stocksRes.ok && Array.isArray(stocksJson.data) ? stocksJson.data : []);
      setError("");
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur."); }
    finally { setLoading(false); }
  }, []);

  const mapped: (Lot & { _hid: string; _hospitalName: string; _city: string; _region: string })[] = useMemo(() => {
    const stockMap = new Map<string, number>();
    for (const s of stockRows) {
      const hid = String(s.hospital?._id || s.hospital || "");
      const did = String(s.drug?._id || s.drug || "");
      stockMap.set(`${hid}|${did}`, Number(s.monthlyConsumption || 0));
    }
    return rawLots.map((l: any, idx: number) => {
      const hid = String(l.hospital?._id || l.hospital || "");
      const did = String(l.drug?._id || l.drug || "");
      const siteIndex = facilities.findIndex(f => f.id === hid);
      const monthly = stockMap.get(`${hid}|${did}`) || 0;
      return {
        id: idx + 1,
        drug: l.drug?.name || "—",
        dci: l.drug?.dci || "—",
        dose: l.drug?.dosage || "—",
        site: siteIndex >= 0 ? siteIndex : -1,
        batch: l.batchNumber || "—",
        qty: Number(l.quantity || 0),
        minQty: Number(l.minQuantity ?? 10),
        expiry: String(l.expiryDate || "").slice(0, 10),
        monthly,
        _hid: hid,
        _hospitalName: l.hospital?.name || "—",
        _city: l.hospital?.city || "",
        _region: l.hospital?.region || l.hospital?.name || "",
      };
    });
  }, [rawLots, stockRows, facilities]);

  const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'");
  const filtered = mapped.filter(l => {
    const f = l.site >= 0 ? facilities[l.site] : null;
    const status = states(l);
    const regionVal = f?.region || l._region;
    const siteVal = l.site >= 0 ? String(l.site) : "";
    const name = f?.name || l._hospitalName;
    const city = f?.city || l._city;
    return normalize(`${l.drug} ${l.dci} ${name} ${city} ${l.batch}`).includes(normalize(query.trim()))
      && (!region || regionVal === region)
      && (!site || siteVal === site)
      && (!state || (state === "risk" ? status.some(s => s === "Rupture imminente" || s === "Stock faible") : status.some(s => s === state)));
  });
  const size = 6, pagesCount = Math.max(1, Math.ceil(filtered.length / size)), current = Math.min(page, pagesCount), start = (current - 1) * size;
  function reset() { setQuery(""); setRegion(""); setSite(""); setState(""); setPage(1); }

  if (loading && rawLots.length === 0) return <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement...</div>;
  if (error && rawLots.length === 0) return <div className={`${panel} p-5 text-sm font-semibold text-[#b64156]`}>{error}</div>;

  return <>
    <Metrics choose={s => { setState(s); setPage(1); }} />
    <section aria-labelledby="inventory" className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5 pb-4">
        <div><h2 id="inventory" className="text-lg font-extrabold tracking-tight">Inventaire des médicaments</h2><p className={`mt-0.5 ${muted}`}>Disponibilité, couverture et péremption par lot.</p><details className={`mt-1 ${muted}`}><summary className="flex min-h-11 w-fit cursor-pointer items-center gap-1.5 font-semibold text-[#087558]"><Icon name="down" size={15} /> Règles de couverture et d’alerte</summary><p className="max-w-2xl pb-1">Couverture par lot : unités non périmées × 30 ÷ consommation mensuelle, arrondie à l’entier inférieur. Rupture imminente sous 10 jours de couverture ou si aucune unité n’est utilisable ; stock faible (stock presque épuisé) dès que le stock disponible atteint le seuil d’alerte du lot (10 unités par défaut, modifiable lors de l’ajout du lot), ou de 10 à 29 jours de couverture. Les lots échus ou à échéance dans les 30 jours sont signalés. Au-delà de 90 jours de couverture et si le stock est au-dessus du seuil d’alerte du lot, les unités dépassant trois mois de consommation peuvent être proposées si le lot n’expire pas dans les 30 jours, déduction faite des réservations.</p></details></div>
        <span className="rounded-full bg-[#edf2f7] px-3 py-1 text-xs font-bold text-[#405670]">{filtered.length} {filtered.length === 1 ? "lot" : "lots"}</span>
      </div>
      <div className="grid gap-2.5 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-[minmax(215px,1.45fr)_minmax(115px,.68fr)_minmax(145px,.95fr)_minmax(140px,.85fr)_auto]">
        <label className="relative"><Icon name="search" size={18} className="pointer-events-none absolute top-[13px] left-3 text-[#52657a]" /><input aria-label="Rechercher un médicament, une DCI ou un établissement" className={`${field} pl-9 placeholder:text-[#52657a]`} placeholder="Médicament, DCI, établissement…" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} /></label>
        <Select label="Région" value={region} change={v => { setRegion(v); setSite(""); setPage(1); }} options={regions.map(r => ({ value: r, label: r }))} placeholder="Toutes les régions" />
        <Select label="Établissement" value={site} change={v => { setSite(v); setPage(1); }} options={facilities.flatMap((f, i) => !region || f.region === region ? [{ value: String(i), label: f.name }] : [])} placeholder="Tous les établissements" />
        <Select label="État du stock" value={state} change={v => { setState(v); setPage(1); }} options={[{ value: "risk", label: "Risque de rupture" }, ...stockStates.map(s => ({ value: s, label: s }))]} placeholder="Tous les états" />
        <button className={secondary} onClick={reset}><Icon name="filter" size={16} /> Réinitialiser</button>
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau des lots défilable">
        <table className="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead className="border-y border-[#e3eaf1] bg-[#f5f8fb] text-[#41556c]"><tr>{["Médicament / DCI", "Établissement", "N° de lot", "Disponible", "Péremption", "Couverture", "État du stock"].map((h, i) => <th key={h} scope="col" className={`px-2 py-3 font-semibold whitespace-nowrap ${i === 0 ? "pl-5" : ""}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-[#e9eef3]">{filtered.slice(start, start + size).map((l, idx) => {
            const f = l.site >= 0 ? facilities[l.site] : null;
            const status = states(l);
            const days = coverage(l);
            const name = f?.name || l._hospitalName;
            const city = f?.city || l._city;
            const reg = f?.region || l._region;
            return <tr key={`${l.batch}-${idx}`} className="hover:bg-[#f8fbfd]">
              <td className="py-2.5 pr-2 pl-5"><div className="flex items-center gap-2.5"><span className="hidden size-8 shrink-0 place-items-center rounded-lg bg-[#edf3f9] text-[#365a82] xl:grid"><Icon name="pill" size={16} /></span><div><div className="font-bold">{l.drug}</div><div className={`${muted} whitespace-nowrap`}>{l.dci} · {l.dose}</div></div></div></td>
              <td className="px-2 py-2.5"><div className="font-semibold">{name}</div><div className={muted}>{city}{reg ? ` · ${reg}` : ""}</div></td>
              <td className="px-2 py-2.5 whitespace-nowrap"><span className="rounded-md bg-[#f0f4f8] px-1.5 py-1 text-xs font-bold tracking-wide text-[#40536c]">{l.batch}</span></td>
              <td className="px-2 py-2.5 tabular-nums"><span className="font-bold">{number(usable(l))}</span> <span className={muted}>u.</span>{usable(l) !== l.qty && <div className={muted}>{number(l.qty)} total</div>}</td>
              <td className={`px-2 py-2.5 whitespace-nowrap ${status.includes("Péremption proche") ? "font-semibold text-[#805015]" : ""}`}>{l.expiry ? formatDate(l.expiry) : "—"}</td>
              <td className="px-2 py-2.5 whitespace-nowrap"><div className="font-bold">{days === null ? "—" : `${days} j`}</div><div className={muted}>{number(l.monthly)} u./mois</div></td>
              <td className="px-2 py-2.5"><div className="flex flex-col items-start gap-1">{status.map(s => <Badge state={s} key={s} />)}</div></td>
            </tr>;
          })}</tbody>
        </table>
        {!filtered.length && <div className="p-10 text-center"><p className="font-bold">Aucun lot ne correspond à vos critères.</p><button className={`${secondary} mt-3`} onClick={reset}>Effacer les filtres</button></div>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e3eaf1] px-5 py-2">
        <p className={muted}>{filtered.length ? `${start + 1}–${Math.min(start + size, filtered.length)} sur ${filtered.length} lots` : "0 lot"}</p>
        <div className="flex items-center gap-1"><button disabled={current <= 1} aria-label="Page précédente" onClick={() => setPage(current - 1)} className="grid size-11 place-items-center rounded-lg hover:bg-[#edf3f9] disabled:text-[#7a8695] disabled:hover:bg-transparent"><Icon name="chevron" size={17} className="rotate-180" /></button><span className="rounded-md bg-[#e8f5ef] px-3 py-1.5 text-sm font-bold text-[#086349]">{current} / {pagesCount}</span><button disabled={current >= pagesCount} aria-label="Page suivante" onClick={() => setPage(current + 1)} className="grid size-11 place-items-center rounded-lg hover:bg-[#edf3f9] disabled:text-[#7a8695] disabled:hover:bg-transparent"><Icon name="chevron" size={17} /></button></div>
      </footer>
    </section>
  </>;
}

function History({ base = 0, months }: { base?: number; months?: { label: string; total: number }[] }) {
  const series = (months && months.length)
    ? months.map(m => ({ month: m.label, value: Number(m.total) || 0 }))
    : [.75, .84, .80, .94, .88, 1].map((factor, i) => {
        const d = new Date(today().getFullYear(), today().getMonth() - 6 + i, 1);
        return { month: new Intl.DateTimeFormat("fr-DZ", { month: "short" }).format(d), value: Math.round(base * factor) };
      });
  const max = Math.max(1, ...series.map(s => s.value));
  return <section className={`${panel} p-5`}><h2 className="text-lg font-extrabold">Évolution de la consommation</h2><p className={`mt-1 ${muted}`}>Six derniers mois (sorties de stock)</p><div className="mt-5 grid grid-cols-6 gap-2 sm:gap-5" role="img" aria-label={series.map(s => `${s.month} : ${s.value} unités`).join(", ")}>{series.map((s, i) => <div aria-hidden="true" key={`${s.month}-${i}`} className="flex min-w-0 flex-col items-center justify-end gap-2"><div className="flex h-35 w-full flex-col items-center justify-end border-b border-[#dce4eb]"><span className="mb-1 text-xs font-bold text-[#405670]">{number(s.value)}</span><div className={`w-3/4 max-w-18 rounded-t-md ${i === series.length - 1 ? "bg-[#087959]" : "bg-[#94caba]"}`} style={{ height: `${s.value / max * 76}%` }} /></div><span className="text-xs font-semibold text-[#52657a]">{s.month}</span></div>)}</div></section>;
}
function SimpleTable({ title, headers, rows }: { title: string; headers: string[]; rows: ReactNode[][] }) {
  return <section className={`${panel} overflow-hidden`}><h2 className="px-5 py-4 text-lg font-extrabold">{title}</h2>{rows.length ? <div className="overflow-x-auto" role="region" tabIndex={0} aria-label={title}><table className="w-full min-w-[580px] text-left text-sm"><thead className="border-y border-[#e3eaf1] bg-[#f5f8fb] text-[#41556c]"><tr>{headers.map(h => <th scope="col" key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-[#e9eef3]">{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="px-5 py-2.5">{cell}</td>)}</tr>)}</tbody></table></div> : <p className={`px-5 pb-5 ${muted}`}>Aucun résultat pour cette sélection.</p>}</section>;
}
function Forecast() {
  const [site, setSite] = useState("");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useAutoRefresh(async () => {
    try {
      const qs = site ? `?hospital=${encodeURIComponent(site)}` : "";
      const res = await authFetch(`/api/stats/forecasts${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de charger les prévisions.");
      setData(json.data);
      setError("");
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur."); }
    finally { setLoading(false); }
  }, [site]);
  const [hospitalOptions, setHospitalOptions] = useState<any[]>([]);
  useAutoRefresh(async () => { try { const r = await authFetch('/api/hospitals'); const j = await r.json(); if (r.ok) setHospitalOptions(Array.isArray(j.data) ? j.data : []); } catch {} }, []);
  const items = data?.items || [];
  return <>
    <div className="max-w-xs"><Select label="Prévisions par établissement" placeholder="Tous les établissements" value={site} change={setSite} options={hospitalOptions.map((h: any) => ({ value: h._id, label: h.name }))} /></div>
    {loading && <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement...</div>}
    {error && <div className={`${panel} p-5 text-sm font-semibold text-[#b64156]`}>{error}</div>}
    {!loading && !error && <>
      <div className="grid gap-4 sm:grid-cols-2">{[[ "Besoin mensuel estimé", data?.totalMonthlyNeed || 0 ], [ "Besoin annuel estimé", data?.totalAnnualNeed || 0 ]].map(([label, value]) => <div key={String(label)} className={`${panel} p-5`}><p className={muted}>{label}</p><p className="mt-2 text-3xl font-extrabold">{number(Number(value))} <span className="text-sm">unités</span></p></div>)}</div>
      <SimpleTable title="Projections par établissement · consommation de référence × période" headers={["Établissement", "Médicament / dosage", "Mensuel", "Annuel", "Couverture estimée"]} rows={items.map((it: any) => {
        const days = it.estimatedCoverageDays;
        return [it.hospital?.name || "—", `${it.drug?.dci || it.drug?.name || "—"} · ${it.drug?.dosage || "—"}`, number(it.monthlyNeed || 0), number(it.annualNeed || 0), days === null || days === undefined ? "—" : <span className="flex flex-wrap items-center gap-2">{days} j {days < 30 && <Badge state={days < 10 ? "Rupture imminente" : "Stock faible"} />}</span>];
      })} />
    </>}
  </>;
}
function Statistics() {
  const [mode, setMode] = useState("Médicament");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useAutoRefresh(async () => {
    try {
      const res = await authFetch("/api/stats/consumption");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de charger les statistiques.");
      setData(json.data);
      setError("");
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur."); }
    finally { setLoading(false); }
  }, []);
  const values = mode === "Région"
    ? (data?.byRegion || []).map((r: any) => ({ name: r.region || "Inconnue", value: r.monthlyConsumption || 0 }))
    : mode === "Établissement"
    ? (data?.byHospital || []).map((h: any) => ({ name: h.name || "—", value: h.monthlyConsumption || 0 }))
    : (data?.byDrug || []).map((d: any) => ({ name: d.dci || d.name || "—", value: d.monthlyConsumption || 0 }));
  const max = Math.max(1, ...values.map((v: any) => v.value));
  return <>
    {loading && <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement...</div>}
    {error && <div className={`${panel} p-5 text-sm font-semibold text-[#b64156]`}>{error}</div>}
    {!loading && !error && <section className={`${panel} p-5`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-extrabold">{mode === "Région" ? "Besoins par région" : mode === "Établissement" ? "Comparaison entre établissements" : "Consommation par médicament"}</h2><p className={muted}>Unités par mois · données réelles (stocks)</p><p className="mt-1 text-sm text-[#52657a]">Total mensuel: <span className="font-semibold">{number(data?.totalMonthlyConsumption || 0)} u.</span> · annuel: <span className="font-semibold">{number(data?.totalAnnualConsumption || 0)} u.</span></p></div>
        <div role="group" aria-label="Regrouper les statistiques" className="flex flex-wrap gap-1">{["Médicament", "Région", "Établissement"].map(m => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={`${secondary} aria-pressed:bg-[#e2f4eb] aria-pressed:text-[#085a43]`}>{m}</button>)}</div>
      </div>
      <div className="space-y-4">{values.length === 0 && <p className={muted}>Aucune donnée.</p>}{values.map((v: any) => <div key={v.name}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="font-semibold">{v.name}</span><span>{number(v.value)} u.</span></div><div className="h-2.5 overflow-hidden rounded-full bg-[#edf3f8]"><div className="h-full rounded-full bg-[#168265]" style={{ width: `${v.value / max * 100}%` }} /></div></div>)}</div>
    </section>}
  </>;
}
function Alerts() {
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const types = ["Rupture imminente", "Stock faible", "Péremption proche"];
  useNow();
  useAutoRefresh(async () => {
    try {
      const qs = filter ? `?type=${encodeURIComponent(filter)}` : "";
      const res = await authFetch(`/api/stats/alerts${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de charger les alertes.");
      setRows(Array.isArray(json.data?.alerts) ? json.data.alerts : []);
      setError("");
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur."); }
    finally { setLoading(false); }
  }, [filter]);
  return <>
    <div className="max-w-xs"><Select label="Type d’alerte" value={filter} change={setFilter} placeholder="Toutes les alertes" options={types.map(t => ({ value: t, label: t }))} /></div>
    {loading && <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement...</div>}
    {error && <div className={`${panel} p-5 text-sm font-semibold text-[#b64156]`}>{error}</div>}
    {!loading && !error && <SimpleTable title={`Alertes automatiques · ${rows.length}`} headers={["Niveau", "Médicament / Lot", "Établissement", "Détail"]} rows={rows.map((a) => [
      <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${stateTone(a.type)}`}>{a.type}</span>,
      `${a.drug?.name || "—"} · ${a.lot?.batchNumber || "—"}`,
      a.hospital?.name || "—",
      a.detail || "—",
    ])} />}
  </>;
}

type NeedStage = "Déclaré" | "Transmis à la PCH" | "Planifié" | "Livré";
const stageOptions: NeedStage[] = ["Déclaré", "Transmis à la PCH", "Planifié", "Livré"];
function StageBadge({ stage }: { stage: NeedStage }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${stage === "Planifié" || stage === "Livré" ? "bg-[#e7f6ef] text-[#18734f]" : stage === "Transmis à la PCH" ? "bg-[#e9f1ff] text-[#345897]" : "bg-[#fff1dc] text-[#835013]"}`}>{stage}</span>;
}
function HospitalSupervisionTable() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useAutoRefresh(async () => {
    try {
      const res = await authFetch('/api/stats/hospital-supervision');
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Impossible de charger la supervision.');
      setRows(Array.isArray(json.data?.items) ? json.data.items : []);
      setError("");
    } catch (e: any) { if (e?.message !== 'Session expirée. Veuillez vous reconnecter.') setError(e.message || 'Erreur.'); }
    finally { setLoading(false); }
  }, []);
  if (loading) return <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement...</div>;
  if (error) return <div className={`${panel} p-5 text-sm font-semibold text-[#b64156]`}>{error}</div>;
  return <SimpleTable title="Supervision des établissements" headers={["Établissement", "Région", "Lots en inventaire", "Lots à surveiller", "Transferts non planifiés", "Transferts planifiés/terminés"]} rows={rows.map((r: any) => [r.hospital?.name || '—', r.hospital?.region || '—', r.lotsInInventory ?? 0, r.lotsToMonitor ?? 0, r.transfersNonPlanifies ?? 0, r.transfersPlanifies ?? 0])} />;
}

type ApiLot = {
  _id: string;
  drug?: { name?: string; dci?: string; dosage?: string } | string;
  hospital?: { _id?: string; name?: string; region?: string } | string;
  batchNumber?: string;
  quantity?: number;
  expiryDate?: string;
};
type ApiAlert = {
  type: string;
  lot?: { id?: string; batchNumber?: string; expiryDate?: string };
  drug?: { name?: string };
  hospital?: { id?: string; name?: string; region?: string };
};

function WorkspacePage({ role, userRole }: { role: Workspace; userRole?: string }) {
  const facilities = useFacilities();
  const [site, setSite] = useState("");
  const [region, setRegion] = useState("");
  const [stage, setStage] = useState("");
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [realNeeds, setRealNeeds] = useState<any[]>([]);
  const [needsLoading, setNeedsLoading] = useState(true);
  const [needsError, setNeedsError] = useState("");
  const [needsNotice, setNeedsNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [dci, setDci] = useState("");
  const [protocol, setProtocol] = useState("");
  const [savingNeed, setSavingNeed] = useState(false);
  const { protocols, addProtocol } = useProtocolCatalog();
  const [apiLots, setApiLots] = useState<ApiLot[]>([]);
  const [apiAlerts, setApiAlerts] = useState<ApiAlert[]>([]);
  const [stockLoading, setStockLoading] = useState(true);
  const [stockError, setStockError] = useState("");
  const oncology = role === "oncologue", pharmacy = role === "pharmacien", pch = role === "pch", admin = role === "admin-national";
  const canAct = userRole === "admin" || userRole === role || (role === "admin-national" && userRole === "administration");
  const currentUser = useMemo(() => { try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; } }, []);
  const myHospitalId = currentUser?.hospital?._id || currentUser?.hospital || "";

  async function loadNeeds() {
    try {
      setNeedsLoading(true); setNeedsError("");
      const res = await authFetch("/api/needs");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de charger les besoins.");
      setRealNeeds(Array.isArray(json.data) ? json.data : []);
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setNeedsError(e.message || "Erreur."); }
    finally { setNeedsLoading(false); }
  }
  useAutoRefresh(loadNeeds, []);
  useAutoRefresh(async () => { try { const r = await authFetch("/api/hospitals"); const j = await r.json(); if (r.ok) setHospitals(Array.isArray(j.data) ? j.data : []); } catch {} }, []);
  async function loadStock() {
    if (!oncology && !pharmacy && !pch && !admin) { setStockLoading(false); return; }
    try {
      const [lotsRes, alertsRes] = await Promise.all([
        (oncology || pharmacy) ? authFetch("/api/lots") : Promise.resolve(null),
        authFetch("/api/stats/alerts"),
      ]);
      if (lotsRes) {
        const lj = await lotsRes.json();
        if (!lotsRes.ok) throw new Error(lj.message || "Impossible de charger les lots.");
        setApiLots(Array.isArray(lj.data) ? lj.data : []);
      }
      const aj = await alertsRes.json();
      if (!alertsRes.ok) throw new Error(aj.message || "Impossible de charger les alertes.");
      setApiAlerts(Array.isArray(aj.data?.alerts) ? aj.data.alerts : []);
      setStockError("");
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setStockError(e.message || "Erreur.");
    } finally { setStockLoading(false); }
  }
  useAutoRefresh(loadStock, [oncology, pharmacy, pch, admin]);

  const inScope = (h: any) => {
    const id = h?._id || h?.id || h;
    const reg = h?.region;
    return (!site || id === site) && (!region || reg === region);
  };
  const scopedNeeds = realNeeds.filter((n: any) => inScope(n.hospital) && (!pch || !["Déclaré", "Livré"].includes(n.status)));
  const visibleNeeds = scopedNeeds.filter((n: any) => !stage || n.status === stage);
  const hospitalScopeMatch = (h?: { _id?: string; id?: string; region?: string } | string | null) => {
    if (!h) return !site && !region;
    const id = typeof h === "string" ? h : (h._id || h.id || "");
    const reg = typeof h === "string" ? "" : (h.region || "");
    return (!site || id === site) && (!region || reg === region);
  };
  const apiLotHospital = (l: ApiLot) => typeof l.hospital === "string" ? { _id: l.hospital, name: "—", region: "" } : (l.hospital || { _id: "", name: "—", region: "" });
  const apiLotDci = (l: ApiLot) => typeof l.drug === "string" ? "" : (l.drug?.dci || "");
  const apiLotDose = (l: ApiLot) => typeof l.drug === "string" ? "" : (l.drug?.dosage || "");
  const names = oncology ? medicineNames(apiLots.map(apiLotDci)) : [];
  const presentations = oncology ? [...new Set(apiLots.filter(l => normalizeEntry(apiLotDci(l)) === normalizeEntry(dci)).map(apiLotDose).filter(Boolean))] : [];
  const availabilityRows = oncology ? (() => {
    const groups = new Map<string, { hospital: string; label: string; qty: number }>();
    for (const l of apiLots) {
      const h = apiLotHospital(l);
      if (!hospitalScopeMatch(h)) continue;
      const expiry = String(l.expiryDate || "").slice(0, 10);
      const qty = expiry && timeLeft(expiry) < 0 ? 0 : Number(l.quantity || 0);
      const key = `${h._id || ""}|${normalizeEntry(apiLotDci(l))}|${normalizeEntry(apiLotDose(l))}`;
      const prev = groups.get(key);
      groups.set(key, { hospital: h.name || "—", label: `${apiLotDci(l) || "—"} · ${apiLotDose(l) || "—"}`, qty: (prev?.qty ?? 0) + qty });
    }
    return [...groups.values()];
  })() : [];
  const usableStockForNeed = (n: any) => apiLots.reduce((sum, l) => {
    const lh = typeof l.hospital === "string" ? l.hospital : (l.hospital?._id || "");
    const hid = typeof n.hospital === "string" ? n.hospital : (n.hospital?._id || "");
    const expiry = String(l.expiryDate || "").slice(0, 10);
    if (lh !== hid || (expiry && timeLeft(expiry) < 0)) return sum;
    if (normalizeEntry(apiLotDci(l)) !== normalizeEntry(n.dci)) return sum;
    if (normalizeEntry(apiLotDose(l)) !== normalizeEntry(n.dosage)) return sum;
    return sum + Number(l.quantity || 0);
  }, 0);
  const alertRows = (oncology || pharmacy || pch || admin) ? (() => {
    const groups = new Map<string, { hospital: string; label: string; expiry: string; types: string[] }>();
    for (const a of apiAlerts) {
      const h = a.hospital;
      if (!hospitalScopeMatch(h)) continue;
      const key = a.lot?.id || `${a.drug?.name || ""}|${a.lot?.batchNumber || ""}|${h?.id || ""}`;
      const prev = groups.get(key);
      const types = prev ? [...prev.types] : [];
      if (!types.includes(a.type)) types.push(a.type);
      groups.set(key, {
        hospital: h?.name || "—",
        label: `${a.drug?.name || "—"} · ${a.lot?.batchNumber || "—"}`,
        expiry: a.lot?.expiryDate ? String(a.lot.expiryDate).slice(0, 10) : "",
        types,
      });
    }
    return [...groups.values()];
  })() : [];
  const cards: { label: string; count: number; icon: IconName }[] = admin ? [
    { label: "Établissements dans le périmètre", count: hospitals.filter((h: any) => inScope(h)).length || facilities.length, icon: "hospital" },
    { label: "Lots à surveiller", count: alertRows.length, icon: "bell" },
    { label: "Demandes non planifiées", count: scopedNeeds.filter((n: any) => n.status !== "Planifié").length, icon: "clock" },
  ] : [
    { label: pch ? "Demandes reçues" : "Besoins déclarés", count: scopedNeeds.length, icon: "grid" },
    { label: pch ? "À planifier" : "En cours de traitement", count: scopedNeeds.filter((n: any) => n.status !== "Planifié").length, icon: "clock" },
    { label: "Réapprovisionnements planifiés", count: scopedNeeds.filter((n: any) => n.status === "Planifié").length, icon: "check" },
  ];
  async function submitNeed(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const enteredDci = text("medicine"), dose = text("dose"), localization = text("localization"), protocol = text("protocol");
    if (!enteredDci || !dose || !localization || !protocol) {
      setFormError("Renseignez la DCI, la présentation, la localisation et le libellé du protocole.");
      return;
    }
    if (protocol.trim().toLowerCase() === AUTRE_PROTOCOL.toLowerCase()) {
      setFormError("Ajoutez le nouveau protocole avant d’enregistrer le besoin.");
      return;
    }
    setSavingNeed(true); setFormError(""); setNeedsNotice("");
    try {
      const hospital = (userRole === "oncologue") ? myHospitalId : text("hospital");
      const body: any = {
        hospital,
        dci: names.find(name => normalizeEntry(name) === normalizeEntry(enteredDci)) ?? enteredDci,
        dosage: dose,
        quantity: Number(data.get("qty")),
        dueDate: text("due"),
        localization,
        protocol,
        cycles: Number(data.get("cycles")),
      };
      const res = await authFetch("/api/needs", { method: "POST", body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible d’enregistrer le besoin.");
      setNeedsNotice("Besoin enregistré.");
      setDci(""); setProtocol(""); form.reset();
      await loadNeeds();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setFormError(e.message || "Erreur.");
    } finally { setSavingNeed(false); }
  }

  async function transmitNeedApi(id: string) {
    setNeedsError(""); setNeedsNotice("");
    try {
      const res = await authFetch(`/api/needs/${id}/transmit`, { method: "PATCH" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de transmettre le besoin.");
      setNeedsNotice("Besoin transmis à la PCH.");
      await loadNeeds();
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setNeedsError(e.message || "Erreur."); }
  }

  async function fulfillNeedApi(id: string) {
    setNeedsError(""); setNeedsNotice("");
    try {
      const res = await authFetch(`/api/needs/${id}/fulfill`, { method: "PATCH", body: JSON.stringify({}) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de livrer le besoin.");
      setNeedsNotice("Besoin livré depuis le stock de l’établissement.");
      await Promise.all([loadNeeds(), loadStock()]);
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setNeedsError(e.message || "Erreur."); }
  }

  async function planNeedApi(id: string, plannedDate: string) {
    setNeedsError(""); setNeedsNotice("");
    try {
      const res = await authFetch(`/api/needs/${id}/plan`, { method: "PATCH", body: JSON.stringify({ plannedDate }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Impossible de planifier le besoin.");
      setNeedsNotice("Besoin planifié.");
      await loadNeeds();
    } catch (e: any) { if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setNeedsError(e.message || "Erreur."); }
  }
  return <>
    <div className="grid gap-4 sm:grid-cols-3">{cards.map(card => <div className={`${panel} flex items-start justify-between gap-3 p-4`} key={card.label}>
      <div><p className="text-sm font-semibold text-[#465b72]">{card.label}</p><p className="mt-1 text-[29px] leading-tight font-extrabold tabular-nums">{number(card.count)}</p></div>
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#e6f5ee] text-[#087558]"><Icon name={card.icon} /></span>
    </div>)}</div>
    {oncology && !canAct && <p className={`${panel} p-4 text-sm text-[#52657a]`}>Lecture seule : connectez-vous avec le rôle oncologue (ou admin) pour déclarer un besoin.</p>}
    {oncology && canAct && <section className={`${panel} p-5`}>
      <h2 className="text-lg font-extrabold">Déclarer un besoin</h2>
      <p className={`mt-1 ${muted}`}>Renseignez un besoin logistique agrégé pour l’établissement, sans donnée permettant d’identifier un patient.</p>
      <form onSubmit={submitNeed} className="mt-4 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1.5 text-sm font-semibold">Établissement
          {userRole === "oncologue" ? <input className={`${field} bg-[#f7f9fc]`} value={currentUser?.hospital?.name || "Mon hôpital"} disabled /> : <select name="hospital" className={field} defaultValue={myHospitalId} required><option value="" disabled>Sélectionner</option>{hospitals.map((h: any) => <option key={h._id} value={h._id}>{h.name}</option>)}</select>}
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">Médicament (DCI)<input name="medicine" className={field} list="need-medicines" value={dci} onChange={e => setDci(e.target.value)} placeholder="Saisir une DCI" maxLength={80} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Dosage de la présentation<input key={normalizeEntry(dci)} name="dose" className={field} list="need-presentations" placeholder="Inscrit sur le conditionnement" maxLength={80} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Localisation tumorale<input name="localization" className={field} list="need-localizations" placeholder="Ex. : sein" maxLength={80} required /></label>
        <ProtocolField value={protocol} onChange={setProtocol} protocols={protocols} onAdd={addProtocol} canAdd={userRole === "admin" || userRole === "oncologue" || userRole === "pch" || userRole === "administration"} />
        <label className="grid gap-1.5 text-sm font-semibold">Nombre de cures prévues<input name="cycles" className={field} type="number" min={1} max={1000000} step={1} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Quantité (unités)<input className={field} name="qty" type="number" min={1} max={1000000} step={1} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Date souhaitée<input className={field} name="due" type="date" min={dateInput(today())} max="2100-12-31" required /></label>
        <datalist id="need-medicines">{names.map(name => <option key={name} value={name} />)}</datalist>
        <datalist id="need-presentations">{presentations.map(dose => <option key={dose} value={dose} />)}</datalist>
        <datalist id="need-localizations">{tumorSites.map(value => <option key={value} value={value} />)}</datalist>
        <p className={`${muted} sm:col-span-2 xl:col-span-4`}>Les suggestions de démonstration ne constituent pas un référentiel algérien validé. Choisissez « Autre » pour enregistrer un nouveau protocole : il sera conservé et proposé lors des prochaines déclarations. Le protocole reste un libellé, sans recommandation ni calcul de dose.</p>
        {formError && <p role="alert" className="text-sm font-semibold text-[#a42d3e] sm:col-span-2 xl:col-span-4">{formError}</p>}
        <button type="submit" className={`${primary} justify-self-start sm:col-span-2 xl:col-span-4`}><Icon name="plus" size={18} /> Enregistrer le besoin</button>
      </form>
    </section>}
    <div className={`${panel} flex flex-wrap items-end gap-3 p-4`}>
      <div className="min-w-44 flex-1 sm:flex-none"><Select label="Filtrer par région" value={region} change={v => { setRegion(v); setSite(""); }} options={regions.map(r => ({ value: r, label: r }))} placeholder="Toutes les régions" /></div>
      <div className="min-w-52 flex-1 sm:flex-none"><Select label="Filtrer par établissement" value={site} change={setSite} options={hospitals.filter((h: any) => !region || h.region === region).map((h: any) => ({ value: h._id, label: h.name }))} placeholder="Tous les établissements" /></div>
      <div className="min-w-44 flex-1 sm:flex-none"><Select label="Filtrer les besoins par statut" value={stage} change={setStage} options={stageOptions.filter(s => !pch || !["Déclaré", "Livré"].includes(s)).map(s => ({ value: s, label: s }))} placeholder="Tous les statuts" /></div>
    </div>
    {needsNotice && <div className="rounded-lg border border-[#b9ded0] bg-[#f3fbf7] px-4 py-3 text-sm font-semibold text-[#125c48]">{needsNotice}</div>}
    {needsError && <div className="rounded-lg border border-[#f2c9d1] bg-[#fff5f7] px-4 py-3 text-sm font-semibold text-[#b64156]">{needsError}</div>}
    {needsLoading && <div className={`${panel} p-5 text-sm text-[#52657a]`}>Chargement des besoins...</div>}
    {!needsLoading && <SimpleTable title={`${pch ? "Demandes de réapprovisionnement" : "Suivi des besoins"} · ${visibleNeeds.length}`}
      headers={["Établissement", "Médicament / dosage", "Localisation · protocole · cures", "Quantité", "Date souhaitée", "Statut", "Date planifiée", ...(pharmacy ? ["Stock utilisable", ...(canAct ? ["Action"] : [])] : pch && canAct ? ["Action"] : [])]}
      rows={visibleNeeds.map((n: any) => {
        const due = n.dueDate ? String(n.dueDate).slice(0, 10) : "";
        const planned = n.plannedDate ? String(n.plannedDate).slice(0, 10) : "";
        const pharmacyAction = n.status === "Déclaré" ? <div className="flex flex-wrap gap-1.5">
          <button className={`${secondary} whitespace-nowrap`} onClick={() => fulfillNeedApi(n._id)}>Livrer</button>
          <button className={`${secondary} whitespace-nowrap`} onClick={() => transmitNeedApi(n._id)}>Transmettre à la PCH</button>
        </div> : "—";
        const planning = n.status === "Transmis à la PCH" ? <form className="flex min-w-36 flex-wrap gap-1.5" onSubmit={e => { e.preventDefault(); planNeedApi(n._id, String(new FormData(e.currentTarget).get("planned"))); }}>
          <input className={field} type="date" name="planned" aria-label={`Date planifiée pour ${n.dci}`} min={dateInput(today())} max="2100-12-31" required />
          <button className={secondary} type="submit">Planifier</button>
        </form> : "—";
        const context = n.protocol ? <div className="min-w-32"><div className="font-semibold">{n.protocol}</div><div className={muted}>{n.localization || "—"} · {number(n.cycles ?? 0)} {(n.cycles ?? 0) === 1 ? "cure" : "cures"}</div></div> : "Non renseigné";
        return [n.hospital?.name || "—", `${n.dci} · ${n.dosage || "—"}`, context, `${number(n.quantity || 0)} u.`, due ? formatDate(due) : "—", <StageBadge stage={n.status} />, planned ? <span>{formatDate(planned)}{due && planned > due && <span className="block font-semibold text-[#835013]">Après la date souhaitée</span>}</span> : "—", ...(pharmacy ? [`${number(usableStockForNeed(n))} u.`, ...(canAct ? [pharmacyAction] : [])] : pch && canAct ? [planning] : [])];
      })} />}
    {(oncology || pharmacy || pch) && (stockLoading
      ? <div className={`${panel} p-4 text-sm text-[#52657a]`}>Chargement des données de stock...</div>
      : stockError
      ? <div className={`${panel} p-4 text-sm font-semibold text-[#b64156]`}>{stockError}</div>
      : <SimpleTable
          title={oncology ? "Disponibilités par établissement" : "Lots à surveiller"}
          headers={oncology ? ["Établissement", "Médicament / dosage", "Stock utilisable"] : ["Établissement", "Médicament / lot", "Péremption", "État", "Action"]}
          rows={oncology
            ? availabilityRows.map(r => [r.hospital, r.label, `${number(r.qty)} u.`])
            : alertRows.map(r => [r.hospital, r.label, r.expiry ? formatDate(r.expiry) : "—", <div className="flex flex-wrap gap-1">{r.types.map(t => <Badge key={t} state={t as StockState} />)}</div>, <a className={secondary} href="#lots">Ouvrir les lots réels</a>])}
        />)}
    {admin && <HospitalSupervisionTable />}
    <div className="flex flex-wrap gap-2">
      {oncology && <a className={secondary} href="#forecasts">Voir les prévisions</a>}
      {pharmacy && <><a className={secondary} href="#stocks">Ouvrir les stocks</a><a className={secondary} href="#exchanges">Gérer les échanges</a></>}
      {pch && <><a className={secondary} href="#stocks">Ouvrir le stock du dépôt central</a><a className={secondary} href="#transfers">Gérer les transferts</a><p className={`${muted} self-center`}>La planification n’envoie aucune commande et ne modifie pas les stocks.</p></>}
      {admin && <><a className={secondary} href="#statistics">Consulter les statistiques nationales</a><a className={secondary} href="#alerts">Consulter les alertes</a></>}
    </div>
  </>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const TOKEN_KEY = "onco_token";
const USER_KEY = "onco_user";

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}
function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
async function authFetch(path: string, init: RequestInit = {}) {
  const token = getToken();
  const headers = new Headers(init.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (res.status === 401) {
    clearSession();
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }
  return res;
}

type SessionUser = { role?: string; hospital?: any; pchDepot?: any } | null;
function getSessionUser(): SessionUser {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; }
}
function sessionHospitalId(session: SessionUser): string {
  // PCH owns the central depot but does not belong to a care hospital.
  if (session?.role === "pch") {
    const d = session?.pchDepot;
    if (d) return typeof d === "string" ? d : (d._id || "");
    // legacy fallback (older sessions stored depot as hospital)
    if (session?.hospital) return typeof session.hospital === "string" ? session.hospital : (session.hospital._id || "");
    return "";
  }
  if (!session?.hospital) return "";
  return typeof session.hospital === "string" ? session.hospital : (session.hospital._id || "");
}
function ownStockLabel(session: SessionUser, myHospitalId: string): string {
  if (session?.role === "pch") return session?.pchDepot?.name || session?.hospital?.name || "Dépôt central PCH";
  return session?.hospital?.name || myHospitalId || "Votre stock";
}
// Pharmacien (assigned hospital) and PCH (central depot) each own a scoped stock.
const isOwnStockRole = (role?: string) => role === "pharmacien" || role === "pch";
const canManageStock = (role?: string) => role === "admin" || isOwnStockRole(role);

const roles = ["admin", "pharmacien", "oncologue", "pch", "administration"] as const;
type Role = typeof roles[number];
type UserRow = { _id?: string; id?: string; name: string; email: string; role: Role; hospital?: { _id: string; name: string; city?: string; kind?: string } | string | null; pchDepot?: { _id: string; name: string; isPchDepot?: boolean } | null };
type HospitalRow = { _id: string; name: string; city?: string; kind?: string; isPchDepot?: boolean };
type DrugRow = { _id: string; name: string; dci: string; dosage: string };
type LotRow = {
  _id: string;
  drug?: { _id: string; name?: string; dci?: string; dosage?: string } | string;
  hospital?: { _id: string; name?: string; city?: string; region?: string } | string;
  batchNumber: string;
  quantity: number;
  minQuantity?: number;
  expiryDate: string;
};
type StockRow = {
  _id: string;
  drug?: { _id: string; name?: string; dci?: string; dosage?: string } | string;
  hospital?: { _id: string; name?: string; city?: string; region?: string } | string;
  monthlyConsumption: number;
  totalQuantity?: number;
};
type MovementRow = {
  _id: string;
  drug?: { _id: string; name?: string; dci?: string; dosage?: string } | string;
  hospital?: { _id: string; name?: string } | string;
  lot?: { _id: string; batchNumber?: string; quantity?: number } | string;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  previousQuantity?: number | null;
  actualQuantity?: number | null;
  difference?: number | null;
  reason?: string | null;
  performedBy?: { _id: string; name?: string; email?: string; role?: string } | string | null;
  movementDate?: string;
  createdAt?: string;
};
type TransferRow = {
  _id: string;
  drug?: { _id: string; name?: string; dci?: string; dosage?: string } | string;
  fromHospital?: { _id: string; name?: string } | string;
  toHospital?: { _id: string; name?: string } | string;
  lot?: { _id: string; batchNumber?: string; quantity?: number } | string;
  destinationLot?: { _id: string; batchNumber?: string; quantity?: number } | string | null;
  quantity: number;
  status: "PENDING" | "PROPOSED" | "VALIDATED" | "IN_TRANSIT" | "COMPLETED" | "CANCELLED";
  note?: string | null;
  requestedBy?: { name?: string; email?: string } | string | null;
  validatedBy?: { name?: string; email?: string } | string | null;
  dispatchedBy?: { name?: string; email?: string } | string | null;
  receivedBy?: { name?: string; email?: string } | string | null;
  cancelledBy?: { name?: string; email?: string } | string | null;
  requestedAt?: string; validatedAt?: string; dispatchedAt?: string; receivedAt?: string; cancelledAt?: string; completedAt?: string; createdAt?: string;
};

type HospitalForm = { name: string; city: string; region: string; kind: string; wilaya: string; services: string; address: string; demoSlot: string };
const emptyHospital: HospitalForm = { name: "", city: "", region: "Centre", kind: "CHU", wilaya: "", services: "", address: "", demoSlot: "" };

function HospitalsAdmin() {
  const [items, setItems] = useState<HospitalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<HospitalForm>(emptyHospital);
  const [saving, setSaving] = useState(false);

  async function load(background = false) {
    if (!background) setLoading(true);
    setError("");
    try {
      const res = await authFetch("/api/hospitals");
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Impossible de charger les hôpitaux.");
      setItems(data.data || []);
    } catch (e: any) {
      setError(e.message || "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }

  useAutoRefresh(load, []);

  function resetForm() {
    setEditingId(null);
    setForm(emptyHospital);
  }

  function startEdit(h: any) {
    setEditingId(h._id);
    setForm({
      name: h.name || "",
      city: h.city || "",
      region: h.region || "Centre",
      kind: h.kind || "CHU",
      wilaya: h.wilaya || "",
      services: h.services || "",
      address: h.address || "",
      demoSlot: h.demoSlot === null || h.demoSlot === undefined ? "" : String(h.demoSlot),
    });
    setNotice("");
    setError("");
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload: any = {
        ...form,
        demoSlot: form.demoSlot === "" ? null : Number(form.demoSlot),
        services: form.services || null,
        address: form.address || null,
      };
      const path = editingId ? `/api/hospitals/${editingId}` : "/api/hospitals";
      const method = editingId ? "PATCH" : "POST";
      const res = await authFetch(path, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok || data.status !== "success") throw new Error(data.message || "Erreur lors de l'enregistrement.");
      setNotice(editingId ? "Hôpital mis à jour." : "Hôpital créé.");
      resetForm();
      await load();
    } catch (e: any) {
      setError(e.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer cet hôpital ?")) return;
    setError("");
    setNotice("");
    try {
      const res = await authFetch(`/api/hospitals/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la suppression.");
      }
      setNotice("Hôpital supprimé.");
      if (editingId === id) resetForm();
      await load();
    } catch (e: any) {
      setError(e.message || "Erreur lors de la suppression.");
    }
  }

  return <div className="space-y-5">
    <div className="grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
      <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">{editingId ? "Modifier l'hôpital" : "Ajouter un hôpital"}</h2>
        <p className={`mt-1 ${muted}`}>{editingId ? "Mettez à jour les informations de l'établissement." : "Ajoutez un établissement hospitalier."}</p>
        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Nom</label><input className={field} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nom de l'hôpital" required /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Ville</label><input className={field} value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Ville" required /></div>
            <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Wilaya</label>
              <div className="relative"><select className={`${field} appearance-none pr-8`} value={form.wilaya} onChange={e => setForm({ ...form, wilaya: e.target.value })} required><option value="">Sélectionner</option>{wilayas.map(w => <option key={w.code} value={w.name}>{w.code} - {w.name}</option>)}</select><Icon name="down" size={15} className="pointer-events-none absolute right-3 top-3.5 text-[#52657a]" /></div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Région</label>
              <div className="relative"><select className={`${field} appearance-none pr-8`} value={form.region} onChange={e => setForm({ ...form, region: e.target.value })}>{regions.map(r => <option key={r} value={r}>{r}</option>)}</select><Icon name="down" size={15} className="pointer-events-none absolute right-3 top-3.5 text-[#52657a]" /></div>
            </div>
            <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Type</label>
              <div className="relative"><select className={`${field} appearance-none pr-8`} value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}>{facilityTypes.map(t => <option key={t} value={t}>{t}</option>)}</select><Icon name="down" size={15} className="pointer-events-none absolute right-3 top-3.5 text-[#52657a]" /></div>
            </div>
          </div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Services</label><input className={field} value={form.services} onChange={e => setForm({ ...form, services: e.target.value })} placeholder="Services (optionnel)" /></div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Adresse</label><input className={field} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Adresse (optionnel)" /></div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Demo slot</label><input className={field} type="number" value={form.demoSlot} onChange={e => setForm({ ...form, demoSlot: e.target.value })} placeholder="Optionnel" /></div>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-lg bg-[#eaf7f1] px-3 py-2 text-sm text-[#125c48]">{notice}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className={primary}>{saving ? "Enregistrement..." : editingId ? "Mettre à jour" : "Créer l'hôpital"}</button>
            {editingId && <button type="button" onClick={resetForm} className={secondary}>Annuler</button>}
          </div>
        </form>
      </section>

      <section className={`${panel} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-extrabold">Liste des hôpitaux</h2><p className={`mt-1 ${muted}`}>{items.length} établissement{items.length > 1 ? "s" : ""}</p></div>
          <button onClick={() => void load()} className={secondary}>Actualiser</button>
        </div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : items.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun hôpital.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead><tr className="border-b border-[#e9eef3] text-[#52657a]"><th className="py-2.5 pr-3 font-semibold">Nom</th><th className="py-2.5 pr-3 font-semibold">Ville</th><th className="py-2.5 pr-3 font-semibold">Wilaya</th><th className="py-2.5 pr-3 font-semibold">Région</th><th className="py-2.5 pr-3 font-semibold">Type</th><th className="py-2.5 font-semibold">Actions</th></tr></thead>
              <tbody className="divide-y divide-[#e9eef3]">
                {items.map((h: any) => <tr key={h._id}>
                  <td className="py-3 pr-3 font-semibold text-[#263a52]">{h.name}</td>
                  <td className="py-3 pr-3 text-[#52657a]">{h.city}</td>
                  <td className="py-3 pr-3 text-[#52657a]">{h.wilaya}</td>
                  <td className="py-3 pr-3 text-[#52657a]">{h.region}</td>
                  <td className="py-3 pr-3"><span className="inline-flex rounded-full bg-[#eef4fb] px-2 py-1 text-xs font-bold text-[#345897]">{h.kind}</span></td>
                  <td className="py-3">
                    <div className="flex gap-1">
                      <button onClick={() => startEdit(h)} className="grid size-9 place-items-center rounded-lg text-[#425870] hover:bg-[#edf3f9]" aria-label={`Modifier ${h.name}`}><Icon name="edit" size={17} /></button>
                      <button onClick={() => remove(h._id)} className="grid size-9 place-items-center rounded-lg text-[#b64156] hover:bg-[#ffeded]" aria-label={`Supprimer ${h.name}`}><Icon name="trash" size={17} /></button>
                    </div>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  </div>;
}

function LotsPage() {
  const session = getSessionUser();
  const role = session?.role || "";
  const myHospitalId = sessionHospitalId(session);
  const isScoped = isOwnStockRole(role);
  const canManage = canManageStock(role);
  const scopeLabel = ownStockLabel(session, myHospitalId);

  const [lots, setLots] = useState<LotRow[]>([]);
  const [drugs, setDrugs] = useState<DrugRow[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterHospital, setFilterHospital] = useState("");
  const [filterDrug, setFilterDrug] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ drug: "", hospital: "", batchNumber: "", quantity: "", minQuantity: "10", expiryDate: "" });

  function hid(v: any) { return typeof v === "string" ? v : (v?._id || ""); }
  function hname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function dname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function ddci(v: any) { return typeof v === "string" ? "" : (v?.dci || ""); }
  function ddosage(v: any) { return typeof v === "string" ? "" : (v?.dosage || ""); }

  async function loadRefs() {
    try {
      const [dr, hr] = await Promise.all([
        authFetch("/api/drugs"),
        (!isScoped ? authFetch("/api/hospitals?includePchDepot=true") : Promise.resolve(null)),
      ]);
      if (dr) {
        const dd = await dr.json();
        if (dr.ok) setDrugs(Array.isArray(dd.data) ? dd.data : []);
      }
      if (hr) {
        const hd = await hr.json();
        if (hr.ok) setHospitals(Array.isArray(hd.data) ? hd.data : []);
      }
    } catch {
      // refs are optional for listing; form will show errors on submit
    }
  }

  async function load(background = false) {
    if (!background) setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      const h = isScoped ? myHospitalId : filterHospital;
      if (h) params.set("hospital", h);
      if (filterDrug) params.set("drug", filterDrug);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await authFetch(`/api/lots${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Impossible de charger les lots.");
      setLots(Array.isArray(data.data) ? data.data : []);
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadRefs(); }, []);
  useAutoRefresh(load, [filterHospital, filterDrug]);

  function resetForm() {
    setEditingId(null);
    setForm({ drug: "", hospital: isScoped ? myHospitalId : "", batchNumber: "", quantity: "", minQuantity: "10", expiryDate: "" });
  }

  function startEdit(l: LotRow) {
    setEditingId(l._id);
    setForm({
      drug: hid(l.drug),
      hospital: hid(l.hospital),
      batchNumber: l.batchNumber || "",
      quantity: String(l.quantity ?? ""),
      minQuantity: String(l.minQuantity ?? 10),
      expiryDate: l.expiryDate ? new Date(l.expiryDate).toISOString().slice(0, 10) : "",
    });
    setNotice(""); setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const payload: any = {
        batchNumber: form.batchNumber,
        quantity: Number(form.quantity),
        minQuantity: form.minQuantity === "" ? 10 : Number(form.minQuantity),
        expiryDate: form.expiryDate,
      };
      let url = "/api/lots";
      let method = "POST";
      if (editingId) {
        url = `/api/lots/${editingId}`;
        method = "PATCH";
        // drug/hospital cannot be changed by backend
      } else {
        payload.drug = form.drug;
        payload.hospital = isScoped ? myHospitalId : form.hospital;
      }
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Erreur lors de l'enregistrement.");
      setNotice(editingId ? "Lot mis à jour." : "Lot créé.");
      resetForm();
      await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer ce lot ?")) return;
    setError(""); setNotice("");
    try {
      const res = await authFetch(`/api/lots/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la suppression.");
      }
      if (editingId === id) resetForm();
      setNotice("Lot supprimé.");
      await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de la suppression.");
    }
  }

  const inputCls = field;
  return <div className="space-y-5">
    <div className={`${panel} p-4`}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5 text-sm font-semibold">
          <span>Filtrer par médicament</span>
          <select aria-label="Filtrer par médicament" value={filterDrug} onChange={e => setFilterDrug(e.target.value)} className={`${inputCls} min-w-[220px]`}>
            <option value="">Tous les médicaments</option>
            {drugs.map(d => <option key={d._id} value={d._id}>{d.name} — {d.dci} ({d.dosage})</option>)}
          </select>
        </div>
        {!isScoped && <div className="grid gap-1.5 text-sm font-semibold">
          <span>Filtrer par hôpital</span>
          <select aria-label="Filtrer par hôpital" value={filterHospital} onChange={e => setFilterHospital(e.target.value)} className={`${inputCls} min-w-[220px]`}>
            <option value="">Tous les hôpitaux</option>
            {hospitals.map(h => <option key={h._id} value={h._id}>{h.name}{h.city ? ` (${h.city})` : ""}</option>)}
          </select>
        </div>}
        {isScoped && <div className="text-sm text-[#52657a]"><span className="font-semibold">{role === "pch" ? "Dépôt central :" : "Hôpital :"}</span> {hospitals.find(h => h._id === myHospitalId)?.name || scopeLabel}</div>}
        <button type="button" onClick={() => load()} className={secondary}><Icon name="search" size={16} /> Actualiser</button>
      </div>
    </div>

    <div className={`grid gap-5 ${canManage ? "xl:grid-cols-[420px_minmax(0,1fr)]" : ""}`}>
      {canManage && <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">{editingId ? "Modifier le lot" : "Ajouter un lot"}</h2>
        <p className={`mt-1 ${muted}`}>{editingId ? "Modifier numéro de lot, quantité, seuil d’alerte ou date de péremption (médicament/hôpital non modifiables)." : "Créer un lot réel pour un médicament et un hôpital, avec son seuil d’alerte."}</p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className="grid gap-1.5 text-sm font-semibold">Médicament
            <select required disabled={!!editingId} value={form.drug} onChange={e => setForm({ ...form, drug: e.target.value })} className={`${inputCls} disabled:bg-[#f4f7fb]`}>
              <option value="">Sélectionner un médicament</option>
              {drugs.map(d => <option key={d._id} value={d._id}>{d.name} — {d.dci} ({d.dosage})</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">{role === "pch" ? "Dépôt central PCH" : "Hôpital"}
            {isScoped
              ? <input value={scopeLabel} disabled className={`${inputCls} disabled:bg-[#f4f7fb]`} />
              : <select required disabled={!!editingId} value={form.hospital} onChange={e => setForm({ ...form, hospital: e.target.value })} className={`${inputCls} disabled:bg-[#f4f7fb]`}>
                  <option value="">Sélectionner un hôpital</option>
                  {hospitals.map(h => <option key={h._id} value={h._id}>{h.name}{h.city ? ` (${h.city})` : ""}</option>)}
                </select>}
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Numéro de lot<input required value={form.batchNumber} onChange={e => setForm({ ...form, batchNumber: e.target.value })} className={inputCls} placeholder="Ex. : BATCH-2026-001" /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold">Quantité<input required type="number" min={0} value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className={inputCls} placeholder="0" /></label>
            <label className="grid gap-1.5 text-sm font-semibold">Date de péremption<input required type="date" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} className={inputCls} /></label>
          </div>
          <label className="grid gap-1.5 text-sm font-semibold">Seuil d’alerte (quantité minimale)
            <input required type="number" min={0} max={1000000} step={1} value={form.minQuantity} onChange={e => setForm({ ...form, minQuantity: e.target.value })} className={inputCls} placeholder="10" />
            <span className={`${muted} text-xs font-normal`}>Une alerte « Stock faible » s’affiche dès que le stock disponible atteint ce niveau ou passe en dessous. Par défaut : 10 unités.</span>
          </label>
          {error && <p className="text-sm font-semibold text-[#b64156]">{error}</p>}
          {notice && <p className="text-sm font-semibold text-[#087558]">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className={primary}><Icon name={editingId ? "check" : "plus"} size={18} /> {saving ? "Enregistrement..." : editingId ? "Enregistrer" : "Ajouter le lot"}</button>
            {editingId && <button type="button" onClick={() => { resetForm(); setError(""); setNotice(""); }} className={secondary}>Annuler</button>}
          </div>
        </form>
      </section>}

      <section className={`${panel} p-5`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">Lots</h2>
          <span className={muted}>{lots.length} lot(s)</span>
        </div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : lots.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun lot trouvé.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[940px] text-sm">
              <thead>
                <tr className="border-b border-[#e1e8ef] text-left text-[#52657a]">
                  <th className="py-2 pr-3 font-semibold">Médicament</th>
                  <th className="py-2 pr-3 font-semibold">Hôpital</th>
                  <th className="py-2 pr-3 font-semibold">Lot</th>
                  <th className="py-2 pr-3 font-semibold">Quantité</th>
                  <th className="py-2 pr-3 font-semibold">Seuil d’alerte</th>
                  <th className="py-2 pr-3 font-semibold">Péremption</th>
                  {canManage && <th className="py-2 font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {lots.map(l => {
                  const exp = l.expiryDate ? new Date(l.expiryDate) : null;
                  const expired = exp ? exp < new Date(new Date().toISOString().slice(0,10)) : false;
                  return <tr key={l._id} className="border-b border-[#edf2f7] align-top">
                    <td className="py-3 pr-3"><p className="font-semibold text-[#16283f]">{dname(l.drug)}</p><p className="text-xs text-[#52657a]">{ddci(l.drug)}{ddosage(l.drug) ? ` · ${ddosage(l.drug)}` : ""}</p></td>
                    <td className="py-3 pr-3 text-[#425870]">{hname(l.hospital)}</td>
                    <td className="py-3 pr-3 font-medium text-[#16283f]">{l.batchNumber}</td>
                    <td className="py-3 pr-3 text-[#425870]">{l.quantity}</td>
                    <td className="py-3 pr-3 text-[#425870]">{l.minQuantity ?? 10}</td>
                    <td className="py-3 pr-3"><span className={expired ? "font-semibold text-[#b64156]" : "text-[#425870]"}>{exp ? exp.toLocaleDateString("fr-FR") : "—"}</span>{expired && <span className="ml-2 rounded-full bg-[#ffeded] px-2 py-0.5 text-xs font-semibold text-[#b64156]">Expiré</span>}</td>
                    {canManage && <td className="py-3">
                      <div className="flex gap-1">
                        <button onClick={() => startEdit(l)} className="grid size-9 place-items-center rounded-lg text-[#425870] hover:bg-[#edf3f9]" aria-label={`Modifier le lot ${l.batchNumber}`}><Icon name="edit" size={17} /></button>
                        <button onClick={() => remove(l._id)} className="grid size-9 place-items-center rounded-lg text-[#b64156] hover:bg-[#ffeded]" aria-label={`Supprimer le lot ${l.batchNumber}`}><Icon name="trash" size={17} /></button>
                      </div>
                    </td>}
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
        {!canManage && <p className={`mt-4 text-xs ${muted}`}>Lecture seule pour votre rôle. La création/modification est réservée à l&apos;admin, au pharmacien (son hôpital) et à la PCH (son dépôt central).</p>}
      </section>
    </div>
  </div>;
}

function StocksPage() {
  const session = getSessionUser();
  const role = session?.role || "";
  const myHospitalId = sessionHospitalId(session);
  const isScoped = isOwnStockRole(role);
  const canManage = canManageStock(role);
  const scopeLabel = ownStockLabel(session, myHospitalId);

  const [rows, setRows] = useState<StockRow[]>([]);
  const [drugs, setDrugs] = useState<DrugRow[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterHospital, setFilterHospital] = useState("");
  const [filterDrug, setFilterDrug] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ drug: "", hospital: "", monthlyConsumption: "0" });

  function hid(v: any) { return typeof v === "string" ? v : (v?._id || ""); }
  function hname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function dname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function ddci(v: any) { return typeof v === "string" ? "" : (v?.dci || ""); }
  function ddosage(v: any) { return typeof v === "string" ? "" : (v?.dosage || ""); }

  async function loadRefs() {
    try {
      const [dr, hr] = await Promise.all([authFetch("/api/drugs"), (!isScoped ? authFetch("/api/hospitals?includePchDepot=true") : Promise.resolve(null))]);
      if (dr) { const d = await dr.json(); if (dr.ok) setDrugs(Array.isArray(d.data) ? d.data : []); }
      if (hr) { const d = await hr.json(); if (hr.ok) setHospitals(Array.isArray(d.data) ? d.data : []); }
    } catch {}
  }

  async function load(background = false) {
    if (!background) setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      const h = isScoped ? myHospitalId : filterHospital;
      if (h) params.set("hospital", h);
      if (filterDrug) params.set("drug", filterDrug);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await authFetch(`/api/stocks${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Impossible de charger les stocks.");
      setRows(Array.isArray(data.data) ? data.data : []);
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur de chargement.");
    } finally { setLoading(false); }
  }

  useEffect(() => { loadRefs(); }, []);
  useAutoRefresh(load, [filterHospital, filterDrug]);

  function resetForm() { setEditingId(null); setForm({ drug: "", hospital: isScoped ? myHospitalId : "", monthlyConsumption: "0" }); }
  function startEdit(r: StockRow) {
    setEditingId(r._id);
    setForm({ drug: hid(r.drug), hospital: hid(r.hospital), monthlyConsumption: String(r.monthlyConsumption ?? 0) });
    setNotice(""); setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload: any = { monthlyConsumption: Number(form.monthlyConsumption) };
      let url = "/api/stocks"; let method = "POST";
      if (editingId) { url = `/api/stocks/${editingId}`; method = "PATCH"; }
      else { payload.drug = form.drug; payload.hospital = isScoped ? myHospitalId : form.hospital; }
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Erreur lors de l'enregistrement.");
      setNotice(editingId ? "Stock mis à jour." : "Stock créé.");
      resetForm(); await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de l'enregistrement.");
    } finally { setSaving(false); }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer cet enregistrement de stock ?")) return;
    setError(""); setNotice("");
    try {
      const res = await authFetch(`/api/stocks/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) { const d = await res.json().catch(() => ({})); throw new Error(d.message || "Erreur lors de la suppression."); }
      if (editingId === id) resetForm();
      setNotice("Stock supprimé."); await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de la suppression.");
    }
  }

  return <div className="space-y-5">
    <div className={`${panel} p-4 flex flex-wrap items-end gap-3`}>
      <div className="grid gap-1.5 text-sm font-semibold"><span>Filtrer par médicament</span>
        <select aria-label="Filtrer par médicament" value={filterDrug} onChange={e => setFilterDrug(e.target.value)} className={`${field} min-w-[220px]`}>
          <option value="">Tous les médicaments</option>
          {drugs.map(d => <option key={d._id} value={d._id}>{d.name} — {d.dci} ({d.dosage})</option>)}
        </select>
      </div>
      {!isScoped && <div className="grid gap-1.5 text-sm font-semibold"><span>Filtrer par hôpital</span>
        <select aria-label="Filtrer par hôpital" value={filterHospital} onChange={e => setFilterHospital(e.target.value)} className={`${field} min-w-[220px]`}>
          <option value="">Tous les hôpitaux</option>
          {hospitals.map(h => <option key={h._id} value={h._id}>{h.name}{h.city ? ` (${h.city})` : ""}</option>)}
        </select>
      </div>}
      {isScoped && <div className="text-sm text-[#52657a]"><span className="font-semibold">{role === "pch" ? "Dépôt central :" : "Hôpital :"}</span> {scopeLabel}</div>}
      <button type="button" onClick={() => load()} className={secondary}><Icon name="search" size={16} /> Actualiser</button>
    </div>

    <div className={`grid gap-5 ${canManage ? "xl:grid-cols-[420px_minmax(0,1fr)]" : ""}`}>
      {canManage && <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">{editingId ? "Modifier le stock" : "Ajouter un enregistrement de stock"}</h2>
        <p className={`mt-1 ${muted}`}>Consommation mensuelle par médicament et hôpital. La quantité totale est calculée automatiquement depuis les lots.</p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className="grid gap-1.5 text-sm font-semibold">Médicament
            <select required disabled={!!editingId} value={form.drug} onChange={e => setForm({ ...form, drug: e.target.value })} className={`${field} disabled:bg-[#f4f7fb]`}>
              <option value="">Sélectionner un médicament</option>
              {drugs.map(d => <option key={d._id} value={d._id}>{d.name} — {d.dci} ({d.dosage})</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">{role === "pch" ? "Dépôt central PCH" : "Hôpital"}
            {isScoped
              ? <input value={scopeLabel} disabled className={`${field} disabled:bg-[#f4f7fb]`} />
              : <select required disabled={!!editingId} value={form.hospital} onChange={e => setForm({ ...form, hospital: e.target.value })} className={`${field} disabled:bg-[#f4f7fb]`}>
                  <option value="">Sélectionner un hôpital</option>
                  {hospitals.map(h => <option key={h._id} value={h._id}>{h.name}{h.city ? ` (${h.city})` : ""}</option>)}
                </select>}
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Consommation mensuelle<input required type="number" min={0} value={form.monthlyConsumption} onChange={e => setForm({ ...form, monthlyConsumption: e.target.value })} className={field} /></label>
          {error && <p className="text-sm font-semibold text-[#b64156]">{error}</p>}
          {notice && <p className="text-sm font-semibold text-[#087558]">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className={primary}><Icon name={editingId ? "check" : "plus"} size={18} /> {saving ? "Enregistrement..." : editingId ? "Enregistrer" : "Ajouter"}</button>
            {editingId && <button type="button" onClick={() => { resetForm(); setError(""); setNotice(""); }} className={secondary}>Annuler</button>}
          </div>
        </form>
      </section>}

      <section className={`${panel} p-5`}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold">Enregistrements de stock</h2><span className={muted}>{rows.length} enregistrement(s)</span></div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : rows.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun enregistrement.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-b border-[#e1e8ef] text-left text-[#52657a]">
                <th className="py-2 pr-3 font-semibold">Médicament</th><th className="py-2 pr-3 font-semibold">Hôpital</th><th className="py-2 pr-3 font-semibold">Consommation mensuelle</th><th className="py-2 pr-3 font-semibold">Quantité totale (lots)</th>{canManage && <th className="py-2 font-semibold">Actions</th>}
              </tr></thead>
              <tbody>
                {rows.map(r => <tr key={r._id} className="border-b border-[#edf2f7] align-top">
                  <td className="py-3 pr-3"><p className="font-semibold text-[#16283f]">{dname(r.drug)}</p><p className="text-xs text-[#52657a]">{ddci(r.drug)}{ddosage(r.drug) ? ` · ${ddosage(r.drug)}` : ""}</p></td>
                  <td className="py-3 pr-3 text-[#425870]">{hname(r.hospital)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{r.monthlyConsumption}</td>
                  <td className="py-3 pr-3 font-semibold text-[#16283f]">{r.totalQuantity ?? 0}</td>
                  {canManage && <td className="py-3"><div className="flex gap-1">
                    <button onClick={() => startEdit(r)} className="grid size-9 place-items-center rounded-lg text-[#425870] hover:bg-[#edf3f9]" aria-label="Modifier"><Icon name="edit" size={17} /></button>
                    <button onClick={() => remove(r._id)} className="grid size-9 place-items-center rounded-lg text-[#b64156] hover:bg-[#ffeded]" aria-label="Supprimer"><Icon name="trash" size={17} /></button>
                  </div></td>}
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
        {!canManage && <p className={`mt-4 text-xs ${muted}`}>Lecture seule pour votre rôle.</p>}
      </section>
    </div>
  </div>;
}

function MovementsPage() {
  const session = getSessionUser();
  const role = session?.role || "";
  const myHospitalId = sessionHospitalId(session);
  const isScoped = isOwnStockRole(role);
  const canManage = canManageStock(role);
  const scopeLabel = ownStockLabel(session, myHospitalId);

  const [rows, setRows] = useState<MovementRow[]>([]);
  const [drugs, setDrugs] = useState<DrugRow[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [lots, setLots] = useState<LotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [filterHospital, setFilterHospital] = useState("");
  const [filterDrug, setFilterDrug] = useState("");
  const [filterType, setFilterType] = useState("");
  const [form, setForm] = useState({ drug: "", hospital: "", lot: "", type: "IN" as "IN"|"OUT"|"ADJUSTMENT", quantity: "", actualQuantity: "", reason: "", movementDate: "" });

  function hid(v: any) { return typeof v === "string" ? v : (v?._id || ""); }
  function hname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function dname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function lname(v: any) { return typeof v === "string" ? v : (v?.batchNumber || "—"); }
  function uname(v: any) { return typeof v === "string" ? v : (v?.name || v?.email || "—"); }

  async function loadRefs() {
    try {
      const [dr, hr, lr] = await Promise.all([
        authFetch("/api/drugs"),
        (!isScoped ? authFetch("/api/hospitals?includePchDepot=true") : Promise.resolve(null)),
        authFetch("/api/lots"),
      ]);
      if (dr) { const d = await dr.json(); if (dr.ok) setDrugs(Array.isArray(d.data) ? d.data : []); }
      if (hr) { const d = await hr.json(); if (hr.ok) setHospitals(Array.isArray(d.data) ? d.data : []); }
      if (lr) { const d = await lr.json(); if (lr.ok) setLots(Array.isArray(d.data) ? d.data : []); }
    } catch {}
  }

  async function load(background = false) {
    if (!background) setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      const h = isScoped ? myHospitalId : filterHospital;
      if (h) params.set("hospital", h);
      if (filterDrug) params.set("drug", filterDrug);
      if (filterType) params.set("type", filterType);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await authFetch(`/api/stock-movements${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Impossible de charger les mouvements.");
      setRows(Array.isArray(data.data) ? data.data : []);
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur de chargement.");
    } finally { setLoading(false); }
  }

  useEffect(() => { loadRefs(); }, []);
  useAutoRefresh(load, [filterHospital, filterDrug, filterType]);

  const formHospital = isScoped ? myHospitalId : form.hospital;
  const filteredLots = lots.filter(l => {
    if (form.drug && hid(l.drug) !== form.drug) return false;
    if (formHospital && hid(l.hospital) !== formHospital) return false;
    return true;
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload: any = {
        drug: form.drug,
        hospital: isScoped ? myHospitalId : form.hospital,
        lot: form.lot,
        type: form.type,
        reason: form.reason || undefined,
      };
      if (form.movementDate) payload.movementDate = form.movementDate;
      if (form.type === "ADJUSTMENT") payload.actualQuantity = Number(form.actualQuantity);
      else payload.quantity = Number(form.quantity);

      const res = await authFetch("/api/stock-movements", { method: "POST", body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Erreur lors de l'enregistrement.");
      setNotice("Mouvement enregistré.");
      setForm({ drug: form.drug, hospital: isScoped ? myHospitalId : form.hospital, lot: "", type: "IN", quantity: "", actualQuantity: "", reason: "", movementDate: "" });
      await loadRefs(); // refresh lot quantities
      await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de l'enregistrement.");
    } finally { setSaving(false); }
  }

  return <div className="space-y-5">
    <div className={`${panel} p-4 flex flex-wrap items-end gap-3`}>
      <div className="grid gap-1.5 text-sm font-semibold"><span>Médicament</span>
        <select aria-label="Filtrer médicament" value={filterDrug} onChange={e => setFilterDrug(e.target.value)} className={`${field} min-w-[200px]`}><option value="">Tous</option>{drugs.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}</select>
      </div>
      {!isScoped && <div className="grid gap-1.5 text-sm font-semibold"><span>Hôpital</span>
        <select aria-label="Filtrer hôpital" value={filterHospital} onChange={e => setFilterHospital(e.target.value)} className={`${field} min-w-[200px]`}><option value="">Tous</option>{hospitals.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}</select>
      </div>}
      <div className="grid gap-1.5 text-sm font-semibold"><span>Type</span>
        <select aria-label="Filtrer type" value={filterType} onChange={e => setFilterType(e.target.value)} className={`${field} min-w-[160px]`}><option value="">Tous</option><option value="IN">IN (entrée)</option><option value="OUT">OUT (sortie)</option><option value="ADJUSTMENT">ADJUSTMENT</option></select>
      </div>
      {isScoped && <div className="text-sm text-[#52657a]"><span className="font-semibold">{role === "pch" ? "Dépôt central :" : "Hôpital :"}</span> {scopeLabel}</div>}
      <button type="button" onClick={() => { load(); loadRefs(); }} className={secondary}><Icon name="search" size={16} /> Actualiser</button>
    </div>

    <div className={`grid gap-5 ${canManage ? "xl:grid-cols-[420px_minmax(0,1fr)]" : ""}`}>
      {canManage && <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">Nouveau mouvement</h2>
        <p className={`mt-1 ${muted}`}>L&apos;historique est immuable. Les mouvements sont enregistrés avec l&apos;utilisateur connecté.</p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className="grid gap-1.5 text-sm font-semibold">Type
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as any })} className={field}>
              <option value="IN">IN (entrée)</option><option value="OUT">OUT (sortie)</option><option value="ADJUSTMENT">ADJUSTMENT (inventaire physique)</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Médicament
            <select required value={form.drug} onChange={e => setForm({ ...form, drug: e.target.value, lot: "" })} className={field}>
              <option value="">Sélectionner</option>{drugs.map(d => <option key={d._id} value={d._id}>{d.name} — {d.dci}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">{role === "pch" ? "Dépôt central PCH" : "Hôpital"}
            {isScoped ? <input value={scopeLabel} disabled className={`${field} disabled:bg-[#f4f7fb]`} />
              : <select required value={form.hospital} onChange={e => setForm({ ...form, hospital: e.target.value, lot: "" })} className={field}>
                  <option value="">Sélectionner</option>{hospitals.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
                </select>}
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Lot
            <select required value={form.lot} onChange={e => setForm({ ...form, lot: e.target.value })} className={field}>
              <option value="">Sélectionner un lot</option>
              {filteredLots.map(l => <option key={l._id} value={l._id}>{l.batchNumber} — Qté: {l.quantity} — {dname(l.drug)}</option>)}
            </select>
          </label>
          {form.type === "ADJUSTMENT"
            ? <label className="grid gap-1.5 text-sm font-semibold">Quantité réelle (inventaire physique)<input required type="number" min={0} value={form.actualQuantity} onChange={e => setForm({ ...form, actualQuantity: e.target.value })} className={field} /></label>
            : <label className="grid gap-1.5 text-sm font-semibold">Quantité<input required type="number" min={1} value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className={field} /></label>}
          <label className="grid gap-1.5 text-sm font-semibold">Date du mouvement (optionnel)<input type="datetime-local" value={form.movementDate} onChange={e => setForm({ ...form, movementDate: e.target.value })} className={field} /></label>
          <label className="grid gap-1.5 text-sm font-semibold">Motif<textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className={`${field} min-h-20`} placeholder="Optionnel" /></label>
          {error && <p className="text-sm font-semibold text-[#b64156] whitespace-pre-wrap">{error}</p>}
          {notice && <p className="text-sm font-semibold text-[#087558]">{notice}</p>}
          <button type="submit" disabled={saving} className={primary}><Icon name="plus" size={18} /> {saving ? "Enregistrement..." : "Enregistrer le mouvement"}</button>
        </form>
      </section>}

      <section className={`${panel} p-5`}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold">Historique des mouvements</h2><span className={muted}>{rows.length} mouvement(s)</span></div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : rows.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun mouvement.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead><tr className="border-b border-[#e1e8ef] text-left text-[#52657a]">
                <th className="py-2 pr-3 font-semibold">Date</th><th className="py-2 pr-3 font-semibold">Type</th><th className="py-2 pr-3 font-semibold">Médicament</th><th className="py-2 pr-3 font-semibold">Hôpital</th><th className="py-2 pr-3 font-semibold">Lot</th><th className="py-2 pr-3 font-semibold">Qté</th><th className="py-2 pr-3 font-semibold">Détails</th><th className="py-2 pr-3 font-semibold">Par</th><th className="py-2 font-semibold">Motif</th>
              </tr></thead>
              <tbody>
                {rows.map(r => <tr key={r._id} className="border-b border-[#edf2f7] align-top">
                  <td className="py-3 pr-3 text-[#425870] whitespace-nowrap">{r.movementDate ? new Date(r.movementDate).toLocaleString("fr-FR") : "—"}</td>
                  <td className="py-3 pr-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${r.type === "IN" ? "bg-[#e7f6ef] text-[#18734f]" : r.type === "OUT" ? "bg-[#fff3de] text-[#9a6200]" : "bg-[#e9f1ff] text-[#345897]"}`}>{r.type}</span></td>
                  <td className="py-3 pr-3 text-[#16283f] font-medium">{dname(r.drug)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{hname(r.hospital)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{lname(r.lot)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{r.quantity}</td>
                  <td className="py-3 pr-3 text-xs text-[#52657a]">{r.type === "ADJUSTMENT" ? `Avant: ${r.previousQuantity ?? "—"} · Réel: ${r.actualQuantity ?? "—"} · Δ: ${r.difference ?? "—"}` : "—"}</td>
                  <td className="py-3 pr-3 text-[#425870]">{uname(r.performedBy)}</td>
                  <td className="py-3 text-[#52657a]">{r.reason || "—"}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  </div>;
}

function TransfersPage() {
  const session = getSessionUser();
  const role = session?.role || "";
  const myHospitalId = sessionHospitalId(session);
  const isScoped = isOwnStockRole(role);
  const canManage = canManageStock(role);
  const scopeLabel = ownStockLabel(session, myHospitalId);

  const [rows, setRows] = useState<TransferRow[]>([]);
  const [drugs, setDrugs] = useState<DrugRow[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [lots, setLots] = useState<LotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ drug: "", fromHospital: "", toHospital: "", lot: "", quantity: "", note: "" });

  function hid(v: any) { return typeof v === "string" ? v : (v?._id || ""); }
  function hname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function dname(v: any) { return typeof v === "string" ? v : (v?.name || "—"); }
  function lname(v: any) { return typeof v === "string" ? v : (v?.batchNumber || "—"); }
  function uname(v: any) { return typeof v === "string" ? v : (v?.name || v?.email || "—"); }
  function fmt(v?: string) { return v ? new Date(v).toLocaleString("fr-FR") : "—"; }

  async function loadRefs() {
    try {
      const [dr, hr, lr] = await Promise.all([authFetch("/api/drugs"), authFetch("/api/hospitals?includePchDepot=true"), authFetch("/api/lots")]);
      if (dr) { const d = await dr.json(); if (dr.ok) setDrugs(Array.isArray(d.data) ? d.data : []); }
      if (hr) { const d = await hr.json(); if (hr.ok) setHospitals(Array.isArray(d.data) ? d.data : []); }
      if (lr) { const d = await lr.json(); if (lr.ok) setLots(Array.isArray(d.data) ? d.data : []); }
    } catch {}
  }
  async function load(background = false) {
    if (!background) setLoading(true);
    setError("");
    try {
      const res = await authFetch("/api/transfers");
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Impossible de charger les transferts.");
      setRows(Array.isArray(data.data) ? data.data : []);
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur de chargement.");
    } finally { setLoading(false); }
  }
  useEffect(() => { loadRefs(); }, []);
  useAutoRefresh(load, []);

  const fromHospital = isScoped ? myHospitalId : form.fromHospital;
  const filteredLots = lots.filter(l => {
    if (form.drug && hid(l.drug) !== form.drug) return false;
    if (fromHospital && hid(l.hospital) !== fromHospital) return false;
    return true;
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload: any = { drug: form.drug, fromHospital: isScoped ? myHospitalId : form.fromHospital, toHospital: form.toHospital, lot: form.lot, quantity: Number(form.quantity), note: form.note || undefined };
      const res = await authFetch("/api/transfers", { method: "POST", body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Erreur lors de la création.");
      setNotice("Transfert créé.");
      setForm({ drug: "", fromHospital: isScoped ? myHospitalId : "", toHospital: "", lot: "", quantity: "", note: "" });
      await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de la création.");
    } finally { setSaving(false); }
  }

  async function action(id: string, name: "validate" | "dispatch" | "receive" | "cancel") {
    setError(""); setNotice("");
    const note = window.prompt("Note (optionnelle) :", "") ?? undefined;
    if (note === undefined) return;
    try {
      const res = await authFetch(`/api/transfers/${id}/${name}`, { method: "PATCH", body: JSON.stringify(note ? { note } : {}) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Action ${name} impossible.`);
      setNotice(`Action ${name} effectuée.`);
      await load(); await loadRefs();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur.");
    }
  }

  function canDispatch(t: TransferRow) {
    if (t.status !== "VALIDATED") return false;
    if (role === "admin") return true;
    if (isScoped) return hid(t.fromHospital) === myHospitalId;
    return false;
  }
  function canReceive(t: TransferRow) {
    if (t.status !== "IN_TRANSIT") return false;
    if (role === "admin") return true;
    if (isScoped) return hid(t.toHospital) === myHospitalId;
    return false;
  }
  function canCancel(t: TransferRow) {
    if (!["PENDING", "PROPOSED", "VALIDATED"].includes(t.status)) return false;
    if (role === "admin") return true;
    if (isScoped) return hid(t.fromHospital) === myHospitalId || hid(t.toHospital) === myHospitalId;
    return false;
  }
  function canValidate(t: TransferRow) {
    if (!["PENDING", "PROPOSED"].includes(t.status)) return false;
    if (role === "admin") return true;
    if (isScoped) return hid(t.fromHospital) === myHospitalId || hid(t.toHospital) === myHospitalId;
    return false;
  }

  const statusTone: Record<string,string> = { PENDING:"bg-[#fff3de] text-[#9a6200]", PROPOSED:"bg-[#e9f1ff] text-[#345897]", VALIDATED:"bg-[#e7f6ef] text-[#18734f]", IN_TRANSIT:"bg-[#f3ecff] text-[#674395]", COMPLETED:"bg-[#e7f6ef] text-[#18734f]", CANCELLED:"bg-[#ffeded] text-[#b64156]" };

  return <div className="space-y-5">
    <div className={`grid gap-5 ${canManage ? "xl:grid-cols-[420px_minmax(0,1fr)]" : ""}`}>
      {canManage && <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">Nouveau transfert</h2>
        <p className={`mt-1 ${muted}`}>Créer un transfert réel. L&apos;expédition déduit le stock source.</p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className="grid gap-1.5 text-sm font-semibold">Médicament
            <select required value={form.drug} onChange={e => setForm({ ...form, drug: e.target.value, lot: "" })} className={field}><option value="">Sélectionner</option>{drugs.map(d => <option key={d._id} value={d._id}>{d.name} — {d.dci}</option>)}</select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">{role === "pch" ? "Dépôt central PCH (source)" : "Hôpital source"}
            {isScoped ? <input value={scopeLabel} disabled className={`${field} disabled:bg-[#f4f7fb]`} />
              : <select required value={form.fromHospital} onChange={e => setForm({ ...form, fromHospital: e.target.value, lot: "" })} className={field}><option value="">Sélectionner</option>{hospitals.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}</select>}
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Hôpital destination
            <select required value={form.toHospital} onChange={e => setForm({ ...form, toHospital: e.target.value })} className={field}><option value="">Sélectionner</option>{hospitals.filter(h => h._id !== fromHospital).map(h => <option key={h._id} value={h._id}>{h.name}</option>)}</select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Lot source
            <select required value={form.lot} onChange={e => setForm({ ...form, lot: e.target.value })} className={field}><option value="">Sélectionner un lot</option>{filteredLots.map(l => <option key={l._id} value={l._id}>{l.batchNumber} — Qté: {l.quantity}</option>)}</select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">Quantité<input required type="number" min={1} value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className={field} /></label>
          <label className="grid gap-1.5 text-sm font-semibold">Note<textarea value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} className={`${field} min-h-20`} /></label>
          {error && <p className="text-sm font-semibold text-[#b64156] whitespace-pre-wrap">{error}</p>}
          {notice && <p className="text-sm font-semibold text-[#087558]">{notice}</p>}
          <button type="submit" disabled={saving} className={primary}><Icon name="plus" size={18} /> {saving ? "Création..." : "Créer le transfert"}</button>
        </form>
      </section>}

      <section className={`${panel} p-5`}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold">Transferts</h2><div className="flex gap-2"><span className={muted}>{rows.length} transfert(s)</span><button type="button" onClick={() => { load(); loadRefs(); }} className={secondary}>Actualiser</button></div></div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : rows.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun transfert.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead><tr className="border-b border-[#e1e8ef] text-left text-[#52657a]">
                <th className="py-2 pr-3 font-semibold">Statut</th><th className="py-2 pr-3 font-semibold">Médicament</th><th className="py-2 pr-3 font-semibold">Source</th><th className="py-2 pr-3 font-semibold">Destination</th><th className="py-2 pr-3 font-semibold">Lot</th><th className="py-2 pr-3 font-semibold">Qté</th><th className="py-2 pr-3 font-semibold">Traçabilité</th><th className="py-2 font-semibold">Actions</th>
              </tr></thead>
              <tbody>
                {rows.map(t => <tr key={t._id} className="border-b border-[#edf2f7] align-top">
                  <td className="py-3 pr-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${statusTone[t.status] || "bg-[#edf2f7] text-[#425870]"}`}>{t.status}</span></td>
                  <td className="py-3 pr-3 font-medium text-[#16283f]">{dname(t.drug)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{hname(t.fromHospital)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{hname(t.toHospital)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{lname(t.lot)}</td>
                  <td className="py-3 pr-3 text-[#425870]">{t.quantity}</td>
                  <td className="py-3 pr-3 text-xs text-[#52657a] space-y-1">
                    <div>Demandé: {uname(t.requestedBy)} · {fmt(t.requestedAt)}</div>
                    {t.validatedAt && <div>Validé: {uname(t.validatedBy)} · {fmt(t.validatedAt)}</div>}
                    {t.dispatchedAt && <div>Expédié: {uname(t.dispatchedBy)} · {fmt(t.dispatchedAt)}</div>}
                    {t.receivedAt && <div>Reçu: {uname(t.receivedBy)} · {fmt(t.receivedAt)}</div>}
                    {t.cancelledAt && <div>Annulé: {uname(t.cancelledBy)} · {fmt(t.cancelledAt)}</div>}
                    {t.note && <div className="text-[#425870]">Note: {t.note}</div>}
                  </td>
                  <td className="py-3"><div className="flex flex-wrap gap-2">
                    {canValidate(t) && <button onClick={() => action(t._id, "validate")} className="rounded-lg bg-[#e9f1ff] px-2.5 py-1.5 text-xs font-semibold text-[#345897] hover:brightness-95">Valider</button>}
                    {canDispatch(t) && <button onClick={() => action(t._id, "dispatch")} className="rounded-lg bg-[#fff3de] px-2.5 py-1.5 text-xs font-semibold text-[#9a6200] hover:brightness-95">Expédier</button>}
                    {canReceive(t) && <button onClick={() => action(t._id, "receive")} className="rounded-lg bg-[#e7f6ef] px-2.5 py-1.5 text-xs font-semibold text-[#18734f] hover:brightness-95">Réceptionner</button>}
                    {canCancel(t) && <button onClick={() => action(t._id, "cancel")} className="rounded-lg bg-[#ffeded] px-2.5 py-1.5 text-xs font-semibold text-[#b64156] hover:brightness-95">Annuler</button>}
                    {!canValidate(t) && !canDispatch(t) && !canReceive(t) && !canCancel(t) && <span className="text-xs text-[#52657a]">—</span>}
                  </div></td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
        {!canManage && <p className={`mt-4 text-xs ${muted}`}>Lecture seule pour votre rôle.</p>}
      </section>
    </div>
  </div>;
}

function DrugsAdmin() {
  const [drugs, setDrugs] = useState<DrugRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", dci: "", dosage: "" });
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  async function load(q = search) {
    setLoading(true);
    setError("");
    try {
      const qs = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : "";
      const res = await authFetch(`/api/drugs${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Impossible de charger les médicaments.");
      setDrugs(Array.isArray(data.data) ? data.data : []);
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(""); }, []);

  function startEdit(d: DrugRow) {
    setEditingId(d._id);
    setForm({ name: d.name || "", dci: d.dci || "", dosage: d.dosage || "" });
    setNotice("");
    setError("");
  }

  function resetForm() {
    setEditingId(null);
    setForm({ name: "", dci: "", dosage: "" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const url = editingId ? `/api/drugs/${editingId}` : "/api/drugs";
      const method = editingId ? "PATCH" : "POST";
      const res = await authFetch(url, { method, body: JSON.stringify(form) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Erreur lors de l'enregistrement.");
      setNotice(editingId ? "Médicament mis à jour." : "Médicament ajouté.");
      resetForm();
      await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Supprimer ce médicament ?")) return;
    setError("");
    setNotice("");
    try {
      const res = await authFetch(`/api/drugs/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la suppression.");
      }
      if (editingId === id) resetForm();
      setNotice("Médicament supprimé.");
      await load();
    } catch (e: any) {
      if (e?.message !== "Session expirée. Veuillez vous reconnecter.") setError(e.message || "Erreur lors de la suppression.");
    }
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className={muted}>Catalogue global des médicaments (nom commercial, DCI, dosage). Les stocks/lots restent gérés par établissement.</p>
      <div className="flex gap-2">
        <input aria-label="Rechercher un médicament" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); load(); } }} className={`${field} w-[260px] max-w-full`} placeholder="Rechercher (nom, DCI, dosage)" />
        <button type="button" onClick={() => load()} className={secondary}><Icon name="search" size={16} /> Rechercher</button>
      </div>
    </div>

    <div className="grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
      <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">{editingId ? "Modifier le médicament" : "Ajouter un médicament"}</h2>
        <p className={`mt-1 ${muted}`}>{editingId ? "Modifiez les informations du médicament." : "Ajoutez un médicament au catalogue."}</p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className="grid gap-1.5 text-sm font-semibold">Nom commercial<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={field} placeholder="Ex. : Herceptin" /></label>
          <label className="grid gap-1.5 text-sm font-semibold">DCI (substance active)<input required value={form.dci} onChange={e => setForm({ ...form, dci: e.target.value })} className={field} placeholder="Ex. : Trastuzumab" /></label>
          <label className="grid gap-1.5 text-sm font-semibold">Dosage<input required value={form.dosage} onChange={e => setForm({ ...form, dosage: e.target.value })} className={field} placeholder="Ex. : 150 mg" /></label>
          {error && <p className="text-sm font-semibold text-[#b64156]">{error}</p>}
          {notice && <p className="text-sm font-semibold text-[#087558]">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className={primary}><Icon name={editingId ? "check" : "plus"} size={18} /> {saving ? "Enregistrement..." : editingId ? "Enregistrer" : "Ajouter"}</button>
            {editingId && <button type="button" onClick={resetForm} className={secondary}>Annuler</button>}
          </div>
        </form>
      </section>

      <section className={`${panel} p-5`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">Médicaments</h2>
          <span className={muted}>{drugs.length} médicament(s)</span>
        </div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : drugs.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun médicament.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="border-b border-[#e1e8ef] text-left text-[#52657a]">
                  <th className="py-2 pr-3 font-semibold">Nom commercial</th>
                  <th className="py-2 pr-3 font-semibold">DCI</th>
                  <th className="py-2 pr-3 font-semibold">Dosage</th>
                  <th className="py-2 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {drugs.map(d => (
                  <tr key={d._id} className="border-b border-[#edf2f7] align-top">
                    <td className="py-3 pr-3 font-semibold text-[#16283f]">{d.name}</td>
                    <td className="py-3 pr-3 text-[#425870]">{d.dci}</td>
                    <td className="py-3 pr-3 text-[#425870]">{d.dosage}</td>
                    <td className="py-3">
                      <div className="flex gap-1">
                        <button onClick={() => startEdit(d)} className="grid size-9 place-items-center rounded-lg text-[#425870] hover:bg-[#edf3f9]" aria-label={`Modifier ${d.name}`}><Icon name="edit" size={17} /></button>
                        <button onClick={() => remove(d._id)} className="grid size-9 place-items-center rounded-lg text-[#b64156] hover:bg-[#ffeded]" aria-label={`Supprimer ${d.name}`}><Icon name="trash" size={17} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  </div>;
}

function UsersAdmin() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [depotName, setDepotName] = useState("Dépôt central PCH");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "pharmacien" as Role, hospital: "" });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [usersRes, hospitalsRes] = await Promise.all([
        authFetch("/api/users"),
        authFetch("/api/hospitals?includePchDepot=true"),
      ]);
      const usersData = await usersRes.json();
      const hospitalsData = await hospitalsRes.json();
      if (!usersRes.ok) throw new Error(usersData.message || "Impossible de charger les utilisateurs.");
      setUsers(usersData.data || []);
      if (hospitalsRes.ok) {
        const all: HospitalRow[] = hospitalsData.data || [];
        setHospitals(all.filter(h => !h.isPchDepot));
        setDepotName(all.find(h => h.isPchDepot)?.name || "Dépôt central PCH");
      }
    } catch (e: any) {
      setError(e.message || "Erreur de chargement.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function resetForm() {
    setEditingId(null);
    setForm({ name: "", email: "", password: "", role: "pharmacien", hospital: "" });
  }

  function startEdit(u: UserRow) {
    const id = (u._id || u.id || "") as string;
    setEditingId(id);
    setForm({
      name: u.name || "",
      email: u.email || "",
      password: "",
      role: (u.role as Role) || "pharmacien",
      hospital: typeof u.hospital === "object" && u.hospital ? u.hospital._id : (u.hospital as string) || "",
    });
    setNotice("");
    setError("");
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload: any = { name: form.name, email: form.email, role: form.role, hospital: form.role === "pch" ? undefined : (form.hospital || null) };
      if (form.password) payload.password = form.password;
      if (!editingId && !form.password) {
        setError("Le mot de passe est obligatoire pour un nouvel utilisateur.");
        setSaving(false);
        return;
      }
      const path = editingId ? `/api/users/${editingId}` : "/api/users";
      const method = editingId ? "PATCH" : "POST";
      const res = await authFetch(path, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok || data.status !== "success") {
        const msg = data.message || (data.errors && data.errors[0]?.msg) || "Erreur lors de l'enregistrement.";
        throw new Error(msg);
      }
      setNotice(editingId ? "Utilisateur mis à jour." : "Utilisateur créé.");
      resetForm();
      await load();
    } catch (e: any) {
      setError(e.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function removeUser(id: string) {
    if (!confirm("Supprimer cet utilisateur ?")) return;
    setError("");
    setNotice("");
    try {
      const res = await authFetch(`/api/users/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la suppression.");
      }
      setNotice("Utilisateur supprimé.");
      if (editingId === id) resetForm();
      await load();
    } catch (e: any) {
      setError(e.message || "Erreur lors de la suppression.");
    }
  }

  return <div className="space-y-5">
    <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
      <section className={`${panel} p-5`}>
        <h2 className="text-lg font-extrabold">{editingId ? "Modifier l'utilisateur" : "Ajouter un utilisateur"}</h2>
        <p className={`mt-1 ${muted}`}>{editingId ? "Mettez à jour les informations du compte." : "Créez un compte pour un membre du personnel."}</p>
        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Nom</label><input className={field} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nom complet" required /></div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Email</label><input className={field} type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="nom@exemple.dz" required /></div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Mot de passe {editingId && <span className="font-normal text-[#52657a]">(laisser vide pour ne pas changer)</span>}</label><input className={field} type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••••" required={!editingId} /></div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">Rôle</label>
            <div className="relative"><select className={`${field} appearance-none pr-8`} value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Role })}>{roles.map(r => <option key={r} value={r}>{r}</option>)}</select><Icon name="down" size={15} className="pointer-events-none absolute right-3 top-3.5 text-[#52657a]" /></div>
          </div>
          <div><label className="mb-1.5 block text-sm font-medium text-[#34455b]">{form.role === "pch" ? "Dépôt central PCH" : "Hôpital"}</label>
            {form.role === "pch"
              ? <input className={`${field} bg-[#f4f7fb]`} value={depotName} disabled />
              : <div className="relative"><select className={`${field} appearance-none pr-8`} value={form.hospital} onChange={e => setForm({ ...form, hospital: e.target.value })}><option value="">Aucun</option>{hospitals.map(h => <option key={h._id} value={h._id}>{h.name}{h.city ? ` (${h.city})` : ""}</option>)}</select><Icon name="down" size={15} className="pointer-events-none absolute right-3 top-3.5 text-[#52657a]" /></div>}
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-lg bg-[#eaf7f1] px-3 py-2 text-sm text-[#125c48]">{notice}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className={primary}>{saving ? "Enregistrement..." : editingId ? "Mettre à jour" : "Créer l'utilisateur"}</button>
            {editingId && <button type="button" onClick={resetForm} className={secondary}>Annuler</button>}
          </div>
        </form>
      </section>

      <section className={`${panel} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-extrabold">Liste des utilisateurs</h2><p className={`mt-1 ${muted}`}>{users.length} utilisateur{users.length > 1 ? "s" : ""}</p></div>
          <button onClick={() => void load()} className={secondary}>Actualiser</button>
        </div>
        {loading ? <p className={`mt-4 ${muted}`}>Chargement...</p> : users.length === 0 ? <p className={`mt-4 ${muted}`}>Aucun utilisateur.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead><tr className="border-b border-[#e9eef3] text-[#52657a]"><th className="py-2.5 pr-3 font-semibold">Nom</th><th className="py-2.5 pr-3 font-semibold">Email</th><th className="py-2.5 pr-3 font-semibold">Rôle</th><th className="py-2.5 pr-3 font-semibold">Hôpital</th><th className="py-2.5 font-semibold">Actions</th></tr></thead>
              <tbody className="divide-y divide-[#e9eef3]">
                {users.map(u => {
                  const id = (u._id || u.id || "") as string;
                  const hospitalName = u.role === "pch"
                    ? (u.pchDepot?.name || "Dépôt central PCH")
                    : (typeof u.hospital === "object" && u.hospital ? u.hospital.name : "—");
                  return <tr key={id}>
                    <td className="py-3 pr-3 font-semibold text-[#263a52]">{u.name}</td>
                    <td className="py-3 pr-3 text-[#52657a]">{u.email}</td>
                    <td className="py-3 pr-3"><span className="inline-flex rounded-full bg-[#eef4fb] px-2 py-1 text-xs font-bold text-[#345897]">{u.role}</span></td>
                    <td className="py-3 pr-3 text-[#52657a]">{hospitalName}</td>
                    <td className="py-3">
                      <div className="flex gap-1">
                        <button onClick={() => startEdit(u)} className="grid size-9 place-items-center rounded-lg text-[#425870] hover:bg-[#edf3f9]" aria-label={`Modifier ${u.name}`}><Icon name="edit" size={17} /></button>
                        <button onClick={() => removeUser(id)} className="grid size-9 place-items-center rounded-lg text-[#b64156] hover:bg-[#ffeded]" aria-label={`Supprimer ${u.name}`}><Icon name="trash" size={17} /></button>
                      </div>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  </div>;
}

function NeedsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ hospital: "", dci: "", dosage: "", quantity: "", dueDate: "", localization: "", protocol: "", cycles: "" });
  const { protocols, addProtocol } = useProtocolCatalog();
  async function load(background = false) {
    try {
      if (!background) setLoading(true);
      setError("");
      const [nR, hR] = await Promise.all([authFetch('/api/needs'), authFetch('/api/hospitals')]);
      const nJ = await nR.json(); const hJ = await hR.json();
      if (!nR.ok) throw new Error(nJ.message || 'Impossible de charger les besoins.');
      setRows(Array.isArray(nJ.data) ? nJ.data : []);
      if (hR.ok) setHospitals(Array.isArray(hJ.data) ? hJ.data : []);
    } catch(e:any){ if(e?.message!=='Session expirée. Veuillez vous reconnecter.') setError(e.message||'Erreur.'); }
    finally { setLoading(false); }
  }
  useAutoRefresh(load, []);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setNotice("");
    if (form.protocol.trim().toLowerCase() === AUTRE_PROTOCOL.toLowerCase()) {
      setError("Ajoutez le nouveau protocole avant de créer le besoin.");
      return;
    }
    try {
      const body:any = { ...form, quantity: Number(form.quantity), cycles: form.cycles ? Number(form.cycles) : undefined };
      if (!body.localization) delete body.localization; if (!body.protocol) delete body.protocol; if (!body.cycles) delete body.cycles;
      const r = await authFetch('/api/needs', { method:'POST', body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.message || 'Création impossible.');
      setNotice('Besoin créé.'); setForm({ hospital: "", dci: "", dosage: "", quantity: "", dueDate: "", localization: "", protocol: "", cycles: "" }); await load();
    } catch(e:any){ if(e?.message!=='Session expirée. Veuillez vous reconnecter.') setError(e.message||'Erreur.'); }
  }
  async function act(id:string, action:'transmit'|'plan') {
    setError(""); setNotice("");
    try {
      let body:any = undefined;
      if (action==='plan') { const plannedDate = prompt('Date planifiée (YYYY-MM-DD) ?'); if(!plannedDate) return; body = JSON.stringify({ plannedDate }); }
      const r = await authFetch(`/api/needs/${id}/${action}`, { method:'PATCH', ...(body?{body}:{}) });
      const j = await r.json(); if (!r.ok) throw new Error(j.message || 'Action impossible.');
      setNotice(action==='transmit' ? 'Besoin transmis à la PCH.' : 'Besoin planifié.'); await load();
    } catch(e:any){ if(e?.message!=='Session expirée. Veuillez vous reconnecter.') setError(e.message||'Erreur.'); }
  }
  return <div className="space-y-5">
    <div className={panel + " p-5"}>
      <h2 className="text-lg font-extrabold">Nouveau besoin</h2>
      <form onSubmit={create} className="mt-4 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1.5 text-sm font-semibold">Hôpital<select className={field} value={form.hospital} onChange={e=>setForm({...form,hospital:e.target.value})} required><option value="">Sélectionner</option>{hospitals.map((h:any)=><option key={h._id} value={h._id}>{h.name}</option>)}</select></label>
        <label className="grid gap-1.5 text-sm font-semibold">DCI<input className={field} value={form.dci} onChange={e=>setForm({...form,dci:e.target.value})} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Dosage<input className={field} value={form.dosage} onChange={e=>setForm({...form,dosage:e.target.value})} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Quantité<input className={field} type="number" min={1} value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Date souhaitée<input className={field} type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})} required /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Localisation<input className={field} value={form.localization} onChange={e=>setForm({...form,localization:e.target.value})} /></label>
        <ProtocolField value={form.protocol} onChange={value=>setForm({...form,protocol:value})} protocols={protocols} onAdd={addProtocol} />
        <label className="grid gap-1.5 text-sm font-semibold">Cycles<input className={field} type="number" min={1} value={form.cycles} onChange={e=>setForm({...form,cycles:e.target.value})} /></label>
        <div className="sm:col-span-2 xl:col-span-4"><button className={primary} type="submit"><Icon name="plus" size={16}/>Créer</button></div>
      </form>
    </div>
    {notice && <div className="rounded-lg border border-[#b9ded0] bg-[#f3fbf7] px-4 py-3 text-sm font-semibold text-[#125c48]">{notice}</div>}
    {error && <div className="rounded-lg border border-[#f2c9d1] bg-[#fff5f7] px-4 py-3 text-sm font-semibold text-[#b64156]">{error}</div>}
    <section className={`${panel} overflow-hidden`}>
      <div className="px-5 pt-5 pb-4"><h2 className="text-lg font-extrabold">Besoins ({rows.length})</h2></div>
      {loading ? <div className="p-5 text-sm text-[#52657a]">Chargement...</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1000px] border-collapse text-left text-sm">
        <thead className="border-y border-[#e3eaf1] bg-[#f5f8fb] text-[#41556c]"><tr>{["Hôpital","DCI / Dosage","Quantité","Date souhaitée","Statut","Planifié le","Actions"].map(h=><th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-[#e9eef3]">{rows.map((n:any)=> <tr key={n._id}>
          <td className="px-4 py-3">{n.hospital?.name || '—'}</td>
          <td className="px-4 py-3"><div className="font-semibold">{n.dci}</div><div className={muted}>{n.dosage}</div></td>
          <td className="px-4 py-3">{number(n.quantity||0)}</td>
          <td className="px-4 py-3">{n.dueDate ? formatDate(String(n.dueDate).slice(0,10)) : '—'}</td>
          <td className="px-4 py-3"><StageBadge stage={n.status} /></td>
          <td className="px-4 py-3">{n.plannedDate ? formatDate(String(n.plannedDate).slice(0,10)) : '—'}</td>
          <td className="px-4 py-3"><div className="flex gap-2">{n.status==='Déclaré' && <button className={secondary} onClick={()=>act(n._id,'transmit')}>Transmettre</button>}{n.status==='Transmis à la PCH' && <button className={secondary} onClick={()=>act(n._id,'plan')}>Planifier</button>}</div></td>
        </tr>)}</tbody>
      </table></div>}
      {!loading && !rows.length && <div className="p-8 text-center text-sm text-[#52657a]">Aucun besoin.</div>}
    </section>
  </div>;
}

function getView() { const id = window.location.hash.slice(1).split("?")[0]; return pages.some(n => n.id === id) ? id : "dashboard"; }
export default function App() {
  const [view, setView] = useState("dashboard");
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [alertCount, setAlertCount] = useState(0);
  const [lotCountsByHospital, setLotCountsByHospital] = useState<Record<string, number>>({});
  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/api/hospitals');
        const json = await res.json();
        if (!res.ok) return;
        const rows = Array.isArray(json.data) ? json.data : [];
        if (rows.length) {
          setFacilities(rows.map((h: any) => {
            const wilayaRaw = String(h.wilaya || "");
            const wilayaCode = wilayas.find(w => w.code === wilayaRaw || w.name.toLowerCase() === wilayaRaw.toLowerCase())?.code || wilayaRaw;
            return {
              id: String(h._id || h.id),
              name: h.name,
              city: h.city,
              region: h.region,
              kind: h.kind,
              wilaya: wilayaCode,
              services: h.services ?? null,
              address: h.address ?? null,
              demoSlot: h.demoSlot ?? null,
            };
          }));
        }
      } catch {}
    })();
  }, []);
  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/api/lots');
        const json = await res.json();
        if (!res.ok) return;
        const rows = Array.isArray(json.data) ? json.data : [];
        const counts: Record<string, number> = {};
        for (const l of rows) {
          const hid = String(l.hospital?._id || l.hospital || '');
          if (!hid) continue;
          counts[hid] = (counts[hid] || 0) + 1;
        }
        setLotCountsByHospital(counts);
      } catch {}
    })();
  }, []);
  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/api/stats/alerts');
        const json = await res.json();
        if (!res.ok) return;
        setAlertCount(Number(json.data?.summary?.total ?? (Array.isArray(json.data?.alerts) ? json.data.alerts.length : 0)));
      } catch {}
    })();
  }, []);
  const [siteFilter, setSiteFilter] = useState("");
  const [mobile, setMobile] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: string; hospital?: any } | null | undefined>(undefined);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      setCurrentUser(raw ? JSON.parse(raw) : null);
    } catch {
      setCurrentUser(null);
    }
  }, []);
  const isAdmin = currentUser?.role === "admin";
  const role = currentUser?.role as string | undefined;
  useEffect(() => {
    if (currentUser === undefined) return;
    if (currentUser === null) { window.location.href = "/login"; return; }
    if (!canAccessView(view, role)) window.location.hash = "#dashboard";
  }, [currentUser, role, view]);
  function logout() {
    clearSession();
    window.location.href = "/login";
  }
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousView = useRef(view);
  const info = pages.find(n => n.id === view)!;
  const workspace = workspaces.find((n) => n.id === view);
  useEffect(() => {
    const listener = () => {
      setView(getView()); setMobile(false);
      const id = new URLSearchParams(window.location.hash.split("?")[1]).get("etablissement");
      const index = facilities.findIndex(f => f.id === id);
      setSiteFilter(index < 0 ? "" : String(index));
    };
    listener();
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, [facilities]);
  useEffect(() => {
    if (previousView.current !== view) {
      titleRef.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      previousView.current = view;
    }
    document.title = `${info.title} | ONCO-PRED DZ`;
  }, [view, info.title]);
  return <FacilityContext.Provider value={facilities}><div className="min-h-screen bg-[#f4f7fa] text-[#142942]">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[246px] flex-col bg-[#10243d] text-[#d3dfeb] lg:flex">
      <div className="flex min-h-[86px] items-center gap-3 border-b border-[#ffffff19] px-5">
        <span className="block size-10 shrink-0 overflow-hidden rounded-xl ring-1 ring-[#ffffff33]"><img src="/Flag_of_Algeria.svg" alt="" aria-hidden="true" className="h-full w-full object-cover" /></span>
        <div><div className="text-[18px] leading-tight font-extrabold tracking-tight text-white">ONCO-PRED <span className="text-[#76ddb8]">DZ</span></div><div className="mt-1 text-sm leading-tight text-[#c0d0df]">Oncologie · Algérie</div></div>
      </div>
      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 pt-6 pb-2">
        {isAdmin && <><p className="mb-3 px-3 text-sm font-bold tracking-wide text-[#adbed0]">Administration</p>
        <div className="mb-4 space-y-1">{adminNav.map(n => <a href={`#${n.id}`} aria-current={view === n.id ? "page" : undefined} key={n.id} className={`relative flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${view === n.id ? "bg-[#21444e] text-[#a2f0d2]" : "hover:bg-[#1c3550] hover:text-white"}`}><Icon name={n.icon} size={18} />{n.title}</a>)}</div></>}
        <p className="mb-3 px-3 text-sm font-bold tracking-wide text-[#adbed0]">Espace national</p>
        <div className="space-y-1">{visibleNavForRole(role).map(n => <a href={`#${n.id}`} aria-current={view === n.id ? "page" : undefined} key={n.id} className={`relative flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${view === n.id ? "bg-[#21444e] text-[#a2f0d2]" : "hover:bg-[#1c3550] hover:text-white"}`}><Icon name={n.icon} size={18} />{n.title}{n.id === "alerts" && alertCount > 0 && <span className="ml-auto rounded-full bg-[#3a3146] px-1.5 py-0.5 text-xs font-bold text-[#ffd2da]">{alertCount}</span>}</a>)}</div>
        <p className="mx-3 mt-4 mb-2 border-t border-[#ffffff20] pt-4 text-sm font-bold tracking-wide text-[#adbed0]">Espaces métier</p>
        <div className="space-y-1">{visibleWorkspacesForRole(role).map(n => <a href={`#${n.id}`} aria-current={view === n.id ? "page" : undefined} key={n.id} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${view === n.id ? "bg-[#21444e] text-[#a2f0d2]" : "hover:bg-[#1c3550] hover:text-white"}`}><Icon name={n.icon} size={18} />{n.title}</a>)}</div>
      </nav>
      <div className="m-3 mb-5 rounded-xl border border-[#ffffff20] bg-[#192f48] p-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#263f58] text-[#9ee7cc]"><Icon name="hospital" size={18} /></span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{currentUser?.name || "ONCO-PRED DZ"}</p><p className="truncate text-sm text-[#c0d0df]">{currentUser?.role || "Utilisateur"}</p></div>
        </div>
        {currentUser && <button onClick={logout} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#ffffff20] px-3 py-2 text-sm font-semibold text-[#d3dfeb] hover:bg-[#223a56] hover:text-white"><Icon name="logout" size={16} /> Se déconnecter</button>}
      </div>
    </aside>
    <div className="lg:ml-[246px]">
      <header className="relative z-10 flex min-h-[67px] items-center justify-between gap-3 border-b border-[#e1e8ef] bg-white px-4 sm:px-7 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[#edf3f9] lg:hidden" aria-label="Afficher la navigation" aria-expanded={mobile} aria-controls="mobile-nav" onClick={() => setMobile(!mobile)}><Icon name={mobile ? "close" : "menu"} /></button>
          <span className="font-extrabold lg:hidden">ONCO-PRED <span className="text-[#087959]">DZ</span></span>
          <div className="hidden items-center gap-2.5 text-sm lg:flex"><span className="text-[#52657a]">Plateforme nationale</span><Icon name="chevron" size={14} className="text-[#52657a]" /><span className="font-bold">{info.title}</span></div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <a href="#alerts" aria-label={`Voir les alertes (${alertCount})`} className="relative grid size-11 place-items-center rounded-lg text-[#425870] hover:bg-[#edf3f9]"><Icon name="bell" size={20} />{alertCount > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-[#b64156] ring-2 ring-white" />}</a>
          <span className="hidden h-7 w-px bg-[#e1e8ef] sm:block" />
          {currentUser && <button onClick={logout} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#d5dce5] px-3 text-sm font-semibold text-[#425870] hover:bg-[#edf3f9]" aria-label="Se déconnecter"><Icon name="logout" size={16} /><span className="hidden sm:inline">Déconnexion</span></button>}
        </div>
        {mobile && <nav id="mobile-nav" aria-label="Navigation principale" className="absolute top-full right-0 left-0 max-h-[calc(100dvh-67px)] overflow-y-auto border-b border-[#e1e8ef] bg-white p-3 shadow-lg lg:hidden">{(isAdmin ? [...adminNav, ...nav, ...workspaces] : [...visibleNavForRole(role), ...visibleWorkspacesForRole(role)]).map(n => <a onClick={() => setMobile(false)} aria-current={view === n.id ? "page" : undefined} href={`#${n.id}`} key={n.id} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-[#edf3f9] aria-[current=page]:bg-[#e7f6ef]"><Icon name={n.icon} size={18} />{n.title}</a>)}</nav>}
      </header>
      <main className="mx-auto max-w-[1650px] space-y-5 px-4 pt-6 pb-9 sm:px-7 lg:px-8 lg:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
          <div><div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#087558]"><span className="h-px w-5 bg-[#168265]" /> {workspace ? "ESPACE MÉTIER" : (["users","hospitals","drugs"].includes(view) ? "ADMINISTRATION" : (["stocks","lots","stock-records","movements","transfers"].includes(view) ? "PHARMACIE HOSPITALIÈRE" : "SUIVI NATIONAL"))}</div><h1 ref={titleRef} tabIndex={-1} className="text-[30px] leading-tight font-extrabold tracking-[-0.035em] sm:text-[36px]">{info.title}</h1><p className={`mt-1.5 ${muted}`}>{info.description}</p></div>
          {view === "stocks" && <a href="#lots" className={primary}>Gérer les lots réels <Icon name="chevron" size={16} /></a>}

          {view === "dashboard" && <a href="#stocks" className={primary}>Consulter les stocks <Icon name="chevron" size={16} /></a>}
        </div>

        {view === "users" && isAdmin && <UsersAdmin />}
        {view === "hospitals" && isAdmin && <HospitalsAdmin />}
        {view === "drugs" && isAdmin && <DrugsAdmin />}
        {view === "lots" && <LotsPage />}
        {view === "stock-records" && <StocksPage />}
        {view === "movements" && <MovementsPage />}
        {view === "transfers" && <TransfersPage />}
        {view === "needs" && <NeedsPage />}
        {view === "cartographie" && <Cartography facilities={facilities} lotCounts={facilities.map((f) => lotCountsByHospital[f.id] || 0)} />}
        {view === "stocks" && <Stock key={siteFilter} initialSite={siteFilter} />}
        {view === "dashboard" && <DashboardOverview />}
        {view === "forecasts" && <Forecast />}
        {view === "exchanges" && <TransfersPage />}
        {view === "alerts" && <Alerts />}
        {view === "statistics" && <Statistics />}
        {workspace && <WorkspacePage key={workspace.id} role={workspace.id} userRole={role} />}
      </main>
    </div>
  </div></FacilityContext.Provider>;
}
