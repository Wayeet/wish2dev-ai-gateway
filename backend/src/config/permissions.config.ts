/**
 * Alle Funktionen (Features) des Dashboards, die einem Nicht-Admin einzeln
 * freigeschaltet werden können. Admins haben immer alle Rechte und dürfen
 * zusätzlich Benutzer und Branding verwalten.
 */
export const PERMISSIONS = [
  'dashboard.view',
  'usage.view',
  'spending.view',
  'spending.edit',
  'guardrails.view',
  'guardrails.edit',
  'models.view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ['admin', 'user'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSION_LABELS: Record<Permission, { label: string; description: string; group: string }> = {
  'dashboard.view': {
    group: 'Dashboard',
    label: 'Dashboard ansehen',
    description: 'Übersicht mit den wichtigsten Kennzahlen',
  },
  'usage.view': {
    group: 'Nutzung',
    label: 'Nutzung ansehen',
    description: 'Detaillierte KPIs nach Modell, Provider, Key, Team und User',
  },
  'spending.view': {
    group: 'Ausgaben',
    label: 'Budgets ansehen',
    description: 'Budgets und Ausgaben von Teams, Usern und Keys',
  },
  'spending.edit': {
    group: 'Ausgaben',
    label: 'Budgets bearbeiten',
    description: 'Budgets setzen, ändern und Modell-Budgets zuweisen',
  },
  'guardrails.view': {
    group: 'Guardrails',
    label: 'Guardrails ansehen',
    description: 'Vorhandene Guardrails und ihre Zuweisungen',
  },
  'guardrails.edit': {
    group: 'Guardrails',
    label: 'Guardrails zuweisen',
    description: 'Guardrails Teams und Keys zuweisen oder entfernen',
  },
  'models.view': {
    group: 'Modelle',
    label: 'Modelle ansehen',
    description: 'Angeschlossene Modelle und ihre Kosten',
  },
};

/** Rechte, die ein neu angelegter Nicht-Admin standardmäßig erhält. */
export const DEFAULT_USER_PERMISSIONS: Permission[] = ['dashboard.view', 'usage.view', 'models.view'];

export function isPermission(value: unknown): value is Permission {
  return typeof value === 'string' && (PERMISSIONS as readonly string[]).includes(value);
}
