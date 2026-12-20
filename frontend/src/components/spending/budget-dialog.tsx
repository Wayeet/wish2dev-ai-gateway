import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/animate-ui/components/radix/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { BudgetEntity, BudgetTargetType, ModelBudget } from '@/types/api';

export const DURATION_OPTIONS = [
  { value: 'none', label: 'Kein automatischer Reset' },
  { value: '1d', label: 'Täglich' },
  { value: '7d', label: 'Wöchentlich' },
  { value: '30d', label: 'Alle 30 Tage' },
  { value: '1mo', label: 'Monatlich' },
];

const TYPE_LABEL: Record<BudgetTargetType, string> = { team: 'Team', user: 'User', key: 'API-Key' };

interface ModelRow {
  model: string;
  amount: string;
  duration: string;
}

const toAmount = (v: number | null) => (v === null ? '' : String(v));
const parseAmount = (v: string): number | null | 'invalid' => {
  if (!v.trim()) return null;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 'invalid';
};

function DurationSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const known = DURATION_OPTIONS.some((o) => o.value === value);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {DURATION_OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
        {!known && <SelectItem value={value}>Benutzerdefiniert ({value})</SelectItem>}
      </SelectContent>
    </Select>
  );
}

interface BudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Vorgegebenes Ziel. Ohne Ziel wählt der Benutzer selbst Typ und Eintrag. */
  entity: BudgetEntity | null;
  candidates: Record<BudgetTargetType, BudgetEntity[]>;
  availableModels: string[];
}

export function BudgetDialog({ open, onOpenChange, entity, candidates, availableModels }: BudgetDialogProps) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<BudgetTargetType>(entity?.type ?? 'team');
  const [targetId, setTargetId] = useState<string>(entity?.id ?? '');
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState('none');
  const [models, setModels] = useState<ModelRow[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const target = useMemo(
    () => entity ?? candidates[type].find((c) => c.id === targetId) ?? null,
    [entity, candidates, type, targetId],
  );

  // Formular mit den aktuellen Werten des Ziels befüllen.
  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (entity) {
      setType(entity.type);
      setTargetId(entity.id);
    }
  }, [open, entity]);

  useEffect(() => {
    if (!open) return;
    setAmount(toAmount(target?.maxBudget ?? null));
    setDuration(target?.budgetDuration ?? 'none');
    setModels(
      (target?.modelBudgets ?? []).map((m: ModelBudget) => ({
        model: m.model,
        amount: toAmount(m.maxBudget),
        duration: m.budgetDuration ?? 'none',
      })),
    );
  }, [open, target]);

  const mutation = useMutation({
    mutationFn: (body: unknown) => api.put(`/budgets/${target!.type}/${encodeURIComponent(target!.id)}`, body),
    onSuccess: async () => {
      toast.success(`Budget für „${target!.name}“ gespeichert`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      onOpenChange(false);
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen'),
  });

  const submit = () => {
    setFormError(null);
    if (!target) return setFormError('Bitte ein Ziel auswählen');
    const maxBudget = parseAmount(amount);
    if (maxBudget === 'invalid') return setFormError('Bitte einen gültigen Betrag eingeben');
    const modelBudgets: ModelBudget[] = [];
    for (const row of models) {
      if (!row.model) return setFormError('Bitte für jedes Modell-Budget ein Modell wählen');
      const v = parseAmount(row.amount);
      if (v === 'invalid' || v === null) return setFormError(`Ungültiger Betrag für ${row.model}`);
      modelBudgets.push({ model: row.model, maxBudget: v, budgetDuration: row.duration === 'none' ? null : row.duration });
    }
    if (new Set(modelBudgets.map((m) => m.model)).size !== modelBudgets.length) {
      return setFormError('Jedes Modell darf nur einmal vorkommen');
    }
    mutation.mutate({ maxBudget, budgetDuration: duration === 'none' ? null : duration, modelBudgets });
  };

  const usedModels = new Set(models.map((m) => m.model));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{entity ? `Budget bearbeiten` : 'Budget zuweisen'}</DialogTitle>
          <DialogDescription>
            {entity
              ? `${TYPE_LABEL[entity.type]} „${entity.name}“ · aktuell ausgegeben: ${formatCurrency(entity.spend)}`
              : 'Wähle, ob das Budget auf einem Team, einem User oder einem API-Key liegen soll.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {!entity && (
            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
              <div className="space-y-2">
                <Label>Budget liegt auf</Label>
                <Select value={type} onValueChange={(v) => { setType(v as BudgetTargetType); setTargetId(''); }}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="team">Team</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="key">API-Key</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{TYPE_LABEL[type]}</Label>
                <Select value={targetId} onValueChange={setTargetId}>
                  <SelectTrigger className="w-full"><SelectValue placeholder={`${TYPE_LABEL[type]} auswählen …`} /></SelectTrigger>
                  <SelectContent>
                    {candidates[type].map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                        {c.maxBudget !== null && <span className="ml-2 text-xs text-muted-foreground">({formatCurrency(c.maxBudget)})</span>}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <fieldset className="grid gap-3 sm:grid-cols-2" disabled={!target}>
            <div className="space-y-2">
              <Label htmlFor="budget-amount">Gesamtbudget</Label>
              <Input id="budget-amount" inputMode="decimal" placeholder="leer = kein Limit" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="budget-duration">Zurücksetzen</Label>
              <DurationSelect id="budget-duration" value={duration} onChange={setDuration} />
            </div>
          </fieldset>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Modell-Budgets</p>
                <p className="text-xs text-muted-foreground">Zusätzliche Limits für einzelne Modelle (erfordert die Enterprise-Lizenz des Inference Backends)</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={!target || usedModels.size >= availableModels.length}
                onClick={() => setModels((m) => [...m, { model: availableModels.find((x) => !usedModels.has(x)) ?? '', amount: '', duration: duration }])}
              >
                <Plus className="size-4" /> Modell
              </Button>
            </div>
            {models.length === 0 ? (
              <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">Keine Modell-Budgets</p>
            ) : (
              <ul className="space-y-2">
                {models.map((row, idx) => (
                  <li key={idx} className="grid grid-cols-[1fr_110px_1fr_auto] items-center gap-2">
                    <Select value={row.model} onValueChange={(v) => setModels((m) => m.map((r, i) => (i === idx ? { ...r, model: v } : r)))}>
                      <SelectTrigger className="w-full" aria-label="Modell"><SelectValue placeholder="Modell" /></SelectTrigger>
                      <SelectContent>
                        {[...new Set([row.model, ...availableModels])].filter(Boolean).map((m) => (
                          <SelectItem key={m} value={m} disabled={m !== row.model && usedModels.has(m)}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input aria-label="Betrag" inputMode="decimal" placeholder="Betrag" value={row.amount} onChange={(e) => setModels((m) => m.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)))} />
                    <DurationSelect value={row.duration} onChange={(v) => setModels((m) => m.map((r, i) => (i === idx ? { ...r, duration: v } : r)))} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Modell-Budget entfernen" onClick={() => setModels((m) => m.filter((_, i) => i !== idx))}>
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {formError && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</p>}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Abbrechen</Button>
          <Button onClick={submit} disabled={!target || mutation.isPending} className="gap-2">
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
            Speichern
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
