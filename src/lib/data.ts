import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export type Lang = 'r' | 'python' | 'spark';
export const LANGS: Lang[] = ['r', 'python', 'spark'];
export const LANG_NAME: Record<Lang, string> = { r: 'R', python: 'Python', spark: 'Spark' };
export type StatusKey = 'none' | 'planned' | 'in-progress' | 'available' | 'verified';
export type Impl = { status: StatusKey; api?: string; ref?: string; reference?: string; lifecycle?: 'experimental' | 'superseded' | 'deprecated' };
export type Model = {
  id: string; group: string; name: string; summary: string; equation?: string; note?: string; glyph: string;
  effects?: string[]; page?: boolean; see?: string; lesson?: string; lede?: string; r: Impl; python: Impl; spark: Impl;
};
export type Capabilities = { groups: { id: string; title: string }[]; models: Model[] };

const root = process.cwd();
export function capabilities(): Capabilities {
  return yaml.load(fs.readFileSync(path.join(root, 'content/capabilities.yaml'), 'utf8')) as Capabilities;
}
export function model(id: string): Model | undefined {
  return capabilities().models.find((m) => m.id === id);
}
/** A model's own page, or the section of another model's page that covers it (`see`); undefined when neither exists. */
export const modelHref = (m: Model) => (m.page ? `/models/${m.id}/` : m.see);

export type ApiParam = { name: string; type?: string; default?: string | null; description?: string };
export type ApiDoc = {
  lang: Lang; package: string; version: string; symbol: string; title: string; model?: string;
  summary: string; description: string[]; signatures: string[];
  paramGroups: { title: string; intro?: string; params: ApiParam[] }[];
  attributes?: { name: string; description?: string }[];
  methods?: { name: string; signature?: string; summary?: string }[];
  value?: { intro: string; items: { name: string; description: string }[] };
  example?: { language: string; code: string; source: string } | null;
  source: { repo: string; path: string; commit: string; url: string };
};
export type ApiEntry = { lang: Lang; symbol: string; title: string; summary: string; model?: string; package: string; version: string };
export function apiIndex(): ApiEntry[] {
  return JSON.parse(fs.readFileSync(path.join(root, 'generated/api/index.json'), 'utf8'));
}
export function apiDoc(lang: string, symbol: string): ApiDoc {
  return JSON.parse(fs.readFileSync(path.join(root, 'generated/api', lang, `${symbol}.json`), 'utf8'));
}
export function generated<T>(p: string): T {
  return JSON.parse(fs.readFileSync(path.join(root, 'generated', p), 'utf8'));
}
export const apiHref = (ref: string) => `/packages/${ref}/`;

export type Lesson = {
  slug: string; track: string; order: number; title: string; lede: string; minutes: number;
  needs?: string; uses: string[]; sections: { id: string; label: string }[];
};
export type Lessons = { tracks: { id: string; title: string; next?: string }[]; lessons: Lesson[] };
export function lessons(): Lessons {
  return yaml.load(fs.readFileSync(path.join(root, 'content/lessons/index.yaml'), 'utf8')) as Lessons;
}

export type Algorithm = {
  slug: string; group: string; name: string; summary: string; usedBy: string; packages: Lang[]; partial?: Lang[];
  title?: string; lede?: string; model?: string; entry?: Partial<Record<Lang, string>>; page?: boolean; see?: string;
};
export type Algorithms = { groups: { id: string; title: string }[]; algorithms: Algorithm[] };
export function algorithms(): Algorithms {
  return yaml.load(fs.readFileSync(path.join(root, 'content/algorithms/index.yaml'), 'utf8')) as Algorithms;
}
