
export interface Macros {
  protein: string;
  carbs: string;
  fats: string;
  fiber?: string;
  sugar?: string;
  sodium?: string;
}

export interface IngredientDetail {
  name: string;
  role: string;
  healthImpact: 'Positive' | 'Neutral' | 'Negative';
  description: string;
  healthierAlternatives?: string[];
}

export interface PatientAdvice {
  condition: string;
  recommendation: 'Safe' | 'Caution' | 'Avoid';
  reason: string;
}

export interface HealthAnalysis {
  good: string[];
  bad: string[];
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  nutriTip: string;
  patientSafety: PatientAdvice[];
  allergens: string[];
}

export interface NutritionResult {
  foodName: string;
  calories: number;
  ingredients: string[];
  ingredientAnalysis: IngredientDetail[];
  macros: Macros;
  healthAnalysis: HealthAnalysis;
  summary: string;
  dietaryTags: string[];
}

export interface ScanHistoryItem {
  id: string;
  timestamp: number;
  image: string;
  result: NutritionResult;
}

export interface QueueItem {
  id: string;
  timestamp: number;
  image: string;
  status: 'pending' | 'processing' | 'error';
}

export interface UserProfile {
  dailyGoal: number; // Calories
  proteinGoal?: number;
  carbsGoal?: number;
  fatsGoal?: number;
  name: string;
  primaryConcern?: string;
}
