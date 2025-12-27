
export enum LandUnit {
  SQUARE_FOOT = 'Square Foot',
  HECTARE = 'Hectare',
  ACRE = 'Acre',
  DECIMAL = 'Decimal'
}

export enum Season {
  KHARIF = 'Kharif',
  RABI = 'Rabi',
  ZAID = 'Zaid'
}

export enum AppLanguage {
  ENGLISH = 'en',
  HINDI = 'hi',
  MALAYALAM = 'ml',
  TAMIL = 'ta',
  TELUGU = 'te',
  BENGALI = 'bn',
  MARATHI = 'mr'
}

export enum ThemeMode {
  LIGHT = 'light',
  DARK = 'dark',
  ADAPTIVE = 'adaptive'
}

export interface AppTheme {
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  text: string;
}

export interface LandInfo {
  area: number;
  unit: LandUnit;
}

export interface SoilData {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  moisture: number;
}

export interface AnalysisResult {
  currentVsIdeal: {
    nutrient: string;
    current: number;
    ideal: number;
    status: 'Deficit' | 'Surplus' | 'Optimal';
  }[];
  fertilizers: {
    name: string;
    amount: string;
    reason: string;
  }[];
  remediationSteps: {
    nutrient: string;
    advice: string;
  }[];
  moistureAdvice: string[];
  weatherTips: string[];
  growthTips: string[];
}

export interface AppSettings {
  isLocked: boolean;
  pin: string | null;
  language: AppLanguage;
  themeMode: ThemeMode;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  land: LandInfo;
  crop: string;
  currentSoil: SoilData;
  idealSoil: SoilData;
  result: AnalysisResult;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  provider: 'google' | 'facebook' | 'phone' | 'email';
  avatar?: string;
}
