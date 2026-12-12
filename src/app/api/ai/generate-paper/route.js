import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { requireModulePermission } from '@/lib/server/permissionGuard';

export async function POST(request) {
  try {
    const body = await request.json();
    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'create',
      targetSchoolId: body?.schoolId || null,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;

    const { config, sourceMaterials = [], prompt } = body || {};
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        fallback: true,
        error: 'Server GEMINI_API_KEY is not configured; using curriculum-grounded generator.',
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const contextText = sourceMaterials
      .map((m) => `Title: ${m.title}
Chapters: ${(m.chapters || []).join(', ')}
Excerpt: ${m.extractedText || m.summary || ''}`)
      .join('\n\n---\n\n')
      .slice(0, 12000);

    const userPrompt =
      prompt ||
      `Generate a structured Pakistani board exam paper for:
Subject: ${config?.subject || 'Physics'}
Class: ${config?.grade || 'Grade 10'}
Board: ${config?.board || 'Federal Board (FBISE)'}
Difficulty: ${config?.difficulty || 'Balanced'}
MCQs: ${config?.mcqCount ?? 6}
Short Questions: ${config?.shortCount ?? 4}
Long Questions: ${config?.longCount ?? 2}
Topics/Chapters: ${(config?.selectedChapters || []).join(', ') || 'All syllabus chapters'}

Source Textbook Material:
${contextText || 'Use standard FBISE curriculum.'}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
            mcqs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctIndex: { type: Type.INTEGER },
                  marks: { type: Type.INTEGER },
                  chapter: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
              },
            },
            shortQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  marks: { type: Type.INTEGER },
                  chapter: { type: Type.STRING },
                  rubric: { type: Type.STRING },
                },
              },
            },
            longQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  marks: { type: Type.INTEGER },
                  chapter: { type: Type.STRING },
                  rubric: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return NextResponse.json({ success: true, data: parsed, provider: 'gemini-server' });
  } catch (err) {
    return NextResponse.json({
      success: false,
      fallback: true,
      error: err?.message || 'AI paper generation failed; falling back to textbook engine.',
    });
  }
}
