import { Feature } from '../components/types';

/**
 * Merges portion features with base features.
 * Previously fetched portions from API; now returns base features unchanged.
 */
export const mergePortionFeatures = async (baseFeatures: Feature[]): Promise<Feature[]> => {
  return baseFeatures;
};
