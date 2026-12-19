'use client'

import { useState } from 'react'
import { facilityTypes, regions, wilayas, type Facility } from '@/lib/geography'
import geometry from '@/lib/wilaya-paths.json'

const paths: Record<string, string> = geometry
const card = 'rounded-xl border border-[#e0e7ee] bg-white shadow-sm'
const field = 'min-h-11 w-full rounded-lg border border-[#dce4eb] bg-white px-3 text-sm text-[#263a52]'
const action = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-[#dce4eb] bg-white px-3 text-sm font-bold text-[#185d4c] hover:bg-[#eaf7f1]'
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function Cartography({ facilities, lotCounts }: { facilities: Facility[]; lotCounts: number[] }) {
  const [wilaya, setWilaya] = useState('')
  const [region, setRegion] = useState('')
  const [kind, setKind] = useState('')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState('')
  const scoped = facilities.filter(f => (!region || f.region === region) && (!kind || f.kind === kind) && normalize(f.name).includes(normalize(search.trim())))
  const shown = scoped.filter(f => !wilaya || f.wilaya === wilaya)
  const chosen = wilayas.find(w => w.code === wilaya)
  const selected = shown.find(f => f.id === detail)
  const counts = new Map<string, number>()
  for (const item of scoped) counts.set(item.wilaya, (counts.get(item.wilaya) ?? 0) + 1)
  return <>
    <div className={`${card} grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4`}>
      <label className="grid gap-1 text-sm font-semibold">Rechercher<input className={field} placeholder="Nom de l’établissement" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label className="grid gap-1 text-sm font-semibold">Wilaya<select className={field} value={wilaya} onChange={e => setWilaya(e.target.value)}><option value="">Toutes les wilayas</option>{wilayas.map(w => <option key={w.code} value={w.code}>{w.code} · {w.name}</option>)}</select></label>
      <label className="grid gap-1 text-sm font-semibold">Région<select className={field} value={region} onChange={e => setRegion(e.target.value)}><option value="">Toutes les régions</option>{regions.map(r => <option key={r}>{r}</option>)}</select></label>
      <label className="grid gap-1 text-sm font-semibold">Type d’établissement<select className={field} value={kind} onChange={e => setKind(e.target.value)}><option value="">Tous les types</option>{facilityTypes.map(t => <option key={t}>{t}</option>)}</select></label>
    </div>
    <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
      <section className={`${card} overflow-hidden`} aria-labelledby="map-title">
        <div className="flex flex-wrap items-center justify-between gap-2 p-5"><div><h2 className="text-lg font-extrabold" id="map-title">Carte des wilayas</h2><p className="text-sm text-[#52657a]">Découpage en 58 wilayas · cliquez sur une zone</p></div><button className={action} onClick={() => setWilaya('')}>Vue nationale</button></div>
        <div className="border-y border-[#e0e7ee] bg-[#edf5f7] p-3">
          <svg viewBox="0 0 560 615" className="mx-auto block h-[min(65vh,590px)] w-full" aria-label="Carte interactive de l’Algérie">
            {wilayas.map(w => <path key={w.code} d={paths[w.code]} stroke="#436677" strokeWidth=".8" fillRule="evenodd"
              fill={wilaya === w.code ? '#087959' : counts.has(w.code) ? '#9ed4c1' : '#e4ebef'}
              className="cursor-pointer hover:brightness-90 focus-visible:stroke-[#10243d] focus-visible:stroke-3"
              role="button" tabIndex={0} aria-pressed={wilaya === w.code} aria-label={`${w.code} ${w.name} · ${counts.get(w.code) ?? 0} établissements`}
              onClick={() => setWilaya(w.code)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setWilaya(w.code) } }}>
              <title>{w.name} · {counts.get(w.code) ?? 0} établissements</title>
            </path>)}
          </svg>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-3 text-sm text-[#465b72]">{[['bg-[#087959]', 'Sélection'], ['bg-[#9ed4c1]', 'Établissements recensés'], ['bg-[#e4ebef]', 'Aucun résultat']].map(([color, label]) => <span key={label} className="inline-flex items-center gap-2"><span className={`size-3 rounded-sm border border-[#436677] ${color}`} />{label}</span>)}</div>
        <p className="px-5 py-3 text-sm text-[#52657a]">Limites indicatives · © <a className="underline" href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a> · <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a> · <a className="underline" href="https://github.com/namrouche993/algeria-wilayas-geojson/blob/main/derived-from-v69/v58.geojson">données géographiques</a></p>
      </section>
      <section className={`${card} overflow-hidden`} aria-labelledby="registry-title">
        <div className="border-b border-[#e0e7ee] p-5">
          <p className="text-sm font-bold text-[#087558]">{chosen ? `WILAYA ${chosen.code}` : 'ANNUAIRE DE DÉMONSTRATION'}</p>
          <h2 id="registry-title" className="text-xl font-extrabold">{chosen?.name ?? 'Établissements d’oncologie'}</h2>
          <p role="status" className="mt-1 text-sm text-[#52657a]">{shown.length} établissement{shown.length === 1 ? '' : 's'} correspondant aux filtres</p>
        </div>
        {selected && <div className="border-b border-[#cce8dc] bg-[#eff8f4] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-extrabold">{selected.name}</h3><button className={action} onClick={() => { setDetail(''); document.getElementById(`facility-${selected.id}`)?.focus() }}>Fermer la fiche</button></div>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="font-bold">Type</dt><dd>{selected.kind}</dd></div><div><dt className="font-bold">Ville</dt><dd>{selected.city}</dd></div><div><dt className="font-bold">Wilaya</dt><dd>{wilayas.find(w => w.code === selected.wilaya)?.name}</dd></div><div><dt className="font-bold">Région</dt><dd>{selected.region}</dd></div><div className="col-span-2"><dt className="font-bold">Service d’oncologie</dt><dd>{selected.services || 'Non renseigné'}</dd></div>{selected.address && <div className="col-span-2"><dt className="font-bold">Adresse</dt><dd>{selected.address}</dd></div>}</dl>
          <div className="mt-4 flex flex-wrap gap-2"><a href={`#stocks?etablissement=${encodeURIComponent(selected.id)}`} className={action}>Voir les stocks ({lotCounts[facilities.indexOf(selected)] ?? 0})</a><a href={`#exchanges?etablissement=${encodeURIComponent(selected.id)}`} className={action}>Voir les échanges</a></div>
        </div>}
        {facilityTypes.map(type => {
          const items = shown.filter(f => f.kind === type)
          return <div key={type} className="border-b border-[#e0e7ee] px-5 py-3 last:border-b-0">
            <h3 className="text-sm font-extrabold">{type === 'Autres' ? 'Autres structures' : type} · {items.length}</h3>
            {items.length ? <ul className="mt-1 divide-y divide-[#e0e7ee]">{items.map(f => <li key={f.id}><button id={`facility-${f.id}`} aria-expanded={detail === f.id} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md py-2 text-left text-sm font-semibold text-[#175b49] hover:bg-[#eef8f3]" onClick={() => setDetail(detail === f.id ? '' : f.id)}>{f.name}<span aria-hidden="true">›</span></button></li>)}</ul> : <p className="mt-1 text-sm text-[#52657a]">Aucun établissement recensé.</p>}
          </div>
        })}
      </section>
    </div>
  </>
}
