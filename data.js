/* Data struktur soal Goethe-Zertifikat B1 (Lesen & Hören) dan tabel penilaian resmi */

(function (global) {
  "use strict";

  const OPTIONS = {
    RF: [
      { value: "Richtig", short: "Richtig", alias: ["R", "RICHTIG", "T", "TRUE", "BENAR"] },
      { value: "Falsch", short: "Falsch", alias: ["F", "FALSCH", "FALSE", "SALAH"] }
    ],
    ABC: [
      { value: "A", short: "A", alias: ["A"] },
      { value: "B", short: "B", alias: ["B"] },
      { value: "C", short: "C", alias: ["C"] }
    ],
    JN: [
      { value: "Ja", short: "Ja", alias: ["J", "JA", "Y", "YES", "YA"] },
      { value: "Nein", short: "Nein", alias: ["N", "NEIN", "NO", "TIDAK"] }
    ],
    MATCH11: [
      { value: "A", short: "A", alias: ["A"] },
      { value: "B", short: "B", alias: ["B"] },
      { value: "C", short: "C", alias: ["C"] },
      { value: "D", short: "D", alias: ["D"] },
      { value: "E", short: "E", alias: ["E"] },
      { value: "F", short: "F", alias: ["F"] },
      { value: "G", short: "G", alias: ["G"] },
      { value: "H", short: "H", alias: ["H"] },
      { value: "I", short: "I", alias: ["I"] },
      { value: "J", short: "J", alias: ["J"] },
      { value: "0 (NONE)", short: "0 (NONE)", alias: ["0", "NONE", "0(NONE)", "NULL", "-", "O"] }
    ]
  };

  function makeRange(start, end, type, labelPrefix) {
    const items = [];
    for (let num = start; num <= end; num += 1) {
      items.push({
        number: num,
        type,
        label: labelPrefix ? `${labelPrefix} ${num}` : `Soal ${num}`,
        options: OPTIONS[type]
      });
    }
    return items;
  }

  const EXAM_MODULES = {
    lesen: {
      id: "lesen",
      title: "Lesen",
      fullTitle: "Lesen (Membaca)",
      recommendedMinutes: 65,
      totalQuestions: 30,
      sections: [
        {
          id: "lesen-t1",
          shortTitle: "Teil 1",
          title: "Teil 1 (Soal 1–6)",
          subtitle: "Richtig / Falsch",
          questions: makeRange(1, 6, "RF")
        },
        {
          id: "lesen-t2-1",
          shortTitle: "Teil 2 (1)",
          title: "Teil 2 (1) (Soal 7–9)",
          subtitle: "Pilihan A / B / C",
          questions: makeRange(7, 9, "ABC")
        },
        {
          id: "lesen-t2-2",
          shortTitle: "Teil 2 (2)",
          title: "Teil 2 (2) (Soal 10–12)",
          subtitle: "Pilihan A / B / C",
          questions: makeRange(10, 12, "ABC")
        },
        {
          id: "lesen-t3",
          shortTitle: "Teil 3",
          title: "Teil 3 (Soal 13–19)",
          subtitle: "Pilihan A–J atau 0 (NONE)",
          wideOptions: true,
          questions: makeRange(13, 19, "MATCH11")
        },
        {
          id: "lesen-t4",
          shortTitle: "Teil 4",
          title: "Teil 4 (Soal 20–26)",
          subtitle: "Ja / Nein",
          questions: makeRange(20, 26, "JN")
        },
        {
          id: "lesen-t5",
          shortTitle: "Teil 5",
          title: "Teil 5 (Soal 27–30)",
          subtitle: "Pilihan A / B / C",
          questions: makeRange(27, 30, "ABC")
        }
      ]
    },
    horen: {
      id: "horen",
      title: "Hören",
      fullTitle: "Hören (Mendengarkan)",
      recommendedMinutes: 40,
      totalQuestions: 30,
      sections: [
        {
          id: "horen-t1",
          shortTitle: "Teil 1",
          title: "Teil 1 (Soal 1–10)",
          subtitle: "Ganjil: Richtig / Falsch • Genap: A / B / C",
          questions: [
            { number: 1, type: "RF", options: OPTIONS.RF },
            { number: 2, type: "ABC", options: OPTIONS.ABC },
            { number: 3, type: "RF", options: OPTIONS.RF },
            { number: 4, type: "ABC", options: OPTIONS.ABC },
            { number: 5, type: "RF", options: OPTIONS.RF },
            { number: 6, type: "ABC", options: OPTIONS.ABC },
            { number: 7, type: "RF", options: OPTIONS.RF },
            { number: 8, type: "ABC", options: OPTIONS.ABC },
            { number: 9, type: "RF", options: OPTIONS.RF },
            { number: 10, type: "ABC", options: OPTIONS.ABC }
          ]
        },
        {
          id: "horen-t2",
          shortTitle: "Teil 2",
          title: "Teil 2 (Soal 11–15)",
          subtitle: "Pilihan A / B / C",
          questions: makeRange(11, 15, "ABC")
        },
        {
          id: "horen-t3",
          shortTitle: "Teil 3",
          title: "Teil 3 (Soal 16–22)",
          subtitle: "Richtig / Falsch",
          questions: makeRange(16, 22, "RF")
        },
        {
          id: "horen-t4",
          shortTitle: "Teil 4",
          title: "Teil 4 (Soal 23–30)",
          subtitle: "Pilihan A / B / C",
          questions: makeRange(23, 30, "ABC")
        }
      ]
    }
  };

  // Tabel penilaian resmi standar Goethe B1 (30 soal)
  const GOETHE_SCORE_TABLE = [
    { correct: 30, score: 100, predicate: "Sehr gut", passed: true },
    { correct: 29, score: 97, predicate: "Sehr gut", passed: true },
    { correct: 28, score: 93, predicate: "Sehr gut", passed: true },
    { correct: 27, score: 90, predicate: "Sehr gut", passed: true },
    { correct: 26, score: 87, predicate: "Gut", passed: true },
    { correct: 25, score: 83, predicate: "Gut", passed: true },
    { correct: 24, score: 80, predicate: "Gut", passed: true },
    { correct: 23, score: 77, predicate: "Befriedigend", passed: true },
    { correct: 22, score: 73, predicate: "Befriedigend", passed: true },
    { correct: 21, score: 70, predicate: "Befriedigend", passed: true },
    { correct: 20, score: 67, predicate: "Ausreichend", passed: true },
    { correct: 19, score: 63, predicate: "Ausreichend", passed: true },
    { correct: 18, score: 60, predicate: "Ausreichend", passed: true },
    { correct: 17, score: 57, predicate: "Nicht bestanden", passed: false },
    { correct: 16, score: 53, predicate: "Nicht bestanden", passed: false },
    { correct: 15, score: 50, predicate: "Nicht bestanden", passed: false },
    { correct: 14, score: 47, predicate: "Nicht bestanden", passed: false },
    { correct: 13, score: 43, predicate: "Nicht bestanden", passed: false },
    { correct: 12, score: 40, predicate: "Nicht bestanden", passed: false },
    { correct: 11, score: 37, predicate: "Nicht bestanden", passed: false },
    { correct: 10, score: 33, predicate: "Nicht bestanden", passed: false },
    { correct: 9, score: 30, predicate: "Nicht bestanden", passed: false },
    { correct: 8, score: 27, predicate: "Nicht bestanden", passed: false },
    { correct: 7, score: 23, predicate: "Nicht bestanden", passed: false },
    { correct: 6, score: 20, predicate: "Nicht bestanden", passed: false },
    { correct: 5, score: 17, predicate: "Nicht bestanden", passed: false },
    { correct: 4, score: 13, predicate: "Nicht bestanden", passed: false },
    { correct: 3, score: 10, predicate: "Nicht bestanden", passed: false },
    { correct: 2, score: 7, predicate: "Nicht bestanden", passed: false },
    { correct: 1, score: 3, predicate: "Nicht bestanden", passed: false },
    { correct: 0, score: 0, predicate: "Nicht bestanden", passed: false }
  ];

  const SCORE_MAP = Object.fromEntries(
    GOETHE_SCORE_TABLE.map((row) => [row.correct, row])
  );

  function getGoetheGrade(correctCount) {
    const clamped = Math.max(0, Math.min(30, Number(correctCount) || 0));
    const entry = SCORE_MAP[clamped];
    let targetStatus = "below";
    if (clamped >= 26) {
      targetStatus = "above";
    } else if (clamped >= 23) {
      targetStatus = "in_target";
    } else if (clamped >= 18) {
      targetStatus = "passing";
    }
    return {
      ...entry,
      targetStatus,
      inSafeTarget: clamped >= 23
    };
  }

  function getModuleQuestions(moduleId) {
    const mod = EXAM_MODULES[moduleId];
    if (!mod) return [];
    return mod.sections.flatMap((sec) => sec.questions);
  }

  function normalizeTokenForQuestion(rawToken, question) {
    const cleaned = String(rawToken || "")
      .trim()
      .toUpperCase()
      .replace(/^\d+[\.\)\:\-]\s*/, "")
      .replace(/\s+/g, "");

    if (!cleaned) return null;

    for (const opt of question.options) {
      if (opt.value.toUpperCase().replace(/\s+/g, "") === cleaned) {
        return opt.value;
      }
      if (opt.alias.some((a) => a === cleaned)) {
        return opt.value;
      }
    }
    return null;
  }

  function parseAnswerKeyText(rawText, moduleId) {
    const questions = getModuleQuestions(moduleId);
    if (!rawText || !rawText.trim()) {
      return { ok: false, error: "Teks kunci jawaban masih kosong.", keys: {} };
    }

    // Handle "0 (NONE)" as a single token before splitting, and strip 1..30 prefixes safely
    const prepared = rawText
      .replace(/0\s*\(\s*NONE\s*\)/gi, "0")
      .replace(/(^|[\s,;])(?:[1-9]|[12]\d|30)\s*[\.\)\:\-]\s*/g, "$1");

    const tokens = prepared
      .split(/[\s,;|\t\n\r]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    if (tokens.length === 0) {
      return { ok: false, error: "Tidak ditemukan jawaban yang valid.", keys: {} };
    }

    if (tokens.length > questions.length) {
      return {
        ok: false,
        error: `Terlalu banyak item (${tokens.length} terbaca, maksimal ${questions.length}).`,
        keys: {}
      };
    }

    const parsedKeys = {};
    const errors = [];

    for (let i = 0; i < tokens.length; i += 1) {
      const q = questions[i];
      const normalized = normalizeTokenForQuestion(tokens[i], q);
      if (!normalized) {
        const expected = q.options.map((o) => o.short).join("/");
        errors.push(`No. ${q.number}: "${tokens[i]}" tidak cocok (harus ${expected})`);
      } else {
        parsedKeys[q.number] = normalized;
      }
    }

    if (errors.length > 0) {
      return {
        ok: false,
        error: errors.slice(0, 3).join(" • ") + (errors.length > 3 ? ` (+${errors.length - 3} lainnya)` : ""),
        keys: {}
      };
    }

    return {
      ok: true,
      count: tokens.length,
      keys: parsedKeys
    };
  }

  function parseAnswerKeyFromOCR(rawText, moduleId) {
    const questions = getModuleQuestions(moduleId);
    const qMap = Object.fromEntries(questions.map((q) => [q.number, q]));

    if (!rawText || !rawText.trim()) {
      return {
        ok: false,
        keys: {},
        matchedCount: 0,
        method: "numbered",
        error: "Tidak ada teks yang terbaca dari gambar."
      };
    }

    // Bersihkan judul/heading umum agar angka pada "Teil 1", "B1", dll tidak tertukar dengan nomor soal
    const cleaned = rawText
      .replace(/0\s*\(\s*NONE\s*\)/gi, "0")
      .replace(/\(\s*NONE\s*\)/gi, "0")
      .replace(/\bTeil\s*\d+(?:\s*\(\s*\d+\s*\))?/gi, " ")
      .replace(/\b(?:Goethe(?:-Zertifikat)?|Zertifikat|Modelltest|Übungstest|Uebungstest|Test\s*\d+|B1|Lesen|Hören|Hoeren|Lösungen|Loesungen|Lösungsschlüssel|Loesungsschluessel|Antwortbogen|Kandidatenblätter)\b/gi, " ");

    const numberedKeys = {};
    const pairRegex =
      /(?:^|[\s,;|\[\(])([1-9]|[12]\d|30)(?:[\s.\):\-/]+([A-Za-z0]+)|([A-Za-z]+))(?=$|[\s,;|.\)\]])/g;

    let match;
    while ((match = pairRegex.exec(cleaned)) !== null) {
      const num = Number(match[1]);
      const rawAns = match[2] || match[3];
      const q = qMap[num];
      if (!q || !rawAns) continue;

      const normalized = normalizeTokenForQuestion(rawAns, q);
      if (normalized && !numberedKeys[num]) {
        numberedKeys[num] = normalized;
      }
    }

    const numberedCount = Object.keys(numberedKeys).length;
    if (numberedCount >= 3) {
      return {
        ok: true,
        keys: numberedKeys,
        matchedCount: numberedCount,
        method: "numbered"
      };
    }

    // Fallback ke urutan token berurutan jika gambar tidak mencantumkan nomor soal
    const sequential = parseAnswerKeyText(cleaned, moduleId);
    if (sequential.ok) {
      return {
        ok: true,
        keys: sequential.keys,
        matchedCount: sequential.count,
        method: "sequential"
      };
    }

    return {
      ok: false,
      keys: numberedKeys,
      matchedCount: numberedCount,
      method: "numbered",
      error:
        "Kunci jawaban belum terbaca jelas. Coba crop lebih dekat ke daftar nomor 1–30 atau perbaiki teks hasil scan secara manual."
    };
  }

  function parseDurationParam(raw) {
    if (!raw) return 0;
    const str = String(raw).trim().toLowerCase();
    if (/^\d+$/.test(str)) return Number(str);
    let total = 0;
    const h = str.match(/(\d+)h/);
    const m = str.match(/(\d+)m/);
    const s = str.match(/(\d+)s/);
    if (h) total += Number(h[1]) * 3600;
    if (m) total += Number(m[1]) * 60;
    if (s) total += Number(s[1]);
    return total;
  }

  function parseYouTubeUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) {
      return { ok: false, error: "Masukkan link YouTube terlebih dahulu." };
    }

    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return {
        ok: true,
        videoId: trimmed,
        startSeconds: 0,
        watchUrl: `https://www.youtube.com/watch?v=${trimmed}`
      };
    }

    let url;
    try {
      const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      url = new URL(withProto);
    } catch (_) {
      return { ok: false, error: "Format link YouTube tidak valid." };
    }

    const host = url.hostname.replace(/^www\./i, "").replace(/^m\./i, "").toLowerCase();
    let videoId = "";

    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v") || "";
      } else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live", "v"].includes(parts[0]) && parts[1]) {
          videoId = parts[1];
        }
      }
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return {
        ok: false,
        error: "ID video YouTube tidak ditemukan. Gunakan link seperti youtube.com/watch?v=... atau youtu.be/..."
      };
    }

    const startSeconds = parseDurationParam(url.searchParams.get("t") || url.searchParams.get("start"));
    return {
      ok: true,
      videoId,
      startSeconds,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}${startSeconds > 0 ? `&t=${startSeconds}s` : ""}`
    };
  }

  function gradeModule(moduleId, userAnswers, answerKeys) {
    const mod = EXAM_MODULES[moduleId];
    const sectionBreakdown = [];
    let totalCorrect = 0;
    let totalAnswered = 0;
    let totalKeysFilled = 0;
    const itemResults = {};

    for (const sec of mod.sections) {
      let secCorrect = 0;
      let secKeys = 0;
      let secAnswered = 0;

      for (const q of sec.questions) {
        const userAns = userAnswers[q.number] || null;
        const keyAns = answerKeys[q.number] || null;

        if (userAns) {
          totalAnswered += 1;
          secAnswered += 1;
        }
        if (keyAns) {
          totalKeysFilled += 1;
          secKeys += 1;
        }

        let status = "ungraded";
        if (keyAns) {
          if (!userAns) {
            status = "unanswered";
          } else if (userAns === keyAns) {
            status = "correct";
            totalCorrect += 1;
            secCorrect += 1;
          } else {
            status = "wrong";
          }
        }

        itemResults[q.number] = {
          number: q.number,
          userAns,
          keyAns,
          status
        };
      }

      sectionBreakdown.push({
        id: sec.id,
        shortTitle: sec.shortTitle,
        title: sec.title,
        total: sec.questions.length,
        answered: secAnswered,
        keys: secKeys,
        correct: secCorrect
      });
    }

    const grade = getGoetheGrade(totalCorrect);

    return {
      moduleId,
      totalQuestions: mod.totalQuestions,
      totalAnswered,
      totalKeysFilled,
      totalCorrect,
      grade,
      sectionBreakdown,
      itemResults
    };
  }

  const LESEN_SECTION_RANGES = {
    "lesen-t1": { min: 1, max: 6, hasAbcOptions: false, hasAnzeigen: false },
    "lesen-t2-1": { min: 7, max: 9, hasAbcOptions: true, hasAnzeigen: false },
    "lesen-t2-2": { min: 10, max: 12, hasAbcOptions: true, hasAnzeigen: false },
    "lesen-t3": { min: 13, max: 19, hasAbcOptions: false, hasAnzeigen: true },
    "lesen-t4": { min: 20, max: 26, hasAbcOptions: false, hasAnzeigen: false },
    "lesen-t5": { min: 27, max: 30, hasAbcOptions: true, hasAnzeigen: false }
  };

  const NOISE_FOLLOW_WORDS =
    /^(?:Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Uhr|Euro|EUR|CHF|Cent|Prozent|Jahre[ns]?|Jahr|Monate[ns]?|Wochen?|Tage[ns]?|Stunden?|Minuten?|Sekunden?|Kilometer|Meter|Grad|Stock|Etage|Platz|Klasse|Mal|Personen|Leute|Kinder|Schüler|Schueler|Teilnehmer|Zimmer|Bett|Betten|%)\b/i;

  const NOISE_PREV_WORDS =
    /(?:\b(?:am|ab|um|vor|seit|bis|mit|von|vom|zum|zur|für|fuer|nach|ca\.?|etwa|rund|gegen|über|ueber|unter|zwischen|Klasse|Stock|Platz|Nummer|Nr\.?|Tel\.?|Seite|Teil|Kapitel|Absatz)\s*)$/i;

  function cleanOcrBoilerplate(rawText) {
    return String(rawText || "")
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/^[ \t]*Goethe-Zertifikat\s+B1.*$/gim, "")
      .replace(/^[ \t]*VS_\d+.*$/gim, "")
      .replace(/^[ \t]*Seite\s+\d+\s*(?:von\s+\d+)?[ \t]*$/gim, "")
      .replace(/^[ \t]*Modellsatz.*Lesen[ \t]*$/gim, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function stripTrailingExamOptionChrome(text, hasAbcOptions) {
    let cleaned = String(text || "").trim();
    if (!hasAbcOptions) {
      const box = "(?:\\[\\s*\\]|\\(\\s*\\)|[O0□☐○]+)";
      const oneToken = `(?:[\\s\\|]*(?:${box}\\s*)*\\b(?:Richtig|Falsch|Ja|Nein)\\b(?:[\\s\\]\\)\\.\\|]*(?:${box}))*)`;
      cleaned = cleaned
        .replace(new RegExp(`(?:${oneToken}){2}[\\s\\]\\)\\.\\|]*$`, "i"), "")
        .replace(new RegExp(`[\\s\\|]*(?:${box}\\s*)+\\b(?:Richtig|Falsch|Ja|Nein)\\b(?:[\\s\\]\\)\\.\\|]*(?:${box}))*[\\s\\]\\)\\.\\|]*$`, "i"), "")
        .replace(/(?:\s{2,}|\||\n)\s*(?:Richtig|Falsch|Ja|Nein)[\s\]\)\.\|]*$/i, "")
        .replace(/(?:[\s\|]*[\[\(]?(?:[A-J]|0)[\]\)]?){5,}$/i, "");
    }
    return cleaned.replace(/\s{2,}/g, " ").trim();
  }

  function splitAbcOptionsFromBody(bodyText) {
    const raw = String(bodyText || "").trim();
    if (!raw) return { prompt: "", options: null };

    // Cari penanda opsi A, B, C:
    // - Di awal baris boleh berupa [a], (a), a), a., atau kotak centang + a/b/c (format resmi Goethe)
    // - Di tengah baris wajib ada kurung/titik/kotak centang agar kata biasa tidak ikut terpotong
    const markerRegex =
      /(?:(?:^|\n)[ \t]*(?:(?:\[\s*\]|\(\s*\)|[O0□☐○•\-\*\|])\s*)?[\(\[]?([abcABC])[\)\.\:\]]?(?=\s+\S)|(?<=[.!?\s])(?:(?:\[\s*\]|\(\s*\)|[□☐○•\|])\s*|[\(\[])?([abcABC])[\)\.\:\]](?=\s+\S))/g;

    const markers = [];
    let m;
    while ((m = markerRegex.exec(raw)) !== null) {
      const letter = (m[1] || m[2] || "").toUpperCase();
      if (!letter) continue;
      // Untuk awal baris, offset marker dimulai tepat setelah newline agar prompt sebelumnya tidak terpotong
      const startsWithNewline = m[0].startsWith("\n");
      const markerStart = startsWithNewline ? m.index + 1 : m.index;
      markers.push({
        letter,
        index: markerStart,
        endIndex: m.index + m[0].length
      });
    }

    // Cari urutan A -> B -> C terbaik
    for (let i = 0; i < markers.length; i += 1) {
      if (markers[i].letter !== "A") continue;
      const bIdx = markers.findIndex((mk, idx) => idx > i && mk.letter === "B");
      if (bIdx === -1) continue;
      const cIdx = markers.findIndex((mk, idx) => idx > bIdx && mk.letter === "C");
      if (cIdx === -1) continue;

      const mA = markers[i];
      const mB = markers[bIdx];
      const mC = markers[cIdx];

      const prompt = raw.slice(0, mA.index).trim();
      const optA = raw.slice(mA.endIndex, mB.index).trim();
      const optB = raw.slice(mB.endIndex, mC.index).trim();
      const optC = raw.slice(mC.endIndex).trim();

      if (optA && optB && optC) {
        return {
          prompt,
          options: { A: optA, B: optB, C: optC }
        };
      }
    }

    return { prompt: raw, options: null };
  }

  function findCandidateQuestionMarkers(text, minNum, maxNum) {
    const candidates = [];
    // Tangkap nomor di awal baris (termasuk spasi indentasi) atau setelah akhir kalimat (.?!)/kurung pada baris yang sama
    const regex =
      /(?:^([ \t]*)|(\n[ \t]*)|([.?!\)\]][ \t]+))(?:Aufgabe\s*)?[\(\[]?([1-9]|[12]\d|30)[\)\]]?([\.\):]?)(?=\s+\S)/g;

    let match;
    while ((match = regex.exec(text)) !== null) {
      const num = Number(match[4]);
      if (num < minNum || num > maxNum) continue;

      const leadingSep = match[1] || match[2] || match[3] || "";
      const markerStart = match.index + leadingSep.length;
      const punct = match[5] || "";
      const atLineStart = match[1] !== undefined || match[2] !== undefined || /\n/.test(leadingSep);

      // Cari awal teks setelah spasi
      const afterNumIdx = regex.lastIndex;
      const tailSlice = text.slice(afterNumIdx).replace(/^\s+/, "");
      const leadingSpaces = text.slice(afterNumIdx).length - tailSlice.length;
      const contentStart = afterNumIdx + leadingSpaces;

      // Guard tanggal/satuan/preposisi
      const beforeCtx = text.slice(Math.max(0, markerStart - 24), markerStart);
      if (NOISE_PREV_WORDS.test(beforeCtx)) continue;
      if (NOISE_FOLLOW_WORDS.test(tailSlice)) continue;

      // Untuk inline (bukan awal baris), wajib ada tanda titik/kurung atau "Aufgabe" & diawali huruf kapital/kutip
      const rawMatched = text.slice(markerStart, afterNumIdx);
      const hasExplicitLabel = /Aufgabe|\)|\]|\./i.test(rawMatched);
      const startsCapitalOrQuote = /^(?:[A-ZÄÖÜ„«»"'\-…]|\.\.\.)/.test(tailSlice);
      const startsDigitAfterPunct = Boolean(punct) && /^\d/.test(tailSlice);

      if (!atLineStart) {
        if (!punct && !hasExplicitLabel) continue;
        if (!startsCapitalOrQuote && !startsDigitAfterPunct) continue;
      } else if (!punct && !startsCapitalOrQuote) {
        continue;
      }

      // Skor kualitas kandidat untuk Dynamic Programming
      let score = 2;
      if (atLineStart && hasExplicitLabel) score += 4;
      else if (atLineStart) score += 2;
      if (startsCapitalOrQuote) score += 2;
      if (/Aufgabe/i.test(rawMatched)) score += 3;

      candidates.push({
        num,
        markerStart,
        contentStart,
        score
      });
    }

    return candidates;
  }

  function selectBestAscendingChain(candidates, minNum, maxNum) {
    if (!candidates || candidates.length === 0) return [];
    const n = candidates.length;
    const dp = new Array(n);
    const prev = new Array(n).fill(-1);

    for (let i = 0; i < n; i += 1) {
      const c = candidates[i];
      // Bonus kecil jika mulai tepat di minNum
      const startBonus = c.num === minNum ? 6 : 0;
      dp[i] = 10 + c.score + startBonus;

      for (let j = 0; j < i; j += 1) {
        const p = candidates[j];
        if (p.num >= c.num) continue;
        const diff = c.num - p.num;
        // Penalti jarak lompatan nomor & jarak karakter ekstrem yang tidak wajar
        const gapPenalty = diff === 1 ? 0 : (diff - 1) * 2;
        const consecutiveBonus = diff === 1 ? 5 : 0;
        const dist = c.markerStart - p.contentStart;
        const distPenalty = dist > 900 ? Math.min(8, Math.floor((dist - 900) / 300) + 1) : 0;

        const candScore = dp[j] + 10 + c.score + consecutiveBonus - gapPenalty - distPenalty;
        // >= memilih kandidat terdekat jika seri, agar angka nyasar di teks bacaan atas tidak mengalahkan soal asli
        if (candScore >= dp[i]) {
          dp[i] = candScore;
          prev[i] = j;
        }
      }
    }

    let bestIdx = 0;
    for (let i = 1; i < n; i += 1) {
      if (dp[i] >= dp[bestIdx]) bestIdx = i;
    }

    const chain = [];
    let cur = bestIdx;
    while (cur !== -1) {
      chain.unshift(candidates[cur]);
      cur = prev[cur];
    }

    // Jika hanya 1 angka kebetulan muncul di teks panjang (misal tanpa tanda titik/label), pastikan layak
    if (chain.length === 1 && chain[0].score < 6) {
      return [];
    }
    return chain;
  }

  function splitTrailingAnzeigenFromLastQuestion(lastText) {
    const raw = String(lastText || "");
    // Cari judul "Anzeigen" atau pola iklan berturut-turut mulai dari huruf A/a ... B/b ...
    const anzeigenHeading = raw.search(/\n\s*(?:Anzeigen|Anzeige\s+[aA]\b|Hier\s+finden\s+Sie\s+(?:die\s+)?Anzeigen)/i);
    if (anzeigenHeading > 15) {
      return {
        questionBody: raw.slice(0, anzeigenHeading).trim(),
        trailingReading: raw.slice(anzeigenHeading).trim()
      };
    }

    const adMarkerRegex = /\n[ \t]*(?:Anzeige\s+)?[\[\(]?([a-jA-J])[\]\)\.]?\s+[A-ZÄÖÜ]/g;
    const adMarkers = [];
    let m;
    while ((m = adMarkerRegex.exec(raw)) !== null) {
      adMarkers.push({ letter: m[1].toUpperCase(), index: m.index + 1 });
    }
    const idxA = adMarkers.find((x) => x.letter === "A");
    const idxBC = adMarkers.find(
      (x) => idxA && x.index > idxA.index && (x.letter === "B" || x.letter === "C")
    );
    if (idxA && idxBC && idxA.index > 15) {
      return {
        questionBody: raw.slice(0, idxA.index).trim(),
        trailingReading: raw.slice(idxA.index).trim()
      };
    }

    return { questionBody: raw.trim(), trailingReading: "" };
  }

  function extractBeispielAndReading(beforeFirstQuestion) {
    const raw = String(beforeFirstQuestion || "").trim();
    if (!raw) return { readingText: "", exampleText: "", splitIndex: 0 };

    // Prioritaskan kata "Beispiel" diikuti contoh (0/O)
    const explicitRegex = /(?:^|\n)[ \t]*Beispiel\b\s*[:\-]?\s*(?:[0O][\.\):]?\s*)?(?=[A-ZÄÖÜ„«»"'])/gi;
    let lastExplicit = null;
    let em;
    while ((em = explicitRegex.exec(raw)) !== null) {
      lastExplicit = em;
    }
    if (lastExplicit) {
      const idx = lastExplicit.index + (lastExplicit[0].startsWith("\n") ? 1 : 0);
      const before = raw.slice(0, idx).trim();
      const example = raw
        .slice(idx)
        .replace(/^\s*Beispiel\s*[:\-]?\s*(?:[0O][\.\):]?\s*)?/i, "")
        .trim();
      return {
        readingText: before,
        exampleText: stripTrailingExamOptionChrome(example, false),
        splitIndex: idx
      };
    }

    // Jika tidak ada kata "Beispiel", cek nomor "0." / "0)" / "0 " hanya di 360 karakter terakhir sebelum soal pertama
    const tailOffset = Math.max(0, raw.length - 360);
    const tailSlice = raw.slice(tailOffset);
    const zeroMatch = tailSlice.match(/(?:^|\n)[ \t]*0[\.\):]?\s+(?=[A-ZÄÖÜ„«»"'])/m);
    if (zeroMatch && typeof zeroMatch.index === "number") {
      const idx = tailOffset + zeroMatch.index + (zeroMatch[0].startsWith("\n") ? 1 : 0);
      const before = raw.slice(0, idx).trim();
      const example = raw
        .slice(idx)
        .replace(/^\s*0[\.\):]?\s*/, "")
        .trim();
      return {
        readingText: before,
        exampleText: stripTrailingExamOptionChrome(example, false),
        splitIndex: idx
      };
    }

    return { readingText: raw, exampleText: "", splitIndex: raw.length };
  }

  function parseLesenSectionContent(rawText, sectionId) {
    const spec = LESEN_SECTION_RANGES[sectionId];
    const cleaned = cleanOcrBoilerplate(rawText);

    if (!spec) {
      return {
        ok: false,
        sectionId,
        readingText: cleaned,
        exampleText: "",
        questions: {},
        matchedCount: 0,
        readingInsertIndex: cleaned.length
      };
    }

    if (!cleaned) {
      return {
        ok: false,
        sectionId,
        readingText: "",
        exampleText: "",
        questions: {},
        matchedCount: 0,
        readingInsertIndex: 0
      };
    }

    const candidates = findCandidateQuestionMarkers(cleaned, spec.min, spec.max);
    const chain = selectBestAscendingChain(candidates, spec.min, spec.max);

    if (chain.length === 0) {
      return {
        ok: true,
        sectionId,
        readingText: cleaned,
        exampleText: "",
        questions: {},
        matchedCount: 0,
        readingInsertIndex: cleaned.length
      };
    }

    const firstStart = chain[0].markerStart;
    const beforeFirstRaw = cleaned.slice(0, firstStart);
    const beforeFirst = beforeFirstRaw.trim();
    const { readingText: baseReading, exampleText, splitIndex } = extractBeispielAndReading(beforeFirst);
    let readingText = baseReading;
    const leadingTrimOffset = beforeFirstRaw.length - beforeFirstRaw.trimStart().length;
    const readingInsertIndex = Math.min(firstStart, leadingTrimOffset + splitIndex);

    const questions = {};
    for (let i = 0; i < chain.length; i += 1) {
      const cur = chain[i];
      const next = chain[i + 1];
      let body = cleaned.slice(cur.contentStart, next ? next.markerStart : cleaned.length).trim();

      // Pada bagian terakhir Teil 3, pisahkan daftar Anzeigen A-J jika muncul setelah soal 19
      if (!next && spec.hasAnzeigen) {
        const splitRes = splitTrailingAnzeigenFromLastQuestion(body);
        body = splitRes.questionBody;
        if (splitRes.trailingReading) {
          readingText = readingText
            ? `${readingText}\n\n${splitRes.trailingReading}`
            : splitRes.trailingReading;
        }
      }

      // Jika pada foto 1 halaman penuh teks bacaan justru berada di bawah soal terakhir (mis. kolom kanan/bawah Teil 1/2/5)
      if (!next && !spec.hasAnzeigen && sectionId !== "lesen-t4" && readingText.length < 140) {
        const paraSplit = body.match(/\n{2,}([\s\S]{180,})$/);
        if (paraSplit) {
          const cutIdx = body.lastIndexOf(paraSplit[0]);
          const qOnly = body.slice(0, cutIdx).trim();
          const trailingProse = paraSplit[1].trim();
          if (qOnly.length >= 15) {
            body = qOnly;
            readingText = readingText ? `${readingText}\n\n${trailingProse}` : trailingProse;
          }
        }
      }

      if (spec.hasAbcOptions) {
        const splitAbc = splitAbcOptionsFromBody(body);
        questions[cur.num] = {
          prompt: stripTrailingExamOptionChrome(splitAbc.prompt, true),
          options: splitAbc.options
        };
      } else {
        questions[cur.num] = {
          prompt: stripTrailingExamOptionChrome(body, false),
          options: null
        };
      }
    }

    return {
      ok: true,
      sectionId,
      readingText: readingText.trim(),
      exampleText: exampleText.trim(),
      questions,
      matchedCount: Object.keys(questions).length,
      readingInsertIndex,
      cleanedText: cleaned
    };
  }

  const exported = {
    EXAM_MODULES,
    GOETHE_SCORE_TABLE,
    LESEN_SECTION_RANGES,
    getGoetheGrade,
    getModuleQuestions,
    normalizeTokenForQuestion,
    parseAnswerKeyText,
    parseAnswerKeyFromOCR,
    parseLesenSectionContent,
    parseYouTubeUrl,
    gradeModule
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    global.GoetheB1Data = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
