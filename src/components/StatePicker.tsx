import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, MapPin, Search, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface StateInfo {
  state: string;
  destination_count: number;
}

interface StatePickerProps {
  onSelect: (state: string) => void;
  onBack: () => void;
  /** Given when the user came here from their results to switch state. Shows "Back to results". */
  onCancel?: () => void;
  /** The state the user is looking at now (marked on its card). */
  currentState?: string | null;
  loadError?: string | null;
}

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export function StatePicker({ onSelect, onBack, onCancel, currentState, loadError }: StatePickerProps) {
  const [states, setStates] = useState<StateInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const { data, error } = await supabase
        .from('destination_states')
        .select('state, destination_count')
        .order('state');

      if (cancelled) return;
      if (error) {
        console.error('Failed to load states:', error);
        setFailed(true);
      } else {
        setStates((data ?? []) as StateInfo[]);
      }
      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = normalise(query);
    return q ? states.filter((s) => normalise(s.state).includes(q)) : states;
  }, [states, query]);

  const changing = Boolean(onCancel);
  const noTouchScreen =
    typeof window !== 'undefined' && !window.matchMedia('(pointer: coarse)').matches;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f0f7f0] to-[#e8f5e9]">
      <header className="px-6 py-5 max-w-3xl mx-auto">
        {changing ? (
          <button
            onClick={onCancel}
            className="flex items-center gap-1.5 text-sm font-medium text-[#4a5d52] hover:text-[#1b4332] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Back to results
          </button>
        ) : (
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm font-medium text-[#4a5d52] hover:text-[#1b4332] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Home
          </button>
        )}
      </header>

      <div className="max-w-2xl mx-auto px-6 pb-16">
        <div className="w-14 h-14 bg-[#d4e9d4] rounded-2xl flex items-center justify-center text-[#2d6a4f] mb-5">
          <MapPin className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1b4332] mb-2">
          Which state do you want to explore?
        </h1>
        <p className="text-[#4a5d52] mb-6 leading-relaxed">
          {changing
            ? 'Your answers are saved. Pick another state and you can review them in one quick step.'
            : "Pick a state and we'll rank its destinations for you."}
        </p>

        {loadError && (
          <p className="text-sm text-[#991b1b] bg-[#fee2e2] rounded-xl px-4 py-3 mb-4">{loadError}</p>
        )}

        {/* Search */}
        {!loading && !failed && states.length > 0 && (
          <div className="mb-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4a5d52] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered.length === 1) onSelect(filtered[0].state);
                  if (e.key === 'Escape') setQuery('');
                }}
                placeholder="Search a state, for example Kerala"
                aria-label="Search states"
                autoComplete="off"
                autoFocus={noTouchScreen}
                className="w-full pl-11 pr-11 py-3 rounded-2xl border-2 border-[#d4e9d4] bg-white/80 text-[#1b4332] placeholder:text-[#4a5d52]/60 focus:outline-none focus:border-[#2d6a4f] transition-colors"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#4a5d52] hover:bg-[#d4e9d4] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-xs text-[#4a5d52] mt-2 px-1">
              {query ? `${filtered.length} of ${states.length} destinations` : `28 states and 8 union territories`}
            </p>
          </div>
        )}

        {loading && <p className="text-[#4a5d52]">Loading states…</p>}

        {!loading && failed && (
          <p className="text-[#4a5d52]">Couldn't load the list of states. Please try again.</p>
        )}

        {!loading && !failed && states.length === 0 && (
          <p className="text-[#4a5d52]">No destinations have been added yet.</p>
        )}

        {!loading && !failed && states.length > 0 && filtered.length === 0 && (
          <div className="bg-white/70 rounded-2xl border border-[#b7e4c7]/60 px-5 py-6 text-center">
            <p className="text-[#1b4332] font-medium mb-1">No state found for "{query}"</p>
            <p className="text-sm text-[#4a5d52] mb-3">Check the spelling, or try fewer letters.</p>
            <button
              onClick={() => setQuery('')}
              className="text-sm font-medium text-[#2d6a4f] hover:text-[#1b4332] transition-colors"
            >
              Clear search
            </button>
          </div>
        )}

        {!loading && !failed && filtered.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-3">
            {filtered.map((s) => {
              const isCurrent = s.state === currentState;
              return (
                <button
                  key={s.state}
                  onClick={() => onSelect(s.state)}
                  className={`px-5 py-4 rounded-2xl border-2 text-left transition-all duration-200 hover:border-[#2d6a4f] hover:bg-[#d4e9d4] ${
                    isCurrent ? 'border-[#2d6a4f] bg-[#d4e9d4]' : 'border-[#d4e9d4] bg-white/60'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#1b4332]">{s.state}</span>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-white bg-[#2d6a4f] rounded-full px-2 py-0.5">
                        Current
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-[#4a5d52]">
                    {s.destination_count} {s.destination_count === 1 ? 'destination' : 'destinations'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}