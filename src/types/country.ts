export type CountryPanelInfo = {
  countryKey: string;
  isoA2: string;
  nameZh: string;
  nameEn: string;
  capital: string;
  region: string;
  population: string;
  area: string;
  sculpture?: string;
  flag?: string;
};

export type CountrySelection = {
  countryKey: string;
  info: CountryPanelInfo;
};
