export interface BrandEnvironment {
  appName?: string;
  shortName?: string;
  cardProductName?: string;
  supportLineName?: string;
  tagline?: string;
}

export interface BrandConfig {
  appName: string;
  shortName: string;
  cardProductName: string;
  supportLineName: string;
  tagline: string;
}

export function createBrandConfig(environment: BrandEnvironment): BrandConfig {
  return {
    appName: environment.appName?.trim() || 'نئوبانک نمونه',
    shortName: environment.shortName?.trim() || 'بانک نمونه',
    cardProductName: environment.cardProductName?.trim() || 'کارت بانکی',
    supportLineName: environment.supportLineName?.trim() || 'پشتیبانی مشتریان',
    tagline: environment.tagline?.trim() || 'همراه مالی شما',
  };
}
