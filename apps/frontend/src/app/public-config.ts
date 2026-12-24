import { createBrandConfig } from '@/config/brand';

export const brand = createBrandConfig({
  appName: process.env.NEXT_PUBLIC_BRAND_APP_NAME,
  shortName: process.env.NEXT_PUBLIC_BRAND_SHORT_NAME,
  cardProductName: process.env.NEXT_PUBLIC_BRAND_CARD_PRODUCT_NAME,
  supportLineName: process.env.NEXT_PUBLIC_BRAND_SUPPORT_LINE_NAME,
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE,
});
