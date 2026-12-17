import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { PRODUCTS } from '../data/catalog';
import { dbRecordToProduct, wecomDb } from '../db/wecomDb';
import type { Product } from '../types/store';

export function useCatalogProducts(): {
  products: Product[];
  productMap: Map<string, Product>;
  isScaled: boolean;
} {
  const dbRecords = useLiveQuery(
    () => wecomDb.products.toArray(),
    [],
    null
  );

  const products = useMemo<Product[]>(() => {
    if (!dbRecords || dbRecords.length === 0) {
      return PRODUCTS;
    }
    return dbRecords.map(dbRecordToProduct);
  }, [dbRecords]);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  return {
    products,
    productMap,
    isScaled: products.length > PRODUCTS.length,
  };
}
