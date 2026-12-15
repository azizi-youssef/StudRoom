/**
 * URL publique canonique du site (SEO : metadataBase, sitemap, robots, données structurées).
 * Définir NEXT_PUBLIC_SITE_URL au domaine de production réel (ex. https://studroom.ma).
 * Sur Vercel, repli sur le domaine de production du projet, sinon sur le domaine historique.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd}`;
  return 'https://studroom.ma';
}

export const SITE_URL = resolveSiteUrl();
