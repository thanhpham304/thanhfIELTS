// src/services/ai/geminiService.ts
import {
  CEFRLevel,
  GeneratedDeckPayload,
  TranslationItem,
} from '@/types';

const VALID_LEVELS: CEFRLevel[] = [
  'DAILY_COMM',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
];

const LEVEL_LABELS: Record<CEFRLevel, string> = {
  DAILY_COMM: 'Giao tiếp hàng ngày thực tế',
  A1: 'Sơ cấp (A1)',
  A2: 'Sơ trung cấp (A2)',
  B1: 'Trung cấp (B1)',
  B2: 'Trung cao cấp (B2)',
  C1: 'Cao cấp (C1)',
  C2: 'Thành thạo (C2)',
};

export interface AIGradingResult {
  scoreSummary: string;
  errorAnalysis: string[];
  naturalSuggestion: string;
}

export const geminiService = {
  /**
   * Tạo prompt chuẩn để người dùng copy sang tab Gemini Plus bên ngoài
   */
  buildExternalTranslationPrompt(item: TranslationItem, userTranslation: string): string {
    const directionText =
      item.direction === 'EN_TO_VI'
        ? 'Tiếng Anh sang Tiếng Việt'
        : 'Tiếng Việt sang Tiếng Anh';

    return [
      `Bạn là gia sư tiếng Anh bản ngữ giàu kinh nghiệm. Hãy chấm và chữa bài dịch (${directionText}) sau giúp tôi:`,
      ``,
      `- Trình độ mục tiêu: ${LEVEL_LABELS[item.level]}`,
      `- Câu/từ gốc: "${item.sourceText}"`,
      `- Bản dịch của tôi: "${userTranslation.trim()}"`,
      `- Bản dịch tham khảo chuẩn: "${item.referenceTranslation}"`,
      ``,
      `Hãy phản hồi ngắn gọn, dễ hiểu theo 3 mục:`,
      `1. Đánh giá mức độ chính xác & tự nhiên (thang 10 điểm).`,
      `2. Chỉ rõ từng lỗi sai (ngữ pháp, từ vựng, mạo từ, giới từ, sắc thái diễn đạt) nếu có.`,
      `3. Đề xuất 2 cách diễn đạt tự nhiên như người bản ngữ trong giao tiếp thực tế.`,
    ].join('\n');
  },

  /**
   * Gọi trực tiếp Gemini Flash API miễn phí khi người dùng đã cấu hình API Key
   */
  async gradeTranslationDirectly(
    apiKey: string,
    item: TranslationItem,
    userTranslation: string
  ): Promise<AIGradingResult> {
    const cleanKey = apiKey.trim();
    if (!cleanKey) {
      throw new Error('MISSING_API_KEY');
    }

    const directionText =
      item.direction === 'EN_TO_VI'
        ? 'Tiếng Anh sang Tiếng Việt'
        : 'Tiếng Việt sang Tiếng Anh';

    const prompt = `
Bạn là chuyên gia ngôn ngữ Anh - Việt. Hãy chấm bài dịch (${directionText}) sau của học viên:
- Cấp độ: ${item.level}
- Đề bài gốc: "${item.sourceText}"
- Đáp án chuẩn tham khảo: "${item.referenceTranslation}"
- Bài làm của học viên: "${userTranslation.trim()}"

Trả về DUY NHẤT một đối tượng JSON hợp lệ (không bọc markdown, không giải thích thêm) theo đúng cấu trúc:
{
  "scoreSummary": "Nhận xét tổng quan 1-2 câu về độ chính xác và tự nhiên (kèm điểm số /10)",
  "errorAnalysis": ["Phân tích lỗi 1 (hoặc khen ngợi điểm dùng từ hay nếu đã đúng)", "Phân tích lỗi 2..."],
  "naturalSuggestion": "1-2 câu gợi ý diễn đạt tự nhiên nhất theo ngữ cảnh"
}
`.trim();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        cleanKey
      )}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        if (response.status === 400 || response.status === 403) {
          throw new Error('API Key không hợp lệ hoặc chưa được kích hoạt.');
        }
        if (response.status === 429) {
          throw new Error('Gemini API đang quá tải lượt gọi miễn phí, vui lòng thử lại sau giây lát.');
        }
        throw new Error(`Lỗi kết nối máy chủ AI (${response.status}): ${errText.slice(0, 80)}`);
      }

      const data = await response.json();
      const rawText: string =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

      if (!rawText) {
        throw new Error('AI không trả về nội dung phản hồi.');
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(cleaned);

      return {
        scoreSummary:
          typeof parsed.scoreSummary === 'string' && parsed.scoreSummary.trim()
            ? parsed.scoreSummary.trim()
            : 'Đã hoàn thành phân tích bản dịch.',
        errorAnalysis: Array.isArray(parsed.errorAnalysis)
          ? parsed.errorAnalysis.map((x: unknown) => String(x))
          : ['Không phát hiện lỗi nghiêm trọng nào.'],
        naturalSuggestion:
          typeof parsed.naturalSuggestion === 'string' && parsed.naturalSuggestion.trim()
            ? parsed.naturalSuggestion.trim()
            : item.referenceTranslation,
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Hết thời gian chờ phản hồi từ Gemini (quá 15 giây).');
      }
      throw err instanceof Error
        ? err
        : new Error('Không thể kết nối tới Gemini API lúc này.');
    } finally {
      clearTimeout(timeoutId);
    }
  },

  /**
   * Bước 1 của AI Deck Generator: Tạo prompt chuẩn để dán sang Gemini Plus
   */
  buildDeckGeneratorPrompt(
    level: CEFRLevel,
    topicOrVocab: string,
    count: number
  ): string {
    const safeCount = Math.min(Math.max(Number(count) || 5, 3), 20);
    const topicClean = topicOrVocab.trim() || 'Giao tiếp công sở và đời sống hàng ngày';

    return `
Hãy đóng vai chuyên gia biên soạn học liệu tiếng Anh. Tạo cho tôi một bộ bài học hoàn chỉnh về chủ đề / danh sách từ vựng: "${topicClean}" ở trình độ "${level}" (${LEVEL_LABELS[level]}).

YÊU CẦU BẮT BUỘC:
- Chỉ trả về DUY NHẤT một khối JSON hợp lệ, KHÔNG viết lời mở đầu hay kết thúc bên ngoài JSON.
- Tạo đúng ${safeCount} thẻ Flashcard (studyItems), ${safeCount} câu Điền từ (fillBlankItems), và ${safeCount} câu Dịch 2 chiều (translationItems - trộn lẫn EN_TO_VI và VI_TO_EN, gồm cả từ và câu).
- Với fillBlankItems: "sentenceWithBlank" PHẢI chứa đúng ký tự "___" (3 dấu gạch dưới) tại vị trí từ cần điền; "hint" ghi rõ gợi ý ngữ pháp/từ loại bằng tiếng Việt.

CẤU TRÚC JSON CHÍNH XÁC:
{
  "deck": {
    "title": "Tên bộ bài học ngắn gọn bằng tiếng Việt",
    "level": "${level}",
    "description": "Mô tả ngắn 1 câu về nội dung bộ bài"
  },
  "studyItems": [
    {
      "itemType": "word",
      "englishText": "Từ hoặc câu tiếng Anh",
      "ipa": "/phiên âm IPA/",
      "vietnameseMeaning": "Nghĩa tiếng Việt",
      "usageNote": "Ghi chú ngữ cảnh sử dụng thực tế"
    }
  ],
  "fillBlankItems": [
    {
      "sentenceWithBlank": "She ___ to the office every morning.",
      "hint": "chia thì hiện tại đơn ngôi thứ 3 số ít",
      "correctAnswer": "goes",
      "acceptedAnswers": ["goes"],
      "explanation": "Giải thích ngắn gọn quy tắc ngữ pháp/chính tả bằng tiếng Việt"
    }
  ],
  "translationItems": [
    {
      "direction": "VI_TO_EN",
      "itemType": "sentence",
      "sourceText": "Câu hoặc từ cần dịch",
      "referenceTranslation": "Bản dịch chuẩn tự nhiên",
      "alternativeTranslations": ["Cách dịch tương đương 1"],
      "grammarNote": "Giải thích cấu trúc/từ vựng nổi bật bằng tiếng Việt"
    }
  ]
}
`.trim();
  },

  /**
   * Bước 2 của AI Deck Generator: Bóc tách, làm sạch và kiểm tra dữ liệu JSON từ người dùng dán vào
   */
  parseAndValidateGeneratedDeck(rawInput: string): GeneratedDeckPayload {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      throw new Error('Bạn chưa dán nội dung JSON từ Gemini vào ô nhập.');
    }

    // Tự động loại bỏ markdown code fence hoặc văn bản thừa bao quanh khối { ... }
    let jsonCandidate = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const firstBrace = jsonCandidate.indexOf('{');
    const lastBrace = jsonCandidate.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      throw new Error(
        'Không tìm thấy cấu trúc JSON hợp lệ (thiếu dấu ngoặc nhọn { ... }). Hãy copy toàn bộ khối mã từ Gemini và dán lại.'
      );
    }
    jsonCandidate = jsonCandidate.slice(firstBrace, lastBrace + 1);

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonCandidate);
    } catch {
      throw new Error(
        'Lỗi cú pháp JSON (có thể bị thiếu dấu phẩy hoặc dấu ngoặc kép khi copy). Hãy bấm nút Copy ở góc khối mã trên Gemini và dán lại.'
      );
    }

    const deckRaw = parsed.deck as Record<string, unknown> | undefined;
    if (!deckRaw || typeof deckRaw !== 'object') {
      throw new Error('Thiếu trường thông tin bộ bài học ("deck").');
    }

    const title = String(deckRaw.title || '').trim();
    if (!title) {
      throw new Error('Thiếu tên bộ bài học ("deck.title").');
    }

    const rawLevel = String(deckRaw.level || 'DAILY_COMM').trim().toUpperCase() as CEFRLevel;
    const level: CEFRLevel = VALID_LEVELS.includes(rawLevel) ? rawLevel : 'DAILY_COMM';
    const description =
      String(deckRaw.description || '').trim() ||
      `Bộ bài học tạo tự động theo chủ đề ${title}.`;

    const rawStudy = Array.isArray(parsed.studyItems) ? parsed.studyItems : [];
    const rawFill = Array.isArray(parsed.fillBlankItems) ? parsed.fillBlankItems : [];
    const rawTrans = Array.isArray(parsed.translationItems) ? parsed.translationItems : [];

    if (rawStudy.length === 0 && rawFill.length === 0 && rawTrans.length === 0) {
      throw new Error(
        'Dữ liệu trống: Không tìm thấy thẻ Flashcard, Điền từ hay Dịch nào bên trong JSON.'
      );
    }

    const studyItems = rawStudy
      .map((item, idx) => {
        const obj = item as Record<string, unknown>;
        const englishText = String(obj.englishText || '').trim();
        const vietnameseMeaning = String(obj.vietnameseMeaning || '').trim();
        if (!englishText || !vietnameseMeaning) {
          throw new Error(
            `Thẻ Flashcard số ${idx + 1} bị thiếu "englishText" hoặc "vietnameseMeaning".`
          );
        }
        return {
          itemType: obj.itemType === 'sentence' ? ('sentence' as const) : ('word' as const),
          englishText,
          ipa: String(obj.ipa || '').trim() || '/.../',
          vietnameseMeaning,
          usageNote:
            String(obj.usageNote || '').trim() || 'Dùng trong giao tiếp và ngữ cảnh hàng ngày.',
        };
      });

    const fillBlankItems = rawFill.map((item, idx) => {
      const obj = item as Record<string, unknown>;
      const sentenceWithBlank = String(obj.sentenceWithBlank || '').trim();
      const correctAnswer = String(obj.correctAnswer || '').trim();
      if (!sentenceWithBlank || !correctAnswer) {
        throw new Error(
          `Câu Điền từ số ${idx + 1} bị thiếu "sentenceWithBlank" hoặc "correctAnswer".`
        );
      }
      const normalizedSentence = sentenceWithBlank.includes('___')
        ? sentenceWithBlank
        : `${sentenceWithBlank} (___)`;

      const accepted = Array.isArray(obj.acceptedAnswers)
        ? obj.acceptedAnswers.map((a) => String(a).trim()).filter(Boolean)
        : [];
      if (!accepted.some((a) => a.toLowerCase() === correctAnswer.toLowerCase())) {
        accepted.unshift(correctAnswer);
      }

      return {
        sentenceWithBlank: normalizedSentence,
        hint: String(obj.hint || '').trim() || 'điền từ phù hợp ngữ cảnh',
        correctAnswer,
        acceptedAnswers: accepted,
        explanation:
          String(obj.explanation || '').trim() ||
          `Đáp án chính xác là "${correctAnswer}".`,
      };
    });

    const translationItems = rawTrans.map((item, idx) => {
      const obj = item as Record<string, unknown>;
      const sourceText = String(obj.sourceText || '').trim();
      const referenceTranslation = String(obj.referenceTranslation || '').trim();
      if (!sourceText || !referenceTranslation) {
        throw new Error(
          `Câu Dịch số ${idx + 1} bị thiếu "sourceText" hoặc "referenceTranslation".`
        );
      }
      const direction =
        obj.direction === 'EN_TO_VI' ? ('EN_TO_VI' as const) : ('VI_TO_EN' as const);

      const alternatives = Array.isArray(obj.alternativeTranslations)
        ? obj.alternativeTranslations.map((a) => String(a).trim()).filter(Boolean)
        : [];

      return {
        direction,
        itemType: obj.itemType === 'word' ? ('word' as const) : ('sentence' as const),
        sourceText,
        referenceTranslation,
        alternativeTranslations: alternatives,
        grammarNote:
          String(obj.grammarNote || '').trim() ||
          'Chú ý cấu trúc câu và sắc thái tự nhiên khi dịch.',
      };
    });

    return {
      deck: { title, level, description },
      studyItems,
      fillBlankItems,
      translationItems,
    };
  },
};