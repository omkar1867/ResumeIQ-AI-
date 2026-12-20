import { matchJobDescription } from '../../server/aiService.js';

export const handler = async (event: { httpMethod?: string; body?: string | null }) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const result = await matchJobDescription({
      resumeText: String(body.resumeText || ''),
      jobDescription: String(body.jobDescription || ''),
    });
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
    };
  } catch (error) {
    const err = error as { statusCode?: number; message?: string };
    return {
      statusCode: err.statusCode || 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: err.message || 'Unable to compare job description at this time.',
      }),
    };
  }
};
