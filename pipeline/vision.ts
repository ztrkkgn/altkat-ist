/**
 * Optional Gemini Multimodal Poster OCR Extractor.
 *
 * Istanbul's underground venues frequently drop a weekly lineup inside an
 * Instagram image/carousel with minimal caption text ("Bu hafta programımız 👆").
 * When GEMINI_API_KEY is present, this module sends the flyer image to Gemini
 * and returns plain structured Turkish event text that feeds into captionParser.
 */

export interface PosterOcrResult {
  extractedText: string | null;
  model: string;
  skippedReason?: string;
}

export async function extractPosterTextWithGemini(
  imageUrl: string,
  venueName: string
): Promise<PosterOcrResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_OCR_MODEL || 'gemini-2.5-flash';

  if (!apiKey) {
    return {
      extractedText: null,
      model,
      skippedReason: 'GEMINI_API_KEY tanımlı değil — afiş OCR atlandı',
    };
  }

  try {
    const imgResponse = await fetch(imageUrl);
    if (!imgResponse.ok) {
      return {
        extractedText: null,
        model,
        skippedReason: `Afiş indirilemedi (${imgResponse.status})`,
      };
    }

    const mimeType = imgResponse.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await imgResponse.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');

    const prompt = [
      `Bu görsel İstanbul'daki bağımsız mekan "${venueName}" tarafından Instagram'da paylaşılan bir etkinlik afişidir.`,
      'Görseldeki tüm etkinlik metinlerini oku ve aşağıdaki düz Türkçe formatta döndür:',
      'Satır 1: Etkinlik Adı',
      'Satır 2: Tarih (örn. 14 Aralık 2026) ve Kapı / Sahne saatleri',
      'Satır 3: Line-up / Sanatçılar / Oyuncular',
      'Satır 4: Giriş ücreti veya kapı politikası (varsa)',
      'Sadece görselde gerçekten yazan bilgileri yaz; uydurma.',
    ].join('\n');

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 450,
        },
      }),
    });

    if (!res.ok) {
      return {
        extractedText: null,
        model,
        skippedReason: `Gemini API hatası: HTTP ${res.status}`,
      };
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const text =
      payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('\n')
        .trim() ?? '';

    return {
      extractedText: text || null,
      model,
    };
  } catch (err) {
    return {
      extractedText: null,
      model,
      skippedReason: err instanceof Error ? err.message : 'Bilinmeyen OCR hatası',
    };
  }
}
