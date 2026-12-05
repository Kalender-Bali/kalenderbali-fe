import type { QueryClient, QueryFilters } from '@tanstack/react-query';

const deletedQueries = new WeakSet<object>();

export function isQueryPendingRemoval(query: object) {
  return deletedQueries.has(query);
}

export function removeQueriesAfterDelete(client: QueryClient, filters: QueryFilters) {
  const cache = client.getQueryCache();
  for (const query of cache.findAll(filters)) {
    if (query.getObserversCount() === 0) {
      cache.remove(query);
      continue;
    }
    // Keep the mounted observer attached and suppress its automatic reads.
    deletedQueries.add(query);
    const unsubscribe = cache.subscribe(event => {
      if (event.query !== query) return;
      if (event.type === 'observerRemoved' && query.getObserversCount() === 0) cache.remove(query);
      if (event.type === 'removed') unsubscribe();
    });
    void query.cancel({ revert: true });
  }
}
