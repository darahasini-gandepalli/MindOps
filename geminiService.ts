
import { GoogleGenAI, Type } from "@google/genai";
import { Company, Role, Difficulty, Scenario, Feedback, MetricState, FinalProfile, AssessmentHistory } from "./types";

const SYSTEM_INSTRUCTION = `You are an elite FAANG Interview Designer and Senior Staff Member. 
Your tone is professional, direct, and intellectually demanding.
You focus on Situational Judgment, not textbook knowledge.
Every scenario must involve a high-stakes trade-off (e.g., Speed vs. Quality, Privacy vs. Personalization).
NO generic questions. NO jargon. NO "correct" answer—only stronger and weaker trade-offs.`;

export const generateScenarioBatch = async (
  company: Company, 
  role: Role, 
  difficulty: Difficulty,
  count: number = 1
): Promise<Scenario> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Generate a highly specific ${difficulty} level situational assessment question for a ${role} at ${company}.
    Focus on ${difficulty === Difficulty.HARD ? 'extreme ambiguity and multi-year impact' : 'immediate tactical trade-offs'}.
    The scenario must describe a realistic crisis or project bottleneck.`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          context: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                text: { type: Type.STRING },
                style: { type: Type.STRING },
                impactDescription: { type: Type.STRING }
              },
              required: ['id', 'text', 'style', 'impactDescription']
            },
            minItems: 3,
            maxItems: 4
          }
        },
        required: ['title', 'context', 'options']
      }
    }
  });
  const data = JSON.parse(response.text);
  return { ...data, difficulty };
};

export const evaluateChoice = async (
  company: Company,
  role: Role,
  scenario: Scenario,
  choiceText: string
): Promise<Feedback> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Evaluate this decision in the context of ${company} culture:
    Scenario: ${scenario.context}
    Choice: ${choiceText}
    Role: ${role}
    
    CRITICAL: 
    1. Identify the "Thought Process Evaluation"—how did the user likely arrive at this? (e.g., Tactical vs Strategic, Risk-Averse vs Aggressive).
    2. Provide a "Feasibility Analysis"—In the actual infrastructure or business climate of ${company}, how likely is this to succeed or fail? 
    3. Identify the "Optimality Gap"—even if STRONG, what was missed?`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          evaluation: { type: Type.STRING, enum: ['STRONG', 'MIXED', 'WEAK'] },
          explanation: { type: Type.STRING },
          faangLogic: { type: Type.STRING },
          tradeOffs: { type: Type.STRING },
          optimalityGap: { type: Type.STRING },
          idealApproach: { type: Type.STRING },
          thoughtProcessEvaluation: { type: Type.STRING },
          feasibilityAnalysis: { type: Type.STRING },
          metricsChange: {
            type: Type.OBJECT,
            properties: {
              analyticalDepth: { type: Type.NUMBER },
              longTermPlanning: { type: Type.NUMBER },
              riskManagement: { type: Type.NUMBER },
              userCentricity: { type: Type.NUMBER },
              scalability: { type: Type.NUMBER },
              ownership: { type: Type.NUMBER }
            }
          }
        },
        required: ['evaluation', 'explanation', 'faangLogic', 'tradeOffs', 'optimalityGap', 'idealApproach', 'thoughtProcessEvaluation', 'feasibilityAnalysis', 'metricsChange']
      }
    }
  });
  const parsed = JSON.parse(response.text);
  
  const pointsMap = { STRONG: 100, MIXED: 50, WEAK: 10 };
  const multiplier = scenario.difficulty === Difficulty.HARD ? 2 : scenario.difficulty === Difficulty.MEDIUM ? 1.5 : 1;
  const pointsAwarded = Math.round(pointsMap[parsed.evaluation as keyof typeof pointsMap] * multiplier);

  return { ...parsed, pointsAwarded };
};

export const generateFinalProfile = async (
  company: Company,
  role: Role,
  history: AssessmentHistory[],
  metrics: MetricState
): Promise<FinalProfile> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const summaryText = history.map(h => `- ${h.scenario.title}: Selected "${h.selectedOption.text}" (${h.feedback.evaluation})`).join('\n');
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Synthesize a final thinking profile for this ${role} candidate who interviewed at ${company}.
    Assessment History:
    ${summaryText}
    Final Metrics: ${JSON.stringify(metrics)}`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          verdict: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          tips: { type: Type.ARRAY, items: { type: Type.STRING } },
          archetypeMatch: { type: Type.STRING }
        },
        required: ['title', 'summary', 'verdict', 'strengths', 'weaknesses', 'tips', 'archetypeMatch']
      }
    }
  });
  return JSON.parse(response.text);
};
