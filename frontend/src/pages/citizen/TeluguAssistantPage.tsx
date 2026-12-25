import React, { useState } from 'react';
import { MessageSquareText, Send, MicOff } from 'lucide-react';
import { usePortal } from '../../hooks/usePortalContext';
import { getT } from '../../i18n/translations';
import { v3Api } from '../../services/v3Api';
import { DistrictFilterBar } from '../../components/DistrictFilterBar';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
}

const QUICK_QUESTIONS = [
  'వరి బదులు తక్కువ నీటి పంటలు ఏవి?',
  'బోరు బావి నీటి మట్టం వివరాలు చెప్పండి',
  'వర్షపాతం మరియు చెరువుల నిల్వ ఎంత?',
  'తాజా మార్కెట్ ధరలు చెప్పండి',
];

export const TeluguAssistantPage: React.FC = () => {
  const { language: lang } = usePortal();
  const t = getT(lang);
  const [district, setDistrict] = useState('Srikakulam');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'నమస్కారం! నేను ఆక్వాసెంట్రీ AI తెలుగు RAG సహాయకుడిని. మీ జిల్లాను ఎంచుకొని పంటల సూచన, భూగర్భ జలాలు, వర్షపాతం, చెరువులు లేదా మార్కెట్ ధరల గురించి అడగండి.',
      meta: 'Data-Grounded Assistant (Live retrieval across 26 AP districts)',
    },
  ]);

  const send = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await v3Api.askTeluguRAG(trimmed, district || 'Srikakulam', lang);
      const cite = res.citations?.length ? ` · Sources: ${res.citations.join(', ')}` : '';
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer, meta: `${res.engine}${cite}` }]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${e?.message || 'Unable to reach RAG endpoint.'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">{t.citizenPortal}</p>
          <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <MessageSquareText className="h-6 w-6 text-sky-500" /> {t.assistantTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#A7BACB]">{t.assistantSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DistrictFilterBar value={district} onChange={setDistrict} showHierarchy={false} />
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <MicOff className="h-3 w-3" /> {t.voiceSoon}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => send(q)}
            className="px-3 py-1.5 rounded-xl text-xs bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 flex flex-col h-[420px]">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-100 dark:bg-[#102B40] text-slate-900 dark:text-[#F1F7FC]'
              }`}>
                <p>{m.text}</p>
                {m.meta && <p className="text-[10px] opacity-70 mt-1">{m.meta}</p>}
              </div>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="border-t border-slate-200 dark:border-slate-800 p-3 flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={lang === 'te' ? 'మీ ప్రశ్నను ఇక్కడ టైప్ చేయండి...' : 'Type your water or farming question...'}
            className="flex-1 rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
