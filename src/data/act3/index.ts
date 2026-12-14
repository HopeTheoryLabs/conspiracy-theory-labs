import type { CaseFile } from './types';
import { PAST } from './past';
import { HAND } from './hand';
import { NOW } from './now';

export { ACT3_META, shapeLabel } from './meta';
export type { CaseFile } from './types';

export const CASES: CaseFile[] = [...PAST, ...HAND, ...NOW];

export const bySlug = (slug: string): CaseFile | undefined => CASES.find((c) => c.slug === slug);

export const byTheme = (theme: string): CaseFile[] => CASES.filter((c) => c.theme === theme);

export const themeOf = (slug: string) => CASES.find((c) => c.slug === slug)?.theme ?? '';
