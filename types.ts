
export enum Company {
  GOOGLE = 'Google',
  AMAZON = 'Amazon',
  META = 'Meta',
  APPLE = 'Apple',
  NETFLIX = 'Netflix'
}

export enum Role {
  PM = 'Product Manager',
  SWE = 'Software Engineer',
  UX = 'UX Designer',
  DA = 'Data Analyst'
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD'
}

export interface MetricState {
  analyticalDepth: number;
  longTermPlanning: number;
  riskManagement: number;
  userCentricity: number;
  scalability: number;
  ownership: number;
}

export interface UserProfile {
  xp: number;
  level: number;
  rankName: string;
  badges: string[];
  totalQuestions: number;
  companyLoyalty: Record<string, number>;
}

export interface DecisionOption {
  id: string;
  text: string;
  style: string;
  impactDescription: string;
}

export interface Scenario {
  title: string;
  context: string;
  difficulty: Difficulty;
  options: DecisionOption[];
}

export interface Feedback {
  evaluation: 'STRONG' | 'MIXED' | 'WEAK';
  explanation: string;
  faangLogic: string;
  tradeOffs: string;
  optimalityGap: string;
  idealApproach: string;
  thoughtProcessEvaluation: string; // New: Detailed breakdown of the thinking style
  feasibilityAnalysis: string;      // New: Real-world implementation feasibility
  metricsChange: Partial<MetricState>;
  pointsAwarded: number;
}

export interface AssessmentHistory {
  scenario: Scenario;
  selectedOption: DecisionOption;
  feedback: Feedback;
  timestamp: number;
}

export interface FinalProfile {
  title: string;
  summary: string;
  verdict: string;
  strengths: string[];
  weaknesses: string[];
  tips: string[];
  archetypeMatch: string;
}

export interface UserSession {
  name: string;
}
