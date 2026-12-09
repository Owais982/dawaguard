import type { Importer } from './common.ts';
import { medicinesImporter } from './medicines.ts';
import { pricesImporter } from './prices.ts';
import { recallsImporter } from './recalls.ts';
import { shopsImporter } from './shops.ts';
import { listingsImporter } from './listings.ts';

export const importers: Record<string, Importer<any>> = {
  medicines: medicinesImporter,
  prices: pricesImporter,
  recalls: recallsImporter,
  shops: shopsImporter,
  listings: listingsImporter,
};

export { runImport } from './common.ts';
export type { ImportReport } from './common.ts';
