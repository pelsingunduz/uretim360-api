import { api, query } from './api';
import type { Definition, DefinitionKind, Definitions, Page } from './types';
export const catalogs: {
  kind: DefinitionKind;
  title: string;
  singular: string;
  field: string;
}[] = [
  {
    kind: 'production-lines',
    title: 'Bantlar',
    singular: 'Bant',
    field: 'productionLineId',
  },
  { kind: 'workers', title: 'İşçiler', singular: 'İşçi', field: 'workerId' },
  {
    kind: 'operations',
    title: 'Operasyonlar',
    singular: 'Operasyon',
    field: 'operationId',
  },
  {
    kind: 'time-slots',
    title: 'Saat Aralıkları',
    singular: 'Saat aralığı',
    field: 'timeSlotId',
  },
  { kind: 'products', title: 'Ürünler', singular: 'Ürün', field: 'productId' },
];
export async function choices(
  kind: DefinitionKind,
  signal?: AbortSignal,
  activeOnly = true,
) {
  const items: Definition[] = [];
  let page = 1;
  while (true) {
    const result = await api<Page<Definition>>(
      '/company/' +
        kind +
        query({ page, limit: 100, isActive: activeOnly ? true : undefined }),
      { signal },
    );
    items.push(...result.items);
    if (items.length >= result.total || !result.items.length) return items;
    page += 1;
  }
}
export async function allChoices(
  signal?: AbortSignal,
  includeInactive = false,
): Promise<Definitions> {
  const entries = await Promise.all(
    catalogs.map(
      async (c) =>
        [c.kind, await choices(c.kind, signal, !includeInactive)] as const,
    ),
  );
  return Object.fromEntries(entries) as Definitions;
}
