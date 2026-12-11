import { useState } from 'react';
import type { Destination } from '@/types';
import { supabase } from '@/lib/supabase';
import { LandingPage } from '@/components/LandingPage';
import { StatePicker } from '@/components/StatePicker';
import { PreferenceForm } from '@/components/PreferenceForm';
import { ResultsPage } from '@/components/ResultsPage';
import { ItineraryPage } from '@/components/ItineraryPage';
import { DetailPage } from '@/components/DetailPage';
import { buildRegionOptions } from '@/lib/regions';
import type { TripPreferences } from '@/types';


type Screen = 'landing' | 'states' | 'form' | 'results' | 'itinerary' | 'detail';

export default function App() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [lastView, setLastView] = useState<'results' | 'itinerary'>('results');
  // The state the current results belong to.
  const [selectedState, setSelectedState] = useState<string | null>(null);
  // The state picked in the picker, used by the form until the user submits it.
  const [formState, setFormState] = useState<string | null>(null);
  // True while the user is switching state from their results (their answers are kept).
  const [changingState, setChangingState] = useState(false);
  // Destinations are loaded one state at a time and remembered after the first load.
  const [destinationsByState, setDestinationsByState] = useState<Record<string, Destination[]>>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<TripPreferences | null>(null);
  const [selectedDestId, setSelectedDestId] = useState<string | null>(null);

  const destinations: Destination[] = selectedState
    ? destinationsByState[selectedState] ?? []
    : [];
  const formDestinations: Destination[] = formState
    ? destinationsByState[formState] ?? []
    : [];

  const selectedDestination = destinations.find((d) => d.id === selectedDestId) || null;

  const handleSelectState = async (state: string) => {
    setLoadError(null);

    // Picked the state they are already in: nothing to change, go back to the results.
    if (changingState && preferences && state === selectedState) {
      setChangingState(false);
      setScreen(lastView);
      return;
    }

    if (!destinationsByState[state]) {
      setLoading(true);
      const { data, error } = await supabase
        .from('destinations')
        .select('*')
        .eq('state', state)
        .order('name');
      setLoading(false);

      if (error || !data) {
        console.error('Failed to load destinations:', error);
        setLoadError(`Couldn't load destinations for ${state}. Please try again.`);
        return;
      }
      setDestinationsByState((prev) => ({ ...prev, [state]: data as Destination[] }));
    }

    setFormState(state);
    setScreen('form');
  };

  const handleFormSubmit = (prefs: TripPreferences) => {
    setSelectedState(formState);
    setPreferences(prefs);
    setChangingState(false);
    setSelectedDestId(null);
    const view = prefs.duration >= 5 ? 'itinerary' : 'results';
    setLastView(view);
    setScreen(view);
  };

  const handleChangeState = () => {
    setLoadError(null);
    setChangingState(true);
    setScreen('states');
  };

  const handleCancelChangeState = () => {
    setChangingState(false);
    setLoadError(null);
    setScreen(lastView);
  };

  const handleSelectDestination = (id: string) => {
    if (screen === 'results' || screen === 'itinerary') setLastView(screen);
    setSelectedDestId(id);
    setScreen('detail');
  };

  const handleBackToResults = () => {
    setScreen(lastView);
  };

  const handleStartOver = () => {
    setPreferences(null);
    setSelectedDestId(null);
    setSelectedState(null);
    setFormState(null);
    setChangingState(false);
    setLastView('results');
    setScreen('landing');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f0f7f0] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-[#2d6a4f] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[#2d6a4f] font-medium">Loading destinations…</p>
        </div>
      </div>
    );
  }

  if (screen === 'landing') {
    return <LandingPage onStart={() => setScreen('states')} />;
  }

  if (screen === 'states') {
    return (
      <StatePicker
        onSelect={handleSelectState}
        onBack={() => setScreen('landing')}
        onCancel={changingState && preferences ? handleCancelChangeState : undefined}
        currentState={selectedState}
        loadError={loadError}
      />
    );
  }

  if (screen === 'form') {
    return (
      <PreferenceForm
        key={formState ?? 'form'}
        onSubmit={handleFormSubmit}
        onBack={() => setScreen('states')}
        regions={buildRegionOptions(formDestinations)}
        stateName={formState ?? 'this state'}
        initialPreferences={
          changingState && preferences ? { ...preferences, region: 'Surprise me' } : undefined
        }
      />
    );
  }

  if (screen === 'results' && preferences) {
    return (
      <ResultsPage
        destinations={destinations}
        preferences={preferences}
        onSelectDestination={handleSelectDestination}
        onStartOver={handleStartOver}
        onChangeState={handleChangeState}
        onSwitchView={() => setScreen('itinerary')}
      />
    );
  }

  if (screen === 'itinerary' && preferences) {
    return (
      <ItineraryPage
        destinations={destinations}
        preferences={preferences}
        onSelectDestination={handleSelectDestination}
        onStartOver={handleStartOver}
        onChangeState={handleChangeState}
        onSwitchView={() => setScreen('results')}
      />
    );
  }

  if (screen === 'detail' && selectedDestination && preferences) {
    return (
      <DetailPage
        destination={selectedDestination}
        allDestinations={destinations}
        preferences={preferences}
        onBack={handleBackToResults}
        onSelectDestination={handleSelectDestination}
        onStartOver={handleStartOver}
        onChangeState={handleChangeState}
      />
    );
  }

  return <LandingPage onStart={() => setScreen('states')} />;
}