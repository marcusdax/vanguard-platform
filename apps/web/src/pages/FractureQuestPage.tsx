import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CloudLightning, Compass, Leaf, ShieldAlert, ShieldCheck } from 'lucide-react';

type FactionId = 'ecoguardians' | 'architects' | 'truthseekers';

const FACTIONS: Array<{
  id: FactionId;
  name: string;
  role: string;
  rewardUsd: number;
  icon: typeof Leaf;
  summary: string;
}> = [
  {
    id: 'ecoguardians',
    name: 'EcoGuardians',
    role: 'Bioacoustics & EUDR Canopy Ground Truth',
    rewardUsd: 4.5,
    icon: Leaf,
    summary:
      'Log 10s bioacoustic indicator species & shade-tree canopy coverage so agroforestry growers are never misclassified as deforested.',
  },
  {
    id: 'architects',
    name: 'Architects (StormSentinel)',
    role: 'Street-Safe Hail & Barometer Quests',
    rewardUsd: 5.0,
    icon: CloudLightning,
    summary:
      'Record street-level hail gauge & barometric readings inside STAY_CLEAR verified zones. Rooftop climbs & hazard areas are hard-blocked.',
  },
  {
    id: 'truthseekers',
    name: 'TruthSeekers',
    role: 'Provenance & Peer-Review Auditing',
    rewardUsd: 3.5,
    icon: ShieldCheck,
    summary:
      'Cross-verify anonymized spatial & scientific DOI evidence packets for zero-PII replayability with $0 worker floor fees.',
  },
];

async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return 'webcrypto-unavailable-in-environment';
}

export function FractureQuestPage() {
  const [faction, setFaction] = useState<FactionId>('ecoguardians');
  const [plotOrHex, setPlotOrHex] = useState<string>('CO-HUILA-08');
  const [canopyPct, setCanopyPct] = useState<number>(44);
  const [speciesInput, setSpeciesInput] = useState<string>('Setophaga fusca, Alouatta seniculus');
  const [hailMm, setHailMm] = useState<number>(28);
  const [pressureHpa, setPressureHpa] = useState<number>(988);
  const [downedLineHazard, setDownedLineHazard] = useState<boolean>(false);
  const [doiRef, setDoiRef] = useState<string>('10.1038/s41598-026-51535-6');
  const [result, setResult] = useState<{
    accepted: boolean;
    message: string;
    card?: Record<string, unknown>;
    bytes?: number;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (faction === 'architects' && downedLineHazard) {
      setResult({
        accepted: false,
        message:
          'STAY_CLEAR HARD LOCK: Active physical hazard reported (downed line / rooftop climb). Do not approach — route to licensed authorities.',
      });
      return;
    }

    const basePayload =
      faction === 'ecoguardians'
        ? {
            faction,
            plot: plotOrHex,
            canopy_pct: canopyPct,
            species_count: speciesInput
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean).length,
          }
        : faction === 'architects'
          ? {
              faction,
              gie_hex_id: plotOrHex,
              hail_mm: hailMm,
              barometric_hpa: pressureHpa,
              stay_clear_verified: true,
            }
          : {
              faction,
              citation_doi: doiRef.trim(),
              reproducible: true,
            };

    const digest = await sha256Hex(JSON.stringify(basePayload));
    const card = {
      schema: 'vanguard.fracture.proof_card.v1',
      vertical: `fracture.${faction}`,
      status: faction === 'ecoguardians' ? 'AGROFORESTRY_VERIFIED' : faction === 'architects' ? 'STORMSENTINEL_VERIFIED' : 'PROVENANCE_CONFIRMED',
      pii_scrubbed: true,
      worker_floor_fee_usd: 0,
      metrics: basePayload,
      attestation_sha256: digest,
    };
    const bytes = new TextEncoder().encode(JSON.stringify(card)).length;

    setResult({
      accepted: true,
      message: `Quest sealed cleanly (${bytes} bytes, zero-PII, $0 worker floor fee).`,
      card,
      bytes,
    });
  }

  return (
    <div className="min-h-screen bg-obsidian-ground text-obsidian-ink">
      <header className="border-b border-obsidian-border bg-obsidian-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-obsidian-amber/15 text-obsidian-amber">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-obsidian-ink">
                FRACTURE: EcoQuest &amp; StormSentinel
              </h1>
              <p className="font-mono text-xs text-obsidian-muted">
                Citizen-Science &amp; DePIN Telemetry Quests · Zero-Harm STAY_CLEAR · &lt;5 KB Proof Cards
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/verify"
              className="rounded-lg border border-obsidian-border px-3.5 py-2 text-xs font-medium text-obsidian-muted hover:text-obsidian-ink"
            >
              Evidence Verifier &amp; ROI
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-obsidian-elevated px-3.5 py-2 text-xs font-semibold text-obsidian-ink border border-obsidian-border hover:border-obsidian-amber"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Tactical Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 space-y-6">
        <section aria-label="Select FRACTURE Faction" className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {FACTIONS.map((f) => {
            const Icon = f.icon;
            const active = faction === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFaction(f.id);
                  setPlotOrHex(f.id === 'ecoguardians' ? 'CO-HUILA-08' : f.id === 'architects' ? 'hex-8726a8' : 'DOI-AUDIT-01');
                  setResult(null);
                }}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-obsidian-amber bg-obsidian-surface'
                    : 'border-obsidian-border bg-obsidian-surface/60 hover:border-obsidian-muted'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-obsidian-ink">
                    <Icon className="h-4 w-4 text-obsidian-amber" />
                    {f.name}
                  </span>
                  <span className="font-mono text-xs text-obsidian-proof">
                    ${f.rewardUsd.toFixed(2)} USD · $0 fee
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-obsidian-muted">{f.role}</div>
                <p className="mt-2 text-xs text-obsidian-muted">{f.summary}</p>
              </button>
            );
          })}
        </section>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-obsidian-border bg-obsidian-surface p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-obsidian-ink">
            Active Field Mission Parameters
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fq-zone" className="block text-xs font-semibold text-obsidian-ink">
                Plot / Hex Cell / Mission ID
              </label>
              <input
                id="fq-zone"
                type="text"
                value={plotOrHex}
                onChange={(e) => setPlotOrHex(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-2 font-mono text-sm text-obsidian-ink"
              />
            </div>

            {faction === 'ecoguardians' && (
              <>
                <div>
                  <label htmlFor="fq-canopy" className="block text-xs font-semibold text-obsidian-ink">
                    Shade-Tree Canopy Cover ({canopyPct}%)
                  </label>
                  <input
                    id="fq-canopy"
                    type="range"
                    min={0}
                    max={100}
                    value={canopyPct}
                    onChange={(e) => setCanopyPct(Number(e.target.value))}
                    className="mt-3 w-full accent-emerald-400"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="fq-species" className="block text-xs font-semibold text-obsidian-ink">
                    Bioacoustic Indicator Species Detected (NatureLM-audio / AVES2)
                  </label>
                  <input
                    id="fq-species"
                    type="text"
                    value={speciesInput}
                    onChange={(e) => setSpeciesInput(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-2 text-sm text-obsidian-ink"
                  />
                </div>
              </>
            )}

            {faction === 'architects' && (
              <>
                <div>
                  <label htmlFor="fq-hail" className="block text-xs font-semibold text-obsidian-ink">
                    Hail Gauge Diameter (mm)
                  </label>
                  <input
                    id="fq-hail"
                    type="number"
                    min={0}
                    max={150}
                    value={hailMm}
                    onChange={(e) => setHailMm(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-2 font-mono text-sm text-obsidian-ink"
                  />
                </div>
                <div>
                  <label htmlFor="fq-pressure" className="block text-xs font-semibold text-obsidian-ink">
                    Barometric Pressure (hPa)
                  </label>
                  <input
                    id="fq-pressure"
                    type="number"
                    min={880}
                    max={1060}
                    value={pressureHpa}
                    onChange={(e) => setPressureHpa(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-2 font-mono text-sm text-obsidian-ink"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs text-obsidian-ink">
                    <input
                      type="checkbox"
                      checked={downedLineHazard}
                      onChange={(e) => setDownedLineHazard(e.target.checked)}
                    />
                    Simulate STAY_CLEAR active hazard (downed power line / active intrusion)
                  </label>
                </div>
              </>
            )}

            {faction === 'truthseekers' && (
              <div>
                <label htmlFor="fq-doi" className="block text-xs font-semibold text-obsidian-ink">
                  Reference DOI to Cross-Verify
                </label>
                <input
                  id="fq-doi"
                  type="text"
                  value={doiRef}
                  onChange={(e) => setDoiRef(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-2 font-mono text-sm text-obsidian-ink"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="rounded-lg bg-obsidian-amber px-5 py-2.5 text-sm font-semibold text-obsidian-ground hover:brightness-110"
          >
            Seal Quest &amp; Mint &lt;5 KB Proof Card
          </button>
        </form>

        {result && (
          <section
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-5 space-y-3 ${
              result.accepted
                ? 'border-obsidian-proof/40 bg-obsidian-proof/10'
                : 'border-obsidian-alert/40 bg-obsidian-alert/10'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-obsidian-ink">
              {result.accepted ? (
                <CheckCircle2 className="h-5 w-5 text-obsidian-proof" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-obsidian-alert" />
              )}
              <span>{result.message}</span>
            </div>
            {result.card && (
              <pre className="max-h-56 overflow-auto rounded-lg border border-obsidian-border bg-obsidian-ground p-4 font-mono text-xs text-obsidian-ink">
                {JSON.stringify(result.card, null, 2)}
              </pre>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
