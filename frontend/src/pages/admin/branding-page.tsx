import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageUp, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Switch } from '@/components/animate-ui/components/radix/switch';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/animate-ui/components/radix/accordion';
import { PageHeader, Section } from '@/components/common/page-header';
import { ErrorState, PageSkeleton } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { INVERT_FILTER, resolveBrandImage } from '@/lib/branding-logo';
import type { Branding } from '@/types/api';

/** Rohformat aus branding.json – Logos als Dateinamen im Assets-Verzeichnis. */
type RawBranding = Branding;

type ImageSlotKey = 'light' | 'dark' | 'icon' | 'iconDark' | 'favicon';

interface ImageSlot {
  key: ImageSlotKey;
  label: string;
  value: string | null;
  /** Vorschau auf dunklem Hintergrund. */
  dark?: boolean;
  /** Option „Helles Bild invertieren“ für Dark-Mode-Slots. */
  invert?: { checked: boolean; source: string | null; onChange: (checked: boolean) => void };
}

interface Asset {
  name: string;
  url: string;
  size: number;
}

const NONE = '__none__';

export default function BrandingPage() {
  const queryClient = useQueryClient();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['branding-config'],
    queryFn: () => api.get<{ config: RawBranding; assets: Asset[] }>('/branding/config'),
  });
  const [draft, setDraft] = useState<RawBranding | null>(null);

  useEffect(() => {
    if (data) setDraft(structuredClone(data.config));
  }, [data]);

  const save = useMutation({
    mutationFn: (config: RawBranding) => api.put('/branding/config', config),
    onSuccess: async () => {
      toast.success('Branding gespeichert – die Änderungen sind sofort für alle sichtbar.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['branding'] }),
        queryClient.invalidateQueries({ queryKey: ['branding-config'] }),
      ]);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Speichern fehlgeschlagen'),
  });

  const header = (
    <PageHeader
      title="Branding"
      description={
        <>
          Logos, Farben und Texte des Dashboards. Die Werte werden in <code className="rounded bg-muted px-1 text-xs">config/branding.json</code> gespeichert und können dort auch direkt bearbeitet werden – ganz ohne Neustart.
        </>
      }
      actions={
        draft && (
          <>
            <Button variant="ghost" className="gap-2" onClick={() => data && setDraft(structuredClone(data.config))}>
              <RotateCcw className="size-4" /> Zurücksetzen
            </Button>
            <Button className="gap-2 rounded-full" disabled={save.isPending} onClick={() => save.mutate(draft)}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Speichern
            </Button>
          </>
        )
      }
    />
  );

  if (isPending || (data && !draft)) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data || !draft) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const set = <K extends keyof RawBranding>(key: K, value: RawBranding[K]) => setDraft({ ...draft, [key]: value });
  const setColor = (key: keyof RawBranding['colors'], value: string) => setDraft({ ...draft, colors: { ...draft.colors, [key]: value } });
  const assetUrl = (name: string | null) => (!name ? null : /^(https?:|\/|data:)/.test(name) ? name : `/branding-assets/${encodeURIComponent(name)}`);

  return (
    <div className="space-y-6">
      {header}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Section title="Allgemein">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Firmenname"><Input value={draft.companyName} onChange={(e) => set('companyName', e.target.value)} /></Field>
              <Field label="App-Name"><Input value={draft.appName} onChange={(e) => set('appName', e.target.value)} /></Field>
              <Field label="Claim" className="sm:col-span-2"><Input value={draft.tagline} onChange={(e) => set('tagline', e.target.value)} /></Field>
              <Field label="Login-Überschrift"><Input value={draft.login.headline} onChange={(e) => set('login', { ...draft.login, headline: e.target.value })} /></Field>
              <Field label="Footer-Text"><Input value={draft.footer.text} onChange={(e) => set('footer', { ...draft.footer, text: e.target.value })} /></Field>
              <Field label="Login-Untertitel" className="sm:col-span-2"><Textarea rows={2} value={draft.login.subline} onChange={(e) => set('login', { ...draft.login, subline: e.target.value })} /></Field>
            </div>
          </Section>

          <Section title="Logos" description="PNG, SVG, JPG, WebP oder ICO, max. 2 MB">
            <AssetManager
              assets={data.assets}
              slots={[
                { key: 'light', label: 'Logo (heller Modus)', value: draft.logo.light },
                {
                  key: 'dark', label: 'Logo (dunkler Modus)', value: draft.logo.dark, dark: true,
                  invert: { checked: draft.logo.darkInvert, source: draft.logo.light, onChange: (v) => set('logo', { ...draft.logo, darkInvert: v }) },
                },
                { key: 'icon', label: 'Icon Navigation (heller Modus)', value: draft.logo.icon },
                {
                  key: 'iconDark', label: 'Icon Navigation (dunkler Modus)', value: draft.logo.iconDark, dark: true,
                  invert: { checked: draft.logo.iconDarkInvert, source: draft.logo.icon, onChange: (v) => set('logo', { ...draft.logo, iconDarkInvert: v }) },
                },
                { key: 'favicon', label: 'Favicon', value: draft.favicon },
              ]}
              onChange={(slot, value) => (slot === 'favicon' ? set('favicon', value) : set('logo', { ...draft.logo, [slot]: value }))}
              assetUrl={assetUrl}
            />
          </Section>

          <Section title="Farben" description="Die Hauptfarbe prägt Navigation, Buttons und Hervorhebungen.">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <ColorField label="Hauptfarbe" value={draft.colors.primary} onChange={(v) => setColor('primary', v)} />
              <ColorField label="Text auf Hauptfarbe" value={draft.colors.primaryForeground} onChange={(v) => setColor('primaryForeground', v)} />
              <ColorField label="Akzentfarbe" value={draft.colors.accent} onChange={(v) => setColor('accent', v)} />
              <ColorField label="Status: Gut" value={draft.colors.success} onChange={(v) => setColor('success', v)} />
              <ColorField label="Status: Warnung" value={draft.colors.warning} onChange={(v) => setColor('warning', v)} />
              <ColorField label="Status: Kritisch" value={draft.colors.danger} onChange={(v) => setColor('danger', v)} />
            </div>
            <Accordion type="single" collapsible className="mt-4">
              <AccordionItem value="chart" className="border-b-0">
                <AccordionTrigger className="text-sm">Diagrammfarben (fortgeschritten)</AccordionTrigger>
                <AccordionContent className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    Feste Reihenfolge für Serien in Diagrammen. Die Standardwerte sind auf Unterscheidbarkeit bei Farbfehlsichtigkeit geprüft – bei Änderungen bitte erneut prüfen.
                  </p>
                  {(['chart', 'chartDark'] as const).map((key) => (
                    <div key={key} className="space-y-2">
                      <Label>{key === 'chart' ? 'Heller Modus' : 'Dunkler Modus'}</Label>
                      <div className="flex flex-wrap gap-2">
                        {draft.colors[key].map((c, i) => (
                          <input key={i} type="color" aria-label={`Farbe ${i + 1}`} value={c} className="size-10 cursor-pointer rounded-lg border bg-transparent p-0.5"
                            onChange={(e) => setDraft({ ...draft, colors: { ...draft.colors, [key]: draft.colors[key].map((x, j) => (j === i ? e.target.value : x)) } })} />
                        ))}
                      </div>
                    </div>
                  ))}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Section>

          <Section title="Darstellung & Region">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Standard-Modus">
                <Select value={draft.theme.defaultMode} onValueChange={(v) => set('theme', { ...draft.theme, defaultMode: v as RawBranding['theme']['defaultMode'] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">System</SelectItem>
                    <SelectItem value="light">Hell</SelectItem>
                    <SelectItem value="dark">Dunkel</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Eckenradius"><Input value={draft.theme.radius} onChange={(e) => set('theme', { ...draft.theme, radius: e.target.value })} /></Field>
              <Field label="Sprache/Region"><Input value={draft.locale} onChange={(e) => set('locale', e.target.value)} /></Field>
              <Field label="Währung (ISO)"><Input value={draft.currency} maxLength={3} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
              <Field label="Schriftart (CSS)" className="sm:col-span-2 lg:col-span-4"><Input value={draft.theme.fontFamily} onChange={(e) => set('theme', { ...draft.theme, fontFamily: e.target.value })} /></Field>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Hinweis: Das Inference Backend rechnet Kosten in USD ab. Die Währung bestimmt nur die Darstellung, es findet keine Umrechnung statt.</p>
          </Section>

          <Section title="Footer-Links">
            <div className="space-y-2">
              {draft.footer.links.map((l, i) => (
                <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                  <Input aria-label="Bezeichnung" placeholder="Impressum" value={l.label} onChange={(e) => set('footer', { ...draft.footer, links: draft.footer.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  <Input aria-label="URL" placeholder="https://…" value={l.url} onChange={(e) => set('footer', { ...draft.footer, links: draft.footer.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                  <Button variant="ghost" size="icon" aria-label="Link entfernen" onClick={() => set('footer', { ...draft.footer, links: draft.footer.links.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => set('footer', { ...draft.footer, links: [...draft.footer.links, { label: '', url: '' }] })}>
                <Plus className="size-4" /> Link hinzufügen
              </Button>
            </div>
          </Section>
        </div>

        <div className="xl:sticky xl:top-24 xl:self-start">
          <Preview draft={draft} assetUrl={assetUrl} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-2 ${className ?? ''}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} aria-label={label} className="h-9 w-12 cursor-pointer rounded-md border bg-transparent p-0.5" />
        <Input value={text} onChange={(e) => { setText(e.target.value); if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(e.target.value)) onChange(e.target.value); }} className="font-mono" />
      </div>
    </Field>
  );
}

function AssetManager({ assets, slots, onChange, assetUrl }: { assets: Asset[]; slots: ImageSlot[]; onChange: (slot: ImageSlotKey, value: string | null) => void; assetUrl: (n: string | null) => string | null }) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      await api.post('/branding/assets', form);
      toast.success(`„${file.name}“ hochgeladen`);
      await queryClient.invalidateQueries({ queryKey: ['branding-config'] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Upload fehlgeschlagen');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const remove = async (name: string) => {
    try {
      await api.delete(`/branding/assets/${encodeURIComponent(name)}`);
      toast.success('Datei gelöscht');
      await queryClient.invalidateQueries({ queryKey: ['branding-config'] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Löschen fehlgeschlagen');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {slots.map((slot) => {
          const inverted = !!slot.invert?.checked;
          const preview = inverted ? slot.invert!.source : slot.value;
          const switchId = `invert-${slot.key}`;
          return (
          <div key={slot.key} className="space-y-2">
            <Label>{slot.label}</Label>
            <div className="flex items-center gap-3">
              <div className={`grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border ${slot.dark ? 'bg-slate-900' : 'bg-white'}`}>
                {preview ? (
                  <img src={assetUrl(preview) ?? ''} alt="" className="max-h-12 max-w-12 object-contain" style={inverted ? { filter: INVERT_FILTER } : undefined} />
                ) : (
                  <span className="text-[10px] text-slate-400">leer</span>
                )}
              </div>
              <Select value={slot.value ?? NONE} disabled={inverted} onValueChange={(v) => onChange(slot.key, v === NONE ? null : v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Keins</SelectItem>
                  {assets.map((a) => <SelectItem key={a.name} value={a.name}>{a.name}</SelectItem>)}
                  {slot.value && !assets.some((a) => a.name === slot.value) && <SelectItem value={slot.value}>{slot.value}</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            {slot.invert && (
              <div className="flex items-center gap-2">
                <Switch id={switchId} checked={inverted} onCheckedChange={slot.invert.onChange} />
                <Label htmlFor={switchId} className="text-xs font-normal text-muted-foreground">
                  Helles Bild invertieren (z.&nbsp;B. schwarz → weiß)
                </Label>
              </div>
            )}
          </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-dashed p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium">Dateien im Assets-Verzeichnis</p>
          <input ref={fileRef} type="file" accept=".png,.jpg,.jpeg,.svg,.webp,.ico,.gif" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
          <Button variant="outline" size="sm" className="gap-2" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" />} Hochladen
          </Button>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {assets.map((a) => (
            <li key={a.name} className="flex items-center gap-3 rounded-lg bg-muted/50 p-2">
              <img src={a.url} alt="" className="size-8 rounded bg-white object-contain p-0.5" />
              <span className="min-w-0 flex-1 truncate text-sm">{a.name}</span>
              <span className="text-xs text-muted-foreground">{Math.round(a.size / 1024)} KB</span>
              <Button variant="ghost" size="icon" className="size-7" aria-label={`${a.name} löschen`} onClick={() => void remove(a.name)}><Trash2 className="size-3.5" /></Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Preview({ draft, assetUrl }: { draft: RawBranding; assetUrl: (n: string | null) => string | null }) {
  const c = draft.colors;
  return (
    <Section title="Vorschau" description="So wirken die aktuellen Einstellungen">
      <div className="space-y-3">
        {(['light', 'dark'] as const).map((mode) => {
          const dark = mode === 'dark';
          const logo = resolveBrandImage(draft.logo, 'full', mode);
          const icon = resolveBrandImage(draft.logo, 'icon', mode);
          const style = (inv: boolean) => (inv ? { filter: INVERT_FILTER } : undefined);
          return (
            <div key={mode} className="overflow-hidden rounded-xl border" style={{ background: dark ? '#111827' : '#f8fafc', color: dark ? '#f1f5f9' : '#0f172a', borderRadius: draft.theme.radius, fontFamily: draft.theme.fontFamily }}>
              <div className="flex items-center gap-2 border-b px-3 py-2" style={{ borderColor: dark ? '#1f2937' : '#e2e8f0' }}>
                {icon.src && <img src={assetUrl(icon.src) ?? ''} alt="" className="size-6 object-contain" style={style(icon.invert)} />}
                <span className="text-xs font-semibold">{draft.companyName}</span>
                <span className="text-[10px] opacity-60">{draft.appName}</span>
                <span className="ml-auto h-1 w-10 rounded-full" style={{ background: c.primary }} />
              </div>
              <div className="space-y-3 p-3">
                {logo.src && <img src={assetUrl(logo.src) ?? ''} alt="" className="h-10 object-contain" style={style(logo.invert)} />}
                <div className="flex gap-2">
                  <span className="rounded-md px-3 py-1.5 text-xs font-medium" style={{ background: c.primary, color: c.primaryForeground }}>Button</span>
                  <span className="rounded-md px-3 py-1.5 text-xs font-medium" style={{ background: c.accent, color: '#fff' }}>Akzent</span>
                </div>
                <div className="flex h-10 items-end gap-1">
                  {(dark ? c.chartDark : c.chart).map((col, i) => (
                    <span key={i} className="flex-1 rounded-t" style={{ background: col, height: `${40 + ((i * 37) % 60)}%` }} />
                  ))}
                </div>
                <div className="flex gap-3 text-[10px]">
                  <span style={{ color: c.success }}>● Im Rahmen</span>
                  <span style={{ color: c.warning }}>● Fast erreicht</span>
                  <span style={{ color: c.danger }}>● Überschritten</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}
