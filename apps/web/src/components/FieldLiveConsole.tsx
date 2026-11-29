import { useEffect, useState } from 'react';
import { Camera, MapPin, MessageSquarePlus, Radio, Sparkles, Upload } from 'lucide-react';
import { api } from '@/lib/api';

interface FieldSpaceSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  district: string;
  roleLabel: string;
  followerCount: number;
  following: boolean;
  postCount: number;
}

interface FieldSocialPostItem {
  id: string;
  kind: string;
  body: string;
  mediaUrls?: string[];
  createdAt: string;
  author?: { firstName: string; lastName: string; role: string } | null;
  space?: { id: string; name: string; district: string } | null;
  keepCount?: number;
}

interface LiveSessionItem {
  id: string;
  title: string;
  streamKey: string;
  status: string;
  hlsUrl?: string | null;
  webrtcUrl?: string | null;
  startedAt: string;
  host?: { firstName: string; lastName: string } | null;
}

/** Mirrors services/api RoofPhotoAnalysisResult (aperture heuristic + vision sidecar). */
interface VisionAnalysis {
  engine?: string;
  fileName?: string;
  damageClass?: string;
  hailStrikesPer100SqFt?: number | null;
  affectedAreaPct?: number | null;
  confidence?: number | null;
  confidence_note?: string;
  findings?: string[];
  recommendedScope?: string;
}

export function damageClassLabel(code?: string): string {
  if (!code) return 'ASSESSED';
  return code.replace(/_/g, ' ');
}

/** Normalize a 0–1 fraction or an already-percentage value to 0–100. */
export function toPercent(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  const pct = value <= 1 ? value * 100 : value;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

/**
 * Accessible horizontal meter. The numeric value is always printed next to the
 * bar, so meaning never rides on colour or length alone; the bar itself is a
 * redundant visual aid with native meter semantics.
 */
function MetricMeter({
  id,
  label,
  percent,
  barClass,
}: {
  id: string;
  label: string;
  percent: number | null;
  barClass: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span id={id} className="text-obsidian-muted">
          {label}
        </span>
        <span className="font-mono font-semibold text-obsidian-ink tnum">
          {percent === null ? 'n/a' : `${percent}%`}
        </span>
      </div>
      <div
        role="meter"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? 0}
        aria-valuetext={percent === null ? 'not available' : `${percent} percent`}
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-obsidian-elevated"
      >
        <div
          aria-hidden="true"
          className={`h-full rounded-full ${barClass}`}
          style={{ width: `${percent ?? 0}%` }}
        />
      </div>
    </div>
  );
}

/** Original line art: an empty field ledger clipboard with a roofline reading. */
function NoCaptureArt({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Line illustration of an empty field ledger clipboard"
      className={className}
    >
      <rect x="14" y="12" width="36" height="44" rx="4" />
      <path d="M25 12a7 7 0 0 1 14 0" />
      <path d="M21 42l8-10 6 7 4-5 5 8" />
      <circle cx="41" cy="24" r="3" />
      <path d="M21 49h22" strokeDasharray="3 4" />
    </svg>
  );
}

/** Original line art: a broadcast mast waiting for a live channel. */
function NoBroadcastArt({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Line illustration of an idle broadcast antenna"
      className={className}
    >
      <path d="M32 30v22" />
      <path d="M22 56h20" />
      <circle cx="32" cy="26" r="4" />
      <path d="M22 20a14 14 0 0 0 0 12" />
      <path d="M42 20a14 14 0 0 1 0 12" />
      <path d="M16 14a23 23 0 0 0 0 24" strokeDasharray="4 4" />
      <path d="M48 14a23 23 0 0 1 0 24" strokeDasharray="4 4" />
    </svg>
  );
}

export function FieldLiveConsole() {
  const [spaces, setSpaces] = useState<FieldSpaceSummary[]>([]);
  const [posts, setPosts] = useState<FieldSocialPostItem[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionItem[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>('');
  const [postBody, setPostBody] = useState('');
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [visionAnalysis, setVisionAnalysis] = useState<VisionAnalysis | null>(null);
  const [visionNotice, setVisionNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refreshAll() {
    try {
      const [sRes, pRes, lRes] = await Promise.all([
        api.get('/field/social/spaces'),
        api.get('/field/social/posts'),
        api.get('/field/social/live/active'),
      ]);
      const spaceList = sRes.data?.data ?? [];
      setSpaces(spaceList);
      if (!selectedSpaceId && spaceList.length > 0) {
        setSelectedSpaceId(spaceList[0].id);
      }
      setPosts(pRes.data?.data ?? []);
      setLiveSessions(lRes.data?.data ?? []);
    } catch {
      // ignore initial partial errors
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  async function handleFileUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      const { data } = await api.post('/field/social/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const urls = (data?.files ?? []).map((x: { url: string }) => x.url);
      setUploadedUrls((prev) => [...prev, ...urls]);
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    if (!postBody.trim()) return;
    setBusy(true);
    try {
      await api.post('/field/social/posts', {
        spaceId: selectedSpaceId || undefined,
        kind: 'NOTE',
        body: postBody.trim(),
        mediaUrls: uploadedUrls,
      });
      setPostBody('');
      setUploadedUrls([]);
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function runVisionInspection(fileUrl?: string) {
    setBusy(true);
    setVisionNotice(null);
    try {
      const { data } = await api.post('/field/social/analyze-photo', {
        fileUrl,
        // Real capture context only: derive the file name from the actual upload.
        // No canned inspection notes — a hardcoded hint string biases the
        // heuristic classifier (e.g. forcing WIND_CREASE on every photo).
        fileName: fileUrl ? fileUrl.split('/').pop() : undefined,
      });
      const analysis: VisionAnalysis = data?.data ?? data?.analysis ?? data;
      // E4: the vision sidecar and the Node fallback both report
      // hailStrikesPer100SqFt (a per-100-sq-ft density, not a raw count).
      setVisionAnalysis(analysis && typeof analysis === 'object' ? analysis : null);
    } catch (err: any) {
      setVisionAnalysis(null);
      setVisionNotice(err?.response?.data?.error || 'Vision inspection request queued.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleStartLive() {
    setBusy(true);
    try {
      await api.post('/field/social/live/start', {
        spaceId: selectedSpaceId || undefined,
        title: 'Live Parcel Slope & Gutter Capture Stream',
      });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  const confidencePct = toPercent(visionAnalysis?.confidence);
  const affectedPct =
    typeof visionAnalysis?.affectedAreaPct === 'number'
      ? Math.min(100, Math.max(0, Math.round(visionAnalysis.affectedAreaPct)))
      : null;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left column: H3 Spaces & Live MediaMTX Streams */}
      <div className="space-y-5 xl:col-span-5">
        <section className="rounded-xl border border-obsidian-border bg-obsidian-surface p-5">
          <div className="flex items-center justify-between border-b border-obsidian-border pb-3">
            <h2 className="font-display text-base font-bold text-obsidian-ink">
              Operational Zone Spaces
            </h2>
            <span className="font-mono text-xs text-obsidian-muted tnum">
              {spaces.length} active
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {spaces.length === 0 && (
              <p className="rounded-lg border border-dashed border-obsidian-border px-3 py-4 text-center text-xs text-obsidian-muted">
                No operational zones loaded yet. Spaces appear here once the field API responds.
              </p>
            )}
            {spaces.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSelectedSpaceId(sp.id)}
                aria-pressed={selectedSpaceId === sp.id}
                className={`w-full rounded-lg border p-3.5 text-left transition ${
                  selectedSpaceId === sp.id
                    ? 'border-obsidian-amber bg-obsidian-ground'
                    : 'border-obsidian-border bg-obsidian-ground/50 hover:border-obsidian-muted'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-obsidian-ink">{sp.name}</span>
                  <span className="rounded bg-obsidian-elevated px-2 py-0.5 font-mono text-[11px] text-obsidian-amber">
                    {sp.roleLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-obsidian-muted">{sp.tagline}</p>
                <div className="mt-2 flex items-center gap-3 font-mono text-[11px] text-obsidian-muted tnum">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {sp.district}
                  </span>
                  <span>{sp.postCount} dispatches</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-obsidian-border bg-obsidian-surface p-5">
          <div className="flex items-center justify-between border-b border-obsidian-border pb-3">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-obsidian-proof" />
              <h2 className="font-display text-base font-bold text-obsidian-ink">
                MediaMTX WebRTC / HLS Feed
              </h2>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={toggleStartLive}
              className="rounded-lg bg-obsidian-proof/15 px-3 py-1.5 text-xs font-semibold text-obsidian-proof transition hover:bg-obsidian-proof/25"
            >
              Open Live Channel
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {liveSessions.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-obsidian-border bg-obsidian-ground/40 px-4 py-7 text-center">
                <NoBroadcastArt className="h-14 w-14 text-obsidian-muted" />
                <p className="max-w-xs text-xs text-obsidian-muted">
                  No active RTSP/WebRTC broadcast right now. Click Open Live Channel to provision a
                  stream key.
                </p>
              </div>
            ) : (
              liveSessions.map((sess) => (
                <div
                  key={sess.id}
                  className="rounded-lg border border-obsidian-proof/40 bg-obsidian-ground p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-obsidian-ink">
                    <span>{sess.title}</span>
                    <span className="font-mono text-obsidian-proof">LIVE</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-obsidian-muted">
                    Key: {sess.streamKey}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-obsidian-muted tnum">
                    Started {new Date(sess.startedAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Right column: Field Capture Composer + Vision Sidecar + Chronological Feed */}
      <div className="space-y-5 xl:col-span-7">
        <form
          onSubmit={handlePublishPost}
          className="rounded-xl border border-obsidian-border bg-obsidian-surface p-5"
        >
          <label htmlFor="field-post-input" className="block font-display text-base font-bold text-obsidian-ink">
            Post Field Dispatch Update
          </label>
          <textarea
            id="field-post-input"
            rows={3}
            value={postBody}
            onChange={(e) => setPostBody(e.target.value)}
            placeholder="Log test-square counts, parcel perimeter observations, or lot handoff notes..."
            className="mt-3 w-full rounded-lg border border-obsidian-border bg-obsidian-ground px-3.5 py-2.5 text-sm text-obsidian-ink placeholder:text-obsidian-muted/60"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-1.5 text-xs font-medium text-obsidian-ink hover:border-obsidian-amber">
                <Upload className="h-3.5 w-3.5" />
                Attach Media
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  className="sr-only"
                  onChange={(e) => void handleFileUpload(e.target.files)}
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runVisionInspection(uploadedUrls[0])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-obsidian-border bg-obsidian-ground px-3 py-1.5 text-xs font-medium text-obsidian-amber hover:border-obsidian-amber"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Run Vision CV Audit
              </button>
            </div>
            <button
              type="submit"
              disabled={busy || !postBody.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-obsidian-amber px-4 py-1.5 text-xs font-semibold text-obsidian-ground disabled:opacity-50"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Publish Note
            </button>
          </div>
          {uploadedUrls.length > 0 && (
            <div className="mt-2 font-mono text-xs text-obsidian-proof tnum">
              Attached {uploadedUrls.length} file(s) ready for chain seal
            </div>
          )}

          {visionAnalysis && (
            <section
              aria-label="Vision sidecar analysis result"
              className="mt-3 rounded-lg border border-obsidian-amber/40 bg-obsidian-amber/5 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-obsidian-amber" />
                  <h3 className="font-display text-sm font-bold text-obsidian-ink">
                    Vision Sidecar Analysis
                  </h3>
                </div>
                {visionAnalysis.engine && (
                  <span className="font-mono text-[11px] text-obsidian-muted">
                    {visionAnalysis.engine}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-obsidian-muted">
                Heuristic pre-screen of the uploaded capture — an estimate, not a verified
                inspection. Seal real field capture before any settlement.
              </p>

              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-obsidian-border bg-obsidian-ground p-3">
                  <dt className="text-[11px] text-obsidian-muted">Damage Class</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-obsidian-amber">
                    {damageClassLabel(visionAnalysis.damageClass)}
                  </dd>
                </div>
                <div className="rounded-lg border border-obsidian-border bg-obsidian-ground p-3">
                  <dt className="text-[11px] text-obsidian-muted">Strike Density</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-obsidian-ink tnum">
                    {typeof visionAnalysis.hailStrikesPer100SqFt === 'number'
                      ? visionAnalysis.hailStrikesPer100SqFt
                      : 'n/a'}
                    <span className="ml-1 text-[11px] font-normal text-obsidian-muted">
                      strikes / 100 sq ft
                    </span>
                  </dd>
                </div>
                <div className="rounded-lg border border-obsidian-border bg-obsidian-ground p-3">
                  <dt className="text-[11px] text-obsidian-muted">Affected Area</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-obsidian-ink tnum">
                    {affectedPct === null ? 'n/a' : `${affectedPct}%`}
                    <span className="ml-1 text-[11px] font-normal text-obsidian-muted">
                      of visible slope
                    </span>
                  </dd>
                </div>
                <div className="rounded-lg border border-obsidian-border bg-obsidian-ground p-3">
                  <dt className="text-[11px] text-obsidian-muted">Confidence</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-obsidian-proof tnum">
                    {confidencePct === null
                      ? visionAnalysis.confidence_note || 'n/a'
                      : `${confidencePct}%`}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <MetricMeter
                  id="vision-meter-area"
                  label="Affected area (visible slope)"
                  percent={affectedPct}
                  barClass="bg-obsidian-amber"
                />
                <MetricMeter
                  id="vision-meter-confidence"
                  label="Model confidence"
                  percent={confidencePct}
                  barClass="bg-obsidian-proof"
                />
              </div>

              {Array.isArray(visionAnalysis.findings) && visionAnalysis.findings.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-obsidian-ink/90">
                  {visionAnalysis.findings.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              )}
              {visionAnalysis.recommendedScope && (
                <p className="mt-2 rounded border border-obsidian-border bg-obsidian-ground px-3 py-2 text-xs text-obsidian-ink/90">
                  <span className="font-semibold text-obsidian-amber">Recommended scope: </span>
                  {visionAnalysis.recommendedScope}
                </p>
              )}
            </section>
          )}
          {visionNotice && (
            <div
              role="status"
              className="mt-2 rounded-lg border border-obsidian-amber/40 bg-obsidian-amber/10 px-3 py-2 font-mono text-xs text-obsidian-amber"
            >
              {visionNotice}
            </div>
          )}
        </form>

        <section className="rounded-xl border border-obsidian-border bg-obsidian-surface p-5">
          <div className="flex items-center justify-between border-b border-obsidian-border pb-3">
            <h2 className="font-display text-base font-bold text-obsidian-ink">
              Chronological Field Ledger Feed
            </h2>
            <span className="font-mono text-xs text-obsidian-muted tnum">{posts.length} posts</span>
          </div>
          <div className="mt-4 space-y-3">
            {posts.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-obsidian-border bg-obsidian-ground/40 px-4 py-8 text-center">
                <NoCaptureArt className="h-16 w-16 text-obsidian-muted" />
                <div>
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-obsidian-ink">
                    <Camera className="h-4 w-4 text-obsidian-amber" />
                    No dispatches posted in this zone yet
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-obsidian-muted">
                    Attach a capture or log a test-square count above to open the chronological
                    field ledger.
                  </p>
                </div>
              </div>
            ) : (
              posts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-lg border border-obsidian-border bg-obsidian-ground p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-obsidian-ink">
                      {post.author
                        ? `${post.author.firstName} ${post.author.lastName}`
                        : 'Field Operator'}
                    </span>
                    <span className="font-mono text-obsidian-muted">
                      {post.space?.name || 'Zone Dispatch'} · {new Date(post.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-obsidian-ink/90">{post.body}</p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
