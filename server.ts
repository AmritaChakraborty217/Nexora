import express from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required');
  }
  return new GoogleGenAI({ apiKey });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // AI Skill Analysis Endpoint
  app.post('/api/analyze-skills', async (req, res) => {
    try {
      const { userSkills, targetCareer, resumeText } = req.body;

      const ai = getGeminiClient();
      const prompt = `
You are an expert tech career counselor and senior engineering recruiter.
Analyze the following skill profile against the target career: "${targetCareer || 'AI/ML Engineer'}".

User Skills/Resume Info:
${resumeText ? `Resume/Skills Text: ${resumeText}` : JSON.stringify(userSkills)}

Provide a structured JSON output with:
1. "careerReadiness": a score from 0 to 100 based on job readiness.
2. "criticalGapsCount": number of critical missing skills.
3. "summary": brief 2-sentence summary of career gaps and strengths.
4. "skills": an array of skill objects with format:
   [{ "id": "string", "name": "string", "currentLevel": number (0-100), "targetLevel": number (0-100), "category": "High Priority Interventions" | "Developing Areas" | "Strong Competencies", "priority": "critical" | "high" | "medium" | "low", "description": "string", "gapPercentage": number }]
5. "recommendations": array of top 3 actionable project recommendations.

Return ONLY valid JSON.
`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json'
        }
      });

      const resultText = response.text || '{}';
      const parsed = JSON.parse(resultText);
      res.json({ success: true, data: parsed });
    } catch (error: any) {
      console.error('Error analyzing skills:', error);
      res.status(500).json({ success: false, error: error.message || 'Failed to analyze skills' });
    }
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillGap AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

