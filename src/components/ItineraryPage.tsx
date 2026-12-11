import { useMemo } from 'react';
import { ArrowLeft, MapPin, Car, ChevronRight, Map as MapIcon } from 'lucide-react';
import type { Destination, TripPreferences } from '@/types';
import { rankDestinations, filterByRegion } from '@/lib/ranking';
import { planItinerary, whyPicked } from '@/lib/itinerary';
import { BadgePill, CrowdIndicator } from '@/components/ResultsPage';

interface ItineraryPageProps {
  destinations: Destination[];
  preferences: TripPreferences;
  onSelectDestination: (id: string) => void;
  onStartOver: () => void;
  onChangeState?: () => void;
  onSwitchView: () => void;
}

export function ItineraryPage({
  destinations,
  preferences,
  onSelectDestination,
  onStartOver,
  onChangeState,
  onSwitchView,
}: ItineraryPageProps) {
  const plan = useMemo(() => {
    const filtered = filterByRegion(destinations, preferences.region);
    const ranked = rankDestinations(filtered, preferences);
    return planItinerary(ranked, preferences.duration);
  }, [destinations, preferences]);

  const unplannedDays = preferences.duration - plan.length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f0f7f0] to-[#e8f5e9]">
      <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-lg border-b border-[#b7e4c7]/40 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onStartOver}
              className="flex items-center gap-1.5 text-sm font-medium text-[#4a5d52] hover:text-[#1b4332] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Start Over
            </button>
            {onChangeState && (
              <button
                onClick={onChangeState}
                className="flex items-center gap-1.5 text-sm font-medium text-[#2d6a4f] hover:text-[#1b4332] transition-colors"
              >
                <MapIcon className="w-4 h-4" /> Change state
              </button>
            )}
          </div>
          <div className="flex rounded-full border border-[#b7e4c7] overflow-hidden text-sm font-medium">
            <button
              onClick={onSwitchView}
              className="px-3 py-1.5 bg-white text-[#2d6a4f] hover:bg-[#f0f7f0] transition-colors"
            >
              Ranked list
            </button>
            <span className="px-3 py-1.5 bg-[#2d6a4f] text-white">Trip plan</span>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 pt-8 pb-16">
        <h1 className="font-display text-2xl font-semibold text-[#1b4332] mb-1">
          Your {preferences.duration}-day trip plan
        </h1>
        <p className="text-sm text-[#4a5d52] mb-8">
          Nearby places are grouped on the same day, and days are ordered to keep driving short.
        </p>

        {plan.length === 0 && (
          <p className="text-[#4a5d52]">No destinations matched your preferences.</p>
        )}

        <ol className="relative">
          {/* The rope */}
          <div
            className="absolute left-5 top-5 bottom-5 border-l-2 border-dashed border-[#52b788]"
            aria-hidden
          />

          {plan.map((d) => (
            <li key={d.day} className="relative pl-16 pb-10">
              {/* Day node */}
              <div className="absolute left-0 top-0 w-10 h-10 rounded-full bg-[#2d6a4f] text-white flex items-center justify-center text-sm font-bold ring-4 ring-[#e8f5e9] shadow">
                {d.day}
              </div>

              <h2 className="font-display text-lg font-semibold text-[#1b4332] mb-3 pt-1.5">
                Day {d.day}
              </h2>

              <div className="space-y-4">
                {d.stops.map((item) => {
                  const dest = item.destination;
                  const reasons = whyPicked(item, preferences);
                  return (
                    <div
                      key={dest.id}
                      onClick={() => onSelectDestination(dest.id)}
                      className="group cursor-pointer bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border border-[#b7e4c7]/40"
                    >
                      <div className="relative h-44 overflow-hidden">
                        <img
                          src={dest.image_url}
                          alt={dest.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                          <span className="bg-white/90 backdrop-blur px-2.5 py-1 rounded-full text-xs font-bold text-[#1b4332]">
                            #{item.rank}
                          </span>
                          <BadgePill badge={item.scores.badge} />
                        </div>
                      </div>

                      <div className="p-4">
                        <div className="flex items-center gap-1.5 text-xs text-[#4a5d52] mb-1.5">
                          <MapPin className="w-3.5 h-3.5" /> {dest.district} · {dest.region}
                        </div>
                        <h3 className="font-display text-lg font-semibold text-[#1b4332] mb-2">
                          {dest.name}
                        </h3>

                        {reasons.length > 0 && (
                          <div className="mb-3">
                            <div className="text-xs font-semibold text-[#2d6a4f] mb-1">
                              Why it's picked
                            </div>
                            <ul className="text-sm text-[#4a5d52] space-y-0.5 list-disc list-inside">
                              {reasons.map((r) => (
                                <li key={r}>{r}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-3 border-t border-[#e8f5e9]">
                          <CrowdIndicator
                            level={item.scores.crowd_level}
                            score={item.scores.crowd_pressure}
                          />
                          <span className="flex items-center text-sm font-medium text-[#2d6a4f]">
                            Details <ChevronRight className="w-4 h-4" />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 mt-3 text-sm text-[#4a5d52]">
                <Car className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#40916c]" />
                <span>{d.travelNote}</span>
              </div>
            </li>
          ))}

          {unplannedDays > 0 && plan.length > 0 && (
            <li className="relative pl-16">
              <div className="absolute left-0 top-0 w-10 h-10 rounded-full bg-white border-2 border-dashed border-[#52b788] text-[#2d6a4f] flex items-center justify-center text-xs font-bold ring-4 ring-[#e8f5e9]">
                +{unplannedDays}
              </div>
              <h2 className="font-display text-lg font-semibold text-[#1b4332] pt-1.5">
                {unplannedDays === 1 ? '1 flexible day' : `${unplannedDays} flexible days`}
              </h2>
              <p className="text-sm text-[#4a5d52] mt-1">
                Not enough matching destinations to fill every day. Use the extra time to rest or
                explore around your stops.
              </p>
            </li>
          )}
        </ol>
      </div>
    </div>
  );
}