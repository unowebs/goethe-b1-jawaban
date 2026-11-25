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

  const exported = {
    EXAM_MODULES,
    GOETHE_SCORE_TABLE,
    getGoetheGrade,
    getModuleQuestions,
    normalizeTokenForQuestion,
    parseAnswerKeyText,
    parseAnswerKeyFromOCR,
    parseYouTubeUrl,
    gradeModule
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    global.GoetheB1Data = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
