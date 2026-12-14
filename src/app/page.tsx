import React from 'react';
import { HeroSection } from '@/components/home/hero-section';
import { BenefitsSection } from '@/components/home/benefits-section';
import { FeaturedProperties } from '@/components/home/featured-properties';
import { HowItWorksPreview } from '@/components/home/how-it-works-preview';
import { LandlordBanner } from '@/components/home/landlord-banner';
import { SupportedUniversitiesBanner } from '@/components/home/SupportedUniversitiesBanner';
import { PropertyDetail } from '@/shared/types';
import { DbUniversity } from '@/shared/types/database';
import { PROPERTIES_DATA } from '@/data/properties';

import { getApiBaseUrl } from '@/lib/api-config';

const API_URL = getApiBaseUrl();

async function getFeaturedProperties(): Promise<PropertyDetail[]> {
  try {
    const res = await fetch(`${API_URL}/properties/featured`, {
      cache: 'no-store',
    });
    if (!res.ok) return staticFeatured();
    const json = await res.json();
    const data: PropertyDetail[] = json.data ?? [];
    return data.length > 0 ? data : staticFeatured();
  } catch {
    // API indisponible : on affiche la sélection éditoriale locale plutôt qu'une section vide
    return staticFeatured();
  }
}

function staticFeatured(): PropertyDetail[] {
  return PROPERTIES_DATA.filter((p) => p.featured);
}

async function getUniversities(): Promise<DbUniversity[]> {
  try {
    const res = await fetch(`${API_URL}/universities`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [universities, properties] = await Promise.all([
    getUniversities(),
    getFeaturedProperties(),
  ]);

  return (
    <>
      <HeroSection universities={universities} featuredProperty={properties[0] ?? null} />
      <BenefitsSection />
      <FeaturedProperties properties={properties} />
      <HowItWorksPreview />
      <LandlordBanner />
      <SupportedUniversitiesBanner />
    </>
  );
}
