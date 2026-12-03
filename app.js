(() => {
  "use strict";

  const STOPWORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
    "can", "could", "did", "do", "does", "doing", "done", "for", "from", "had",
    "has", "have", "having", "he", "her", "here", "hers", "herself", "him",
    "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its",
    "itself", "just", "may", "me", "might", "more", "most", "must", "my",
    "myself", "no", "nor", "not", "of", "on", "only", "or", "other", "our",
    "ours", "ourselves", "out", "over", "own", "same", "she", "should", "so",
    "some", "such", "than", "that", "the", "their", "theirs", "them",
    "themselves", "then", "there", "these", "they", "this", "those", "through",
    "to", "too", "under", "until", "up", "very", "was", "we", "were", "what",
    "when", "where", "which", "while", "who", "whom", "why", "will", "with",
    "would", "you", "your", "yours", "yourself", "yourselves"
  ]);

  const PRESETS = {
    rag: {
      nameA: "Model A (Grounded)",
      nameB: "Model B (Verbose + Hallucinated)",
      context:
        "Aurora Cloud Storage v3.2 was released on March 14, 2025. It introduces client-side AES-256-GCM encryption, reduces cold-tier retrieval latency to 180 milliseconds, and supports up to 500 TB per bucket. Enterprise plans include 99.99% availability SLA and cross-region replication across US-East and EU-Central.",
      truth:
        "Released on March 14, 2025, Aurora Cloud Storage v3.2 adds client-side AES-256-GCM encryption, lowers cold-tier retrieval latency to 180 milliseconds, and supports 500 TB per bucket with a 99.99% SLA and US-East / EU-Central replication.",
      modelA:
        "Aurora Cloud Storage v3.2, released on March 14, 2025, introduces client-side AES-256-GCM encryption, reduces cold-tier retrieval latency to 180 milliseconds, and supports up to 500 TB per bucket. Enterprise plans offer a 99.99% availability SLA and replication between US-East and EU-Central.",
      modelB:
        "Aurora Cloud Storage v3.2 launched on April 2, 2025 with ChaCha20 encryption, cutting cold-tier retrieval latency to 90 milliseconds and supporting 2 PB per bucket. It guarantees a 99.999% SLA with automatic replication to Tokyo and Sydney."
    },
    summary: {
      nameA: "Model A (Extractive)",
      nameB: "Model B (Balanced)",
      context:
        "In a 12-week randomized trial of 240 adults with mild hypertension, daily brisk walking for 30 minutes lowered average systolic blood pressure by 6.4 mmHg compared with 1.8 mmHg in the control group. No serious adverse events were reported, and adherence was 88%.",
      truth:
        "A 12-week trial of 240 adults with mild hypertension found that 30 minutes of daily brisk walking reduced systolic blood pressure by 6.4 mmHg versus 1.8 mmHg for controls, with 88% adherence and no serious adverse events.",
      modelA:
        "A 12-week randomized trial of 240 adults showed daily 30-minute brisk walking reduced systolic blood pressure by 6.4 mmHg versus 1.8 mmHg in controls, with 88% adherence and zero serious adverse events.",
      modelB:
        "In a 12-week study of 240 adults with mild hypertension, 30 minutes of daily brisk walking lowered systolic blood pressure by 6.4 mmHg compared to 1.8 mmHg in the control group. Adherence reached 88% and no serious adverse events occurred."
    },
    policy: {
      nameA: "Model A (Fabricated Exception)",
      nameB: "Model B (Faithful)",
      context:
        "Employees may expense up to $75 per day for meals during approved business travel. Alcohol and entertainment expenses are non-reimbursable. Receipts are required for any single expense exceeding $25 and must be submitted within 14 calendar days of trip completion.",
      truth:
        "Travel meals are reimbursable up to $75 per day, excluding alcohol and entertainment. Itemized receipts are required for single expenses over $25 and must be filed within 14 calendar days after the trip ends.",
      modelA:
        "Employees can expense up to $75 per day for travel meals, or $100 in major metropolitan cities. Alcohol is allowed with client dinners. Receipts are needed for purchases over $25 and must be submitted within 30 days.",
      modelB:
        "During approved business travel, employees may expense up to $75 daily for meals, while alcohol and entertainment cannot be reimbursed. Any single expense above $25 requires a receipt submitted within 14 calendar days after the trip."
    }
  };

  // DOM references
  const els = {
    presetSelect: document.getElementById("presetSelect"),
    swapBtn: document.getElementById("swapBtn"),
    clearBtn: document.getElementById("clearBtn"),
    evaluateBtn: document.getElementById("evaluateBtn"),
    referenceContext: document.getElementById("referenceContext"),
    groundTruth: document.getElementById("groundTruth"),
    modelAInput: document.getElementById("modelAInput"),
    modelBInput: document.getElementById("modelBInput"),
    modelAName: document.getElementById("modelAName"),
    modelBName: document.getElementById("modelBName"),
    contextCount: document.getElementById("contextCount"),
    truthCount: document.getElementById("truthCount"),
    modelACount: document.getElementById("modelACount"),
    modelBCount: document.getElementById("modelBCount"),
    liveEvalToggle: document.getElementById("liveEvalToggle"),
    caseSensitiveToggle: document.getElementById("caseSensitiveToggle"),
    stemmingToggle: document.getElementById("stemmingToggle"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    copyMarkdownBtn: document.getElementById("copyMarkdownBtn"),
    copyStatus: document.getElementById("copyStatus"),
    verdictTitle: document.getElementById("verdictTitle"),
    verdictSummary: document.getElementById("verdictSummary"),
    verdictKpis: document.getElementById("verdictKpis"),
    legendA: document.getElementById("legendA"),
    legendB: document.getElementById("legendB"),
    thModelA: document.getElementById("thModelA"),
    thModelB: document.getElementById("thModelB"),
    barChartContainer: document.getElementById("barChartContainer"),
    metricsTableBody: document.getElementById("metricsTableBody"),
    inspectorTitleA: document.getElementById("inspectorTitleA"),
    inspectorTitleB: document.getElementById("inspectorTitleB"),
    hallucinationBadgeA: document.getElementById("hallucinationBadgeA"),
    hallucinationBadgeB: document.getElementById("hallucinationBadgeB"),
    inspectorBodyA: document.getElementById("inspectorBodyA"),
    inspectorBodyB: document.getElementById("inspectorBodyB"),
    ungroundedListA: document.getElementById("ungroundedListA"),
    ungroundedListB: document.getElementById("ungroundedListB")
  };

  let lastReport = null;

  // --- Text Normalization & Tokenization ---

  function normalizeWord(word, options) {
    let w = options.caseSensitive ? word : word.toLowerCase();
    if (options.lightStem) {
      // Strip trailing possessive or simple plural/tense suffixes conservatively
      w = w.replace(/['’]s$/i, "");
      if (w.length > 4 && !/^\d/.test(w)) {
        if (w.endsWith("ies") && w.length > 5) {
          w = w.slice(0, -3) + "y";
        } else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is")) {
          w = w.slice(0, -1);
        }
      }
    }
    return w;
  }

  function tokenize(text, options) {
    if (!text || !text.trim()) return [];
    // Matches alphanumeric sequences including decimal/hyphenated numbers or words like AES-256-GCM / 99.99
    const matches = text.match(/[A-Za-z0-9]+(?:[.\-'’][A-Za-z0-9]+)*/g);
    if (!matches) return [];
    return matches.map((m) => normalizeWord(m, options)).filter(Boolean);
  }

  function tokenizeSegments(text, options) {
    if (!text) return [];
    const regex = /([A-Za-z0-9]+(?:[.\-'’][A-Za-z0-9]+)*)|([^A-Za-z0-9]+)/g;
    const segments = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match[1]) {
        const raw = match[1];
        const norm = normalizeWord(raw, options);
        const lower = raw.toLowerCase();
        const isNumeric = /\d/.test(raw);
        const isStopword = !isNumeric && (STOPWORDS.has(lower) || norm.length < 2);
        segments.push({
          raw,
          norm,
          isWord: true,
          isStopword
        });
      } else if (match[2]) {
        segments.push({
          raw: match[2],
          norm: "",
          isWord: false,
          isStopword: false
        });
      }
    }
    return segments;
  }

  function getNgrams(tokens, n) {
    if (tokens.length < n || n <= 0) return [];
    const grams = [];
    for (let i = 0; i <= tokens.length - n; i++) {
      grams.push(tokens.slice(i, i + n).join("\u0001"));
    }
    return grams;
  }

  function countMap(items) {
    const map = new Map();
    for (const item of items) {
      map.set(item, (map.get(item) || 0) + 1);
    }
    return map;
  }

  // --- Core Evaluation Metrics ---

  function computeRougeL(candTokens, refTokens) {
    const m = candTokens.length;
    const n = refTokens.length;
    if (m === 0 || n === 0) {
      return { precision: 0, recall: 0, f1: 0, lcs: 0 };
    }

    // Space-optimized DP for LCS
    let prev = new Uint32Array(n + 1);
    let curr = new Uint32Array(n + 1);

    for (let i = 1; i <= m; i++) {
      const cTok = candTokens[i - 1];
      for (let j = 1; j <= n; j++) {
        if (cTok === refTokens[j - 1]) {
          curr[j] = prev[j - 1] + 1;
        } else {
          curr[j] = prev[j] >= curr[j - 1] ? prev[j] : curr[j - 1];
        }
      }
      const tmp = prev;
      prev = curr;
      curr = tmp;
      curr.fill(0);
    }

    const lcs = prev[n];
    const precision = lcs / m;
    const recall = lcs / n;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return { precision, recall, f1, lcs };
  }

  function clippedPrecision(candTokens, refTokens, n) {
    const candGrams = getNgrams(candTokens, n);
    const refGrams = getNgrams(refTokens, n);
    if (candGrams.length === 0 || refGrams.length === 0) return 0;

    const candCounts = countMap(candGrams);
    const refCounts = countMap(refGrams);
    let clipped = 0;
    for (const [gram, count] of candCounts.entries()) {
      const refCount = refCounts.get(gram) || 0;
      clipped += Math.min(count, refCount);
    }
    return clipped / candGrams.length;
  }

  function computeBleu(candTokens, refTokens) {
    const c = candTokens.length;
    const r = refTokens.length;
    if (c === 0 || r === 0) {
      return { bleu1: 0, bleu2: 0, p1: 0, p2: 0, brevityPenalty: 0 };
    }

    const bp = c > r ? 1 : Math.exp(1 - r / c);
    const p1 = clippedPrecision(candTokens, refTokens, 1);
    const p2 = clippedPrecision(candTokens, refTokens, 2);

    const bleu1 = bp * p1;
    const bleu2 = p1 > 0 && p2 > 0 ? bp * Math.sqrt(p1 * p2) : 0;

    return { bleu1, bleu2, p1, p2, brevityPenalty: bp };
  }

  function computeMultisetOverlapF1(candTokens, refTokens, n) {
    const candGrams = getNgrams(candTokens, n);
    const refGrams = getNgrams(refTokens, n);
    if (candGrams.length === 0 || refGrams.length === 0) return 0;

    const candCounts = countMap(candGrams);
    const refCounts = countMap(refGrams);
    let overlap = 0;
    for (const [gram, count] of candCounts.entries()) {
      overlap += Math.min(count, refCounts.get(gram) || 0);
    }
    return (2 * overlap) / (candGrams.length + refGrams.length);
  }

  function computeNgramOverlap(candTokens, refTokens) {
    if (candTokens.length === 0 || refTokens.length === 0) {
      return { uni: 0, bi: 0, tri: 0, composite: 0 };
    }
    const uni = computeMultisetOverlapF1(candTokens, refTokens, 1);
    const bi = computeMultisetOverlapF1(candTokens, refTokens, 2);
    const tri = computeMultisetOverlapF1(candTokens, refTokens, 3);

    // Average over applicable n-gram orders (up to min(3, refTokens.length))
    const maxOrder = Math.min(3, refTokens.length);
    const values = [uni];
    if (maxOrder >= 2) values.push(bi);
    if (maxOrder >= 3) values.push(tri);
    const composite = values.reduce((acc, v) => acc + v, 0) / values.length;

    return { uni, bi, tri, composite };
  }

  function computeContextGroundedness(candRaw, contextRaw, options) {
    const contextSegments = tokenizeSegments(contextRaw, options);
    const candSegments = tokenizeSegments(candRaw, options);

    const contextContentTokens = contextSegments
      .filter((s) => s.isWord && !s.isStopword)
      .map((s) => s.norm);

    const contextWordSet = new Set(contextContentTokens);
    const contextBigramSet = new Set(getNgrams(contextContentTokens, 2));

    // Also build a set of all normalized context words (including short words) for sub-parts of hyphenated tokens
    const contextAllWordSet = new Set(
      contextSegments.filter((s) => s.isWord).map((s) => s.norm)
    );

    const candContentTokens = [];
    const ungroundedUnique = [];
    const seenUngrounded = new Set();

    let groundedCount = 0;
    const annotatedSegments = candSegments.map((seg) => {
      if (!seg.isWord) {
        return { ...seg, status: "punct" };
      }
      if (seg.isStopword) {
        return { ...seg, status: "stopword" };
      }

      candContentTokens.push(seg.norm);
      const isDirectMatch = contextWordSet.has(seg.norm) || contextAllWordSet.has(seg.norm);

      // If hyphenated (e.g. "30-minute"), check if all non-stopword parts exist in context
      let isCompositeMatch = false;
      if (!isDirectMatch && seg.raw.includes("-")) {
        const parts = seg.raw
          .split("-")
          .map((p) => normalizeWord(p, options))
          .filter((p) => p.length > 0 && !STOPWORDS.has(p.toLowerCase()));
        if (parts.length > 0 && parts.every((p) => contextAllWordSet.has(p))) {
          isCompositeMatch = true;
        }
      }

      const grounded = contextContentTokens.length > 0 && (isDirectMatch || isCompositeMatch);
      if (grounded) {
        groundedCount += 1;
        return { ...seg, status: "grounded" };
      }

      if (!seenUngrounded.has(seg.norm)) {
        seenUngrounded.add(seg.norm);
        ungroundedUnique.push(seg.raw);
      }
      return { ...seg, status: "ungrounded" };
    });

    if (candContentTokens.length === 0 || contextContentTokens.length === 0) {
      return {
        score: 0,
        unigramGrounded: 0,
        bigramGrounded: 0,
        hallucinationRisk: candContentTokens.length > 0 && contextContentTokens.length === 0 ? 1 : 0,
        totalContentTokens: candContentTokens.length,
        groundedContentTokens: 0,
        ungroundedTerms: ungroundedUnique,
        annotatedSegments
      };
    }

    const unigramGrounded = groundedCount / candContentTokens.length;
    const candContentBigrams = getNgrams(candContentTokens, 2);
    let bigramGrounded = unigramGrounded;
    if (candContentBigrams.length > 0 && contextBigramSet.size > 0) {
      let matchedBigrams = 0;
      for (const bg of candContentBigrams) {
        if (contextBigramSet.has(bg)) matchedBigrams += 1;
      }
      bigramGrounded = matchedBigrams / candContentBigrams.length;
    }

    const score =
      candContentBigrams.length > 0
        ? 0.7 * unigramGrounded + 0.3 * bigramGrounded
        : unigramGrounded;

    return {
      score,
      unigramGrounded,
      bigramGrounded,
      hallucinationRisk: Math.max(0, 1 - unigramGrounded),
      totalContentTokens: candContentTokens.length,
      groundedContentTokens: groundedCount,
      ungroundedTerms: ungroundedUnique,
      annotatedSegments
    };
  }

  function evaluateModel(modelRaw, truthRaw, contextRaw, options) {
    const candTokens = tokenize(modelRaw, options);
    const truthTokens = tokenize(truthRaw, options);

    const rougeL = computeRougeL(candTokens, truthTokens);
    const bleu = computeBleu(candTokens, truthTokens);
    const ngram = computeNgramOverlap(candTokens, truthTokens);
    const groundedness = computeContextGroundedness(modelRaw, contextRaw, options);

    const composite =
      (rougeL.f1 + bleu.bleu1 + bleu.bleu2 + ngram.composite + groundedness.score) / 5;

    return {
      tokenCount: candTokens.length,
      rougeL,
      bleu,
      ngram,
      groundedness,
      composite
    };
  }

  // --- Formatting Helpers ---

  function pct(val) {
    return `${(val * 100).toFixed(1)}%`;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function countWords(text) {
    const m = text.trim().match(/\S+/g);
    return m ? m.length : 0;
  }

  // --- SVG Bar Chart Renderer ---

  function renderBarChart(metricsA, metricsB, nameA, nameB) {
    const container = els.barChartContainer;
    const hasData = metricsA.tokenCount > 0 || metricsB.tokenCount > 0;
    if (!hasData) {
      container.innerHTML =
        '<div class="empty-state">Enter Model A and Model B outputs to render the side-by-side comparison chart.</div>';
      return;
    }

    const groups = [
      { label: "ROUGE-L", a: metricsA.rougeL.f1, b: metricsB.rougeL.f1 },
      { label: "BLEU-1", a: metricsA.bleu.bleu1, b: metricsB.bleu.bleu1 },
      { label: "BLEU-2", a: metricsA.bleu.bleu2, b: metricsB.bleu.bleu2 },
      { label: "N-gram", a: metricsA.ngram.composite, b: metricsB.ngram.composite },
      { label: "Grounded", a: metricsA.groundedness.score, b: metricsB.groundedness.score }
    ];

    const width = 700;
    const height = 310;
    const pad = { top: 28, right: 20, bottom: 44, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const groupWidth = plotW / groups.length;
    const barWidth = Math.min(36, groupWidth * 0.28);
    const barGap = 8;

    const gridTicks = [0, 0.25, 0.5, 0.75, 1];
    const gridLinesSvg = gridTicks
      .map((t) => {
        const y = pad.top + plotH * (1 - t);
        const label = `${Math.round(t * 100)}%`;
        return `
          <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}"
                stroke="${t === 0 ? "#cbd5e1" : "#e2e8f0"}" stroke-width="${t === 0 ? 1.5 : 1}"
                ${t > 0 ? 'stroke-dasharray="4 4"' : ""} />
          <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b" font-family="ui-monospace, monospace">${label}</text>
        `;
      })
      .join("");

    const barsSvg = groups
      .map((g, idx) => {
        const cx = pad.left + groupWidth * (idx + 0.5);
        const xA = cx - barGap / 2 - barWidth;
        const xB = cx + barGap / 2;

        const hA = Math.max(0, g.a * plotH);
        const hB = Math.max(0, g.b * plotH);
        const yA = pad.top + plotH - hA;
        const yB = pad.top + plotH - hB;

        const labelYA = Math.max(pad.top - 6, yA - 6);
        const labelYB = Math.max(pad.top - 6, yB - 6);

        return `
          <g>
            <rect x="${xA}" y="${yA}" width="${barWidth}" height="${hA}" rx="5" fill="#2563eb">
              <title>${escapeHtml(nameA)} ${g.label}: ${pct(g.a)}</title>
            </rect>
            <text x="${xA + barWidth / 2}" y="${labelYA}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1d4ed8" font-family="ui-monospace, monospace">
              ${(g.a * 100).toFixed(0)}%
            </text>

            <rect x="${xB}" y="${yB}" width="${barWidth}" height="${hB}" rx="5" fill="#10b981">
              <title>${escapeHtml(nameB)} ${g.label}: ${pct(g.b)}</title>
            </rect>
            <text x="${xB + barWidth / 2}" y="${labelYB}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#047857" font-family="ui-monospace, monospace">
              ${(g.b * 100).toFixed(0)}%
            </text>

            <text x="${cx}" y="${height - 14}" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">
              ${g.label}
            </text>
          </g>
        `;
      })
      .join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bar chart comparing ${escapeHtml(nameA)} and ${escapeHtml(nameB)}">
        ${gridLinesSvg}
        ${barsSvg}
      </svg>
    `;
  }

  // --- Breakdown Table Renderer ---

  function renderMetricsTable(mA, mB) {
    const rows = [
      {
        name: "ROUGE-L (F1)",
        desc: "LCS precision/recall harmonic mean vs Ground Truth",
        a: mA.rougeL.f1,
        b: mB.rougeL.f1
      },
      {
        name: "ROUGE-L Precision / Recall",
        desc: `A: ${pct(mA.rougeL.precision)} P / ${pct(mA.rougeL.recall)} R • B: ${pct(mB.rougeL.precision)} P / ${pct(mB.rougeL.recall)} R`,
        a: mA.rougeL.precision,
        b: mB.rougeL.precision,
        isSubtle: true
      },
      {
        name: "BLEU-1",
        desc: `Unigram clipped precision × brevity penalty (BP A: ${mA.bleu.brevityPenalty.toFixed(2)}, B: ${mB.bleu.brevityPenalty.toFixed(2)})`,
        a: mA.bleu.bleu1,
        b: mB.bleu.bleu1
      },
      {
        name: "BLEU-2",
        desc: "Geometric mean of 1-gram & 2-gram clipped precision × BP",
        a: mA.bleu.bleu2,
        b: mB.bleu.bleu2
      },
      {
        name: "N-gram Overlap (Composite)",
        desc: `Avg 1/2/3-gram F1 (A: ${pct(mA.ngram.uni)}/${pct(mA.ngram.bi)}/${pct(mA.ngram.tri)})`,
        a: mA.ngram.composite,
        b: mB.ngram.composite
      },
      {
        name: "Context Groundedness",
        desc: "Weighted content unigram (70%) & bigram (30%) support in Context",
        a: mA.groundedness.score,
        b: mB.groundedness.score
      },
      {
        name: "Overall Arena Score",
        desc: "Equal-weighted mean across all 5 primary metrics",
        a: mA.composite,
        b: mB.composite,
        isTotal: true
      }
    ];

    els.metricsTableBody.innerHTML = rows
      .map((row) => {
        const diff = row.a - row.b;
        const eps = 0.0005;
        const winA = diff > eps ? "score-win-a" : "";
        const winB = diff < -eps ? "score-win-b" : "";
        const deltaClass = diff > eps ? "delta-pos" : diff < -eps ? "delta-neg" : "delta-tie";
        const sign = diff > eps ? "+" : "";
        const deltaText = Math.abs(diff) <= eps ? "0.0%" : `${sign}${(diff * 100).toFixed(1)}%`;

        return `
          <tr style="${row.isTotal ? "background:#f8fafc;" : ""}">
            <td>
              <span class="metric-name">${row.name}</span>
              <span class="metric-desc">${row.desc}</span>
            </td>
            <td class="num ${winA}">${pct(row.a)}</td>
            <td class="num ${winB}">${pct(row.b)}</td>
            <td class="num ${deltaClass}">${deltaText}</td>
          </tr>
        `;
      })
      .join("");
  }

  // --- Inspector Renderer ---

  function renderInspectorPane(groundedData, bodyEl, badgeEl, listEl, hasContext, hasCandidate) {
    if (!hasCandidate) {
      badgeEl.className = "hallucination-badge risk-low";
      badgeEl.textContent = "Awaiting output";
      bodyEl.innerHTML = '<div class="empty-state">No model output provided yet.</div>';
      listEl.innerHTML = "";
      return;
    }

    if (!hasContext) {
      badgeEl.className = "hallucination-badge risk-med";
      badgeEl.textContent = "No context provided";
      bodyEl.innerHTML = groundedData.annotatedSegments
        .map((seg) =>
          seg.isWord
            ? `<span class="tok token-stopword">${escapeHtml(seg.raw)}</span>`
            : escapeHtml(seg.raw).replace(/\n/g, "<br/>")
        )
        .join("");
      listEl.innerHTML = "Add Reference Context above to run hallucination detection.";
      return;
    }

    const risk = groundedData.hallucinationRisk;
    badgeEl.className = `hallucination-badge ${
      risk <= 0.15 ? "risk-low" : risk <= 0.35 ? "risk-med" : "risk-high"
    }`;
    badgeEl.textContent = `${pct(risk)} ungrounded (${groundedData.groundedContentTokens}/${groundedData.totalContentTokens} content terms)`;

    bodyEl.innerHTML = groundedData.annotatedSegments
      .map((seg) => {
        if (!seg.isWord) {
          return escapeHtml(seg.raw).replace(/\n/g, "<br/>");
        }
        const cls =
          seg.status === "grounded"
            ? "token-grounded"
            : seg.status === "ungrounded"
              ? "token-ungrounded"
              : "token-stopword";
        const title =
          seg.status === "grounded"
            ? "Supported by Reference Context"
            : seg.status === "ungrounded"
              ? "Not found in Reference Context (potential hallucination)"
              : "Function / stopword";
        return `<span class="tok ${cls}" title="${title}">${escapeHtml(seg.raw)}</span>`;
      })
      .join("");

    if (groundedData.ungroundedTerms.length === 0) {
      listEl.innerHTML = "<strong>All content terms are grounded</strong> in the Reference Context.";
    } else {
      const pills = groundedData.ungroundedTerms
        .slice(0, 24)
        .map((t) => `<span class="ungrounded-pill">${escapeHtml(t)}</span>`)
        .join("");
      const extra =
        groundedData.ungroundedTerms.length > 24
          ? ` <span>+${groundedData.ungroundedTerms.length - 24} more</span>`
          : "";
      listEl.innerHTML = `<strong>Ungrounded terms (${groundedData.ungroundedTerms.length}):</strong><div>${pills}${extra}</div>`;
    }
  }

  // --- Verdict Banner ---

  function renderVerdict(mA, mB, nameA, nameB, hasTruth, hasContext) {
    if (mA.tokenCount === 0 && mB.tokenCount === 0) {
      els.verdictTitle.textContent = "Ready to evaluate";
      els.verdictSummary.textContent =
        "Provide Reference Context, Ground Truth, and both model outputs to view side-by-side scores.";
      els.verdictKpis.innerHTML = "";
      return;
    }

    const diff = mA.composite - mB.composite;
    const margin = Math.abs(diff * 100).toFixed(1);

    if (Math.abs(diff) < 0.005) {
      els.verdictTitle.textContent = `Tie between ${nameA} and ${nameB}`;
      els.verdictSummary.textContent = `Both models achieved nearly identical overall scores (${pct(mA.composite)} vs ${pct(mB.composite)}).`;
    } else if (diff > 0) {
      els.verdictTitle.textContent = `${nameA} leads by +${margin} pts`;
      els.verdictSummary.textContent = `${nameA} scored ${pct(mA.composite)} overall vs ${pct(mB.composite)} for ${nameB}${
        hasContext
          ? `, with ${pct(mA.groundedness.score)} context groundedness vs ${pct(mB.groundedness.score)}.`
          : "."
      }`;
    } else {
      els.verdictTitle.textContent = `${nameB} leads by +${margin} pts`;
      els.verdictSummary.textContent = `${nameB} scored ${pct(mB.composite)} overall vs ${pct(mA.composite)} for ${nameA}${
        hasContext
          ? `, with ${pct(mB.groundedness.score)} context groundedness vs ${pct(mA.groundedness.score)}.`
          : "."
      }`;
    }

    const bestGround = mA.groundedness.score >= mB.groundedness.score ? nameA : nameB;
    const bestRouge = mA.rougeL.f1 >= mB.rougeL.f1 ? nameA : nameB;

    els.verdictKpis.innerHTML = `
      <div class="kpi-chip">
        <span class="kpi-chip-label">${escapeHtml(nameA)}</span>
        <span class="kpi-chip-value" style="color:var(--model-a-dark);">${pct(mA.composite)}</span>
      </div>
      <div class="kpi-chip">
        <span class="kpi-chip-label">${escapeHtml(nameB)}</span>
        <span class="kpi-chip-value" style="color:var(--model-b-dark);">${pct(mB.composite)}</span>
      </div>
      <div class="kpi-chip">
        <span class="kpi-chip-label">Most Grounded</span>
        <span class="kpi-chip-value">${hasContext ? escapeHtml(bestGround) : "N/A"}</span>
      </div>
      <div class="kpi-chip">
        <span class="kpi-chip-label">Top ROUGE-L</span>
        <span class="kpi-chip-value">${hasTruth ? escapeHtml(bestRouge) : "N/A"}</span>
      </div>
    `;
  }

  // --- Main Evaluation Loop ---

  function updateWordCounts() {
    els.contextCount.textContent = `${countWords(els.referenceContext.value)} words`;
    els.truthCount.textContent = `${countWords(els.groundTruth.value)} words`;
    els.modelACount.textContent = `${countWords(els.modelAInput.value)} words`;
    els.modelBCount.textContent = `${countWords(els.modelBInput.value)} words`;
  }

  function syncModelLabels() {
    const nameA = els.modelAName.value.trim() || "Model A";
    const nameB = els.modelBName.value.trim() || "Model B";
    els.legendA.textContent = nameA;
    els.legendB.textContent = nameB;
    els.thModelA.textContent = nameA;
    els.thModelB.textContent = nameB;
    els.inspectorTitleA.textContent = nameA;
    els.inspectorTitleB.textContent = nameB;
    return { nameA, nameB };
  }

  function runEvaluation() {
    updateWordCounts();
    const { nameA, nameB } = syncModelLabels();

    const contextRaw = els.referenceContext.value;
    const truthRaw = els.groundTruth.value;
    const modelARaw = els.modelAInput.value;
    const modelBRaw = els.modelBInput.value;

    const options = {
      caseSensitive: els.caseSensitiveToggle.checked,
      lightStem: els.stemmingToggle.checked
    };

    const mA = evaluateModel(modelARaw, truthRaw, contextRaw, options);
    const mB = evaluateModel(modelBRaw, truthRaw, contextRaw, options);

    const hasContext = contextRaw.trim().length > 0;
    const hasTruth = truthRaw.trim().length > 0;

    renderVerdict(mA, mB, nameA, nameB, hasTruth, hasContext);
    renderBarChart(mA, mB, nameA, nameB);
    renderMetricsTable(mA, mB);
    renderInspectorPane(
      mA.groundedness,
      els.inspectorBodyA,
      els.hallucinationBadgeA,
      els.ungroundedListA,
      hasContext,
      modelARaw.trim().length > 0
    );
    renderInspectorPane(
      mB.groundedness,
      els.inspectorBodyB,
      els.hallucinationBadgeB,
      els.ungroundedListB,
      hasContext,
      modelBRaw.trim().length > 0
    );

    lastReport = {
      evaluatedAt: new Date().toISOString(),
      options,
      modelA: {
        name: nameA,
        wordCount: countWords(modelARaw),
        rougeL: mA.rougeL,
        bleu: mA.bleu,
        ngramOverlap: mA.ngram,
        contextGroundedness: {
          score: mA.groundedness.score,
          unigramGrounded: mA.groundedness.unigramGrounded,
          bigramGrounded: mA.groundedness.bigramGrounded,
          hallucinationRisk: mA.groundedness.hallucinationRisk,
          ungroundedTerms: mA.groundedness.ungroundedTerms
        },
        overallScore: mA.composite
      },
      modelB: {
        name: nameB,
        wordCount: countWords(modelBRaw),
        rougeL: mB.rougeL,
        bleu: mB.bleu,
        ngramOverlap: mB.ngram,
        contextGroundedness: {
          score: mB.groundedness.score,
          unigramGrounded: mB.groundedness.unigramGrounded,
          bigramGrounded: mB.groundedness.bigramGrounded,
          hallucinationRisk: mB.groundedness.hallucinationRisk,
          ungroundedTerms: mB.groundedness.ungroundedTerms
        },
        overallScore: mB.composite
      }
    };
  }

  function loadPreset(key) {
    const preset = PRESETS[key];
    if (!preset) return;
    els.modelAName.value = preset.nameA;
    els.modelBName.value = preset.nameB;
    els.referenceContext.value = preset.context;
    els.groundTruth.value = preset.truth;
    els.modelAInput.value = preset.modelA;
    els.modelBInput.value = preset.modelB;
    runEvaluation();
  }

  function showStatus(msg) {
    els.copyStatus.textContent = msg;
    setTimeout(() => {
      if (els.copyStatus.textContent === msg) {
        els.copyStatus.textContent = "";
      }
    }, 2400);
  }

  function buildMarkdownReport() {
    if (!lastReport) return "";
    const a = lastReport.modelA;
    const b = lastReport.modelB;
    const aName = a.name.replace(/\|/g, "\\|");
    const bName = b.name.replace(/\|/g, "\\|");

    return [
      `## LLM Eval Arena Report`,
      ``,
      `| Metric | ${aName} | ${bName} |`,
      `| --- | ---: | ---: |`,
      `| ROUGE-L (F1) | ${pct(a.rougeL.f1)} | ${pct(b.rougeL.f1)} |`,
      `| BLEU-1 | ${pct(a.bleu.bleu1)} | ${pct(b.bleu.bleu1)} |`,
      `| BLEU-2 | ${pct(a.bleu.bleu2)} | ${pct(b.bleu.bleu2)} |`,
      `| N-gram Overlap | ${pct(a.ngramOverlap.composite)} | ${pct(b.ngramOverlap.composite)} |`,
      `| Context Groundedness | ${pct(a.contextGroundedness.score)} | ${pct(b.contextGroundedness.score)} |`,
      `| **Overall Score** | **${pct(a.overallScore)}** | **${pct(b.overallScore)}** |`,
      ``,
      `- **${aName} Ungrounded Terms:** ${a.contextGroundedness.ungroundedTerms.join(", ") || "None"}`,
      `- **${bName} Ungrounded Terms:** ${b.contextGroundedness.ungroundedTerms.join(", ") || "None"}`
    ].join("\n");
  }

  // --- Event Listeners ---

  const inputFields = [
    els.referenceContext,
    els.groundTruth,
    els.modelAInput,
    els.modelBInput,
    els.modelAName,
    els.modelBName
  ];

  inputFields.forEach((field) => {
    field.addEventListener("input", () => {
      updateWordCounts();
      syncModelLabels();
      if (els.liveEvalToggle.checked) {
        runEvaluation();
      }
    });
  });

  [els.caseSensitiveToggle, els.stemmingToggle].forEach((toggle) => {
    toggle.addEventListener("change", () => {
      if (els.liveEvalToggle.checked) {
        runEvaluation();
      }
    });
  });

  els.liveEvalToggle.addEventListener("change", () => {
    if (els.liveEvalToggle.checked) {
      runEvaluation();
    }
  });

  els.evaluateBtn.addEventListener("click", runEvaluation);

  els.presetSelect.addEventListener("change", (e) => {
    loadPreset(e.target.value);
  });

  els.swapBtn.addEventListener("click", () => {
    const tmpName = els.modelAName.value;
    const tmpText = els.modelAInput.value;
    els.modelAName.value = els.modelBName.value;
    els.modelAInput.value = els.modelBInput.value;
    els.modelBName.value = tmpName;
    els.modelBInput.value = tmpText;
    runEvaluation();
  });

  els.clearBtn.addEventListener("click", () => {
    els.referenceContext.value = "";
    els.groundTruth.value = "";
    els.modelAInput.value = "";
    els.modelBInput.value = "";
    els.modelAName.value = "Model A";
    els.modelBName.value = "Model B";
    runEvaluation();
  });

  els.exportJsonBtn.addEventListener("click", () => {
    if (!lastReport) runEvaluation();
    const blob = new Blob([JSON.stringify(lastReport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "llm-eval-arena-report.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showStatus("Exported JSON");
  });

  els.copyMarkdownBtn.addEventListener("click", async () => {
    if (!lastReport) runEvaluation();
    const md = buildMarkdownReport();
    try {
      await navigator.clipboard.writeText(md);
      showStatus("Markdown copied!");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = md;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showStatus("Markdown copied!");
    }
  });

  // Expose pure evaluators for automated testing in Node if present
  if (typeof window !== "undefined") {
    window.LLMEvalEngine = {
      tokenize,
      computeRougeL,
      computeBleu,
      computeNgramOverlap,
      computeContextGroundedness,
      evaluateModel
    };
  }

  // Initialize with default preset
  loadPreset("rag");
})();
