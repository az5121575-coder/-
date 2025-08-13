import React, { useMemo, useState } from "react";

// ————————————————————————————————————————————
// معجم جذور القرآن — نسخة موسّعة (نموذج عمل على كانفا)
// الهدف:
// 1) البحث عن الكلمة في القرآن وإخراج الآيات تلقائيًا.
// 2) عرض معنى الجذر ومعنى "الكلمة نفسها" في سياق الآية.
// 3) الاعتماد على مصادر معتمدة (حقول مهيأة للعزو الدقيق: كتاب/جزء/صفحة).
// 4) دعم تحميل نصّ القرآن كاملًا من ملف JSON خارجي + تصدير النتائج.
// ملاحظة: يتضمن بيانات تجريبية مصغّرة؛ يمكنك تحميل المصحف كاملًا عبر زر «تحميل القرآن».
// ————————————————————————————————————————————

// أدوات تطبيع نص عربي
const AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const normalizeArabic = (s) =>
  (s || "")
    .replace(AR_DIACRITICS, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^ء-ي\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// بيانات قرآنية تجريبية (حمّل النص الكامل عبر الزر)
const SAMPLE_QURAN = [
  { surah: "البقرة", ayahNumber: 2, text: "ذَٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ" },
  { surah: "البقرة", ayahNumber: 183, text: "يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ" },
  { surah: "البقرة", ayahNumber: 185, text: "شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ هُدًى لِلنَّاسِ وَبَيِّنَاتٍ مِنَ الْهُدَى وَالْفُرْقَانِ" },
];

// هيكل المعجم: جذر + معنى لغوي + معنى الكلمة + مصادر (مع نوع: معجم/تفسير)
const SAMPLE_LEXICON = {
  "كتاب": {
    root: "كتب",
    baseMeaning: "الأصل يدل على الجمع والضم والإثبات والكتابة.",
    wordMeaning: "الشيء المجموع المكتوب؛ وفي القرآن يَرِد بمعنى الوحي المنزل أو الفرض والإلزام بحسب السياق.",
    sources: [
      { type: "معجم", name: "لسان العرب", entry: "كتب", cite: "ج/ص— عيّنه لاحقًا" },
      { type: "معجم", name: "مقاييس اللغة", entry: "كتب", cite: "ج/ص—" },
      { type: "تفسير", name: "الطبري", entry: "البقرة:2", cite: "ج/ص—" },
      { type: "تفسير", name: "القرطبي", entry: "البقرة:2", cite: "ج/ص—" },
    ],
  },
};

// ترميز التطبيع لكل آية لتسريع البحث
const indexQuran = (verses) =>
  verses.map((v) => ({ ...v, normalized: normalizeArabic(v.text) }));

// بحث: مطابقة دقيقة للكلمة (بعد التطبيع) أو احتواء جزئي
const searchVerses = (indexed, term, { exactWord, surah }) => {
  const q = normalizeArabic(term);
  if (!q) return [];
  const pattern = exactWord
    ? new RegExp(`(^|\\s)${q}(?=\\s|$)`, "g")
    : new RegExp(q, "g");
  return indexed
    .filter((v) => (!surah || v.surah === surah) && pattern.test(v.normalized))
    .map((v) => ({ ...v }));
};

// إبراز الكلمة داخل النص الأصلي (غير المطبع)
const highlightTerm = (text, term) => {
  const q = normalizeArabic(term);
  if (!q) return text;
  // لتقريب الإبراز: نطبّع النص لمقارنة المواقع ثم نظهر الأصلي مع span
  const orig = text;
  const norm = normalizeArabic(text);
  let ix = norm.indexOf(q);
  if (ix === -1) return orig;
  // هذا تبسيط: يبرز أول تطابق فقط.
  const before = orig.slice(0, Math.min(ix + (orig.length - norm.length), orig.length));
  return (
    <>
      {before}
      <mark>{orig.slice(before.length, before.length + q.length)}</mark>
      {orig.slice(before.length + q.length)}
    </>
  );
};

const Badge = ({ children }) => (
  <span className="px-2 py-1 text-xs rounded-full bg-slate-100 border border-slate-200">{children}</span>
);

const Section = ({ title, children }) => (
  <div className="bg-white rounded-2xl shadow p-4 md:p-6 space-y-3 border border-slate-100">
    <div className="text-slate-700 text-sm md:text-base font-semibold">{title}</div>
    <div className="text-slate-800 text-sm md:text-base leading-relaxed">{children}</div>
  </div>
);

export default function QuranRootLexiconPro() {
  const [quran, setQuran] = useState(indexQuran(SAMPLE_QURAN));
  const [lexicon, setLexicon] = useState(SAMPLE_LEXICON);

  const [query, setQuery] = useState("");
  const [exactWord, setExactWord] = useState(true);
  const surahs = useMemo(() => [...new Set(quran.map((v) => v.surah))], [quran]);
  const [surahFilter, setSurahFilter] = useState("");

  const matches = useMemo(() => searchVerses(quran, query, { exactWord, surah: surahFilter }), [quran, query, exactWord, surahFilter]);

  const entry = useMemo(() => {
    const key = normalizeArabic(query);
    // جرّب بالمطابقات: إن لم توجد مادة للكلمة، حاول مادة الجذر المقترح (تقريبي)
    return lexicon[key] || null;
  }, [lexicon, query]);

  const [wordMeaning, setWordMeaning] = useState("");
  const [root, setRoot] = useState("");
  const [baseMeaning, setBaseMeaning] = useState("");
  const [sources, setSources] = useState([]);

  // تهيئة حقول التحرير عندما تتغير المادة
  React.useEffect(() => {
    if (entry) {
      setWordMeaning(entry.wordMeaning || "");
      setRoot(entry.root || "");
      setBaseMeaning(entry.baseMeaning || "");
      setSources(entry.sources || []);
    } else {
      setWordMeaning("");
      setRoot("");
      setBaseMeaning("");
      setSources([]);
    }
  }, [entry]);

  const upsertEntry = () => {
    const key = normalizeArabic(query);
    if (!key) return;
    setLexicon((prev) => ({
      ...prev,
      [key]: {
        root: root || "—",
        baseMeaning: baseMeaning || "—",
        wordMeaning: wordMeaning || "—",
        sources: sources && sources.length ? sources : [],
      },
    }));
  };

  const addSource = () => setSources((s) => [...s, { type: "معجم", name: "", entry: "", cite: "" }]);
  const updateSource = (i, field, value) => setSources((s) => s.map((x, idx) => (idx === i ? { ...x, [field]: value } : x)));
  const removeSource = (i) => setSources((s) => s.filter((_, idx) => idx !== i));

  // تحميل ملف JSON لنص القرآن: [{surah, ayahNumber, text}]
  const onLoadQuran = (ev) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const arr = JSON.parse(String(e.target?.result || "[]"));
        if (!Array.isArray(arr)) throw new Error("صيغة غير صحيحة");
        const cleaned = arr
          .filter((x) => x && x.text && x.surah && x.ayahNumber)
          .map((x) => ({ surah: String(x.surah), ayahNumber: Number(x.ayahNumber), text: String(x.text) }));
        setQuran(indexQuran(cleaned));
      } catch (e) {
        alert("تعذّر قراءة الملف: " + (e?.message || e));
      }
    };
    reader.readAsText(f);
  };

  // تصدير نتيجة البحث + المادة الحالية إلى ملف JSON
  const exportResults = () => {
    const key = normalizeArabic(query);
    const payload = {
      queryOriginal: query,
      queryNormalized: key,
      filters: { exactWord, surahFilter },
      matches: matches.map(({ surah, ayahNumber, text }) => ({ surah, ayahNumber, text })),
      entry: lexicon[key] || null,
      timestamp: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lexicon_${key || "result"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      <header className="sticky top-0 z-10 backdrop-blur bg-slate-50/80 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-2xl">📚</div>
            <h1 className="text-lg md:text-xl font-bold">معجم جذور القرآن — نسخة موسّعة</h1>
          </div>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500">
            <Badge>بدون اتصال</Badge>
            <Badge>تجريبي</Badge>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 md:py-8 space-y-6">
        <div className="bg-white rounded-2xl shadow border border-slate-100 p-4 md:p-6 space-y-3">
          <div className="grid md:grid-cols-4 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-600 mb-1">🔎 كلمة قرآنية</label>
              <input
                className="w-full rounded-xl border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-400"
                placeholder="أدخل كلمة… مثل: كتاب، صيام، رحيم"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="mt-2 text-xs text-slate-500">* يتم التطبيع وإزالة الحركات داخليًا لزيادة دقة المطابقة.</div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">سورة (اختياري)</label>
              <select
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
                value={surahFilter}
                onChange={(e) => setSurahFilter(e.target.value)}
              >
                <option value="">كل السور</option>
                {surahs.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input id="exact" type="checkbox" checked={exactWord} onChange={(e) => setExactWord(e.target.checked)} />
              <label htmlFor="exact" className="text-sm text-slate-700">مطابقة كلمة تامة</label>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-sm text-slate-600">تحميل القرآن (JSON):</label>
            <input type="file" accept="application/json" onChange={onLoadQuran} />
            <button onClick={exportResults} className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 hover:bg-slate-100">تصدير النتائج JSON</button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Section title="نتائج البحث — الآيات المطابقة 🧩">
            {matches.length ? (
              <div className="space-y-3">
                <div className="text-xs text-slate-500">عدد النتائج: {matches.length}</div>
                {matches.map((m, i) => (
                  <div key={`${m.surah}-${m.ayahNumber}-${i}`} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="text-slate-900">{highlightTerm(m.text, query)}</div>
                    <div className="text-slate-600 text-xs mt-1">{m.surah} — {m.ayahNumber}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-slate-500">ابدأ بالبحث لعرض الآيات المطابقة.</div>
            )}
          </Section>

          <Section title="المعاني والمراجع العلمية 📖">
            <div className="space-y-2">
              <div className="text-sm font-semibold">الجذر</div>
              <input className="w-full rounded-xl border border-slate-300 px-3 py-2" placeholder="مثال: كتب" value={root} onChange={(e) => setRoot(normalizeArabic(e.target.value))} />

              <div className="text-sm font-semibold mt-3">المعنى في كلام العرب (معنى الجذر)</div>
              <textarea className="w-full rounded-xl border border-slate-300 px-3 py-2 h-20" placeholder="ملخّص محكَّم من المعاجم المعتمدة…" value={baseMeaning} onChange={(e) => setBaseMeaning(e.target.value)} />

              <div className="text-sm font-semibold mt-3">معنى الكلمة في السياق القرآني</div>
              <textarea className="w-full rounded-xl border border-slate-300 px-3 py-2 h-24" placeholder="اشرح معنى الكلمة نفسها كما وردت في الآيات أعلاه، مع بيان الفروق السياقية…" value={wordMeaning} onChange={(e) => setWordMeaning(e.target.value)} />

              <div className="text-sm font-semibold mt-3">المصادر والشواهد (عزو دقيق) 📎</div>
              <div className="text-xs text-slate-500">أضف مصادر مع نوعها: معجم (لسان العرب، مقاييس…) أو تفسير (الطبري، ابن كثير…)، مع ذكر الجزء/الصفحة.</div>
              <div className="space-y-2">
                {sources.map((s, i) => (
                  <div key={i} className="grid grid-cols-5 gap-2 items-center">
                    <select className="col-span-1 rounded-xl border border-slate-300 px-2 py-1.5" value={s.type} onChange={(e) => updateSource(i, "type", e.target.value)}>
                      <option>معجم</option>
                      <option>تفسير</option>
                    </select>
                    <input className="col-span-1 rounded-xl border border-slate-300 px-2 py-1.5" placeholder="اسم المرجع" value={s.name} onChange={(e) => updateSource(i, "name", e.target.value)} />
                    <input className="col-span-1 rounded-xl border border-slate-300 px-2 py-1.5" placeholder="المادة/الموضع" value={s.entry} onChange={(e) => updateSource(i, "entry", e.target.value)} />
                    <input className="col-span-1 rounded-xl border border-slate-300 px-2 py-1.5" placeholder="جزء/صفحة" value={s.cite} onChange={(e) => updateSource(i, "cite", e.target.value)} />
                    <button className="col-span-1 px-2 py-1.5 text-sm rounded-lg border border-red-300 hover:bg-red-50" onClick={() => removeSource(i)}>حذف</button>
                  </div>
                ))}
                <button className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 hover:bg-slate-100" onClick={addSource}>+ إضافة مصدر</button>
              </div>

              <div className="pt-2 flex gap-2">
                <button onClick={upsertEntry} className="px-3 py-1.5 text-sm rounded-lg border border-emerald-300 hover:bg-emerald-50">حفظ المادة</button>
              </div>

              {!entry && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2">
                  لا توجد مادة جاهزة لهذه الكلمة — يمكنك تأليفها أعلاه وحفظها في المعجم.
                </div>
              )}

              {entry && (
                <div className="mt-3 text-xs text-slate-600">
                  <div className="font-semibold">مادة محفوظة:</div>
                  <div>الجذر: <span className="font-mono">{entry.root}</span></div>
                  <div>المعنى اللغوي: {entry.baseMeaning}</div>
                  <div>معنى الكلمة: {entry.wordMeaning}</div>
                </div>
              )}
            </div>
          </Section>
        </div>

        <Section title="إرشادات التوثيق العلمي 🧠">
          <ul className="list-disc list-inside text-slate-700 space-y-1">
            <li>اعتمد نصوص المعاجم الأصلية (لسان العرب، مقاييس اللغة، تاج العروس، المفردات للراغب…).</li>
            <li>للسياق القرآني: قارن بين الطبري، ابن كثير، البغوي، القرطبي، وابن عاشور عند الحاجة.</li>
            <li>دوّن العزو بدقة: (اسم الكتاب — جزء/صفحة — رقم الآية).</li>
            <li>فرّق بين معنى الجذر العام ومعنى «الكلمة» في الموضع؛ لا تخلط 🧪.</li>
          </ul>
        </Section>

        <footer className="text-center text-xs text-slate-500 py-8">
          © {new Date().getFullYear()} — نموذج تعليمي. يُراجَع علميًا قبل الاعتماد. 🧾
        </footer>
      </main>
    </div>
  );
}
