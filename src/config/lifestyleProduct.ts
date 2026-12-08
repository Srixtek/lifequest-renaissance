/**
 * Produit Lifestyle (hors gameplay RPG). Les tables et ledgers historiques restent en base ;
 * les nouveaux crédits wallet depuis habitudes / quêtes / paliers sont désactivés.
 * En Jest : `EXPO_PUBLIC_LIFESTYLE_PRODUCT=0` (voir jestPolicySetup) pour les suites économie historiques.
 */
export const LIFESTYLE_PRODUCT = (process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT ?? '1') !== '0';