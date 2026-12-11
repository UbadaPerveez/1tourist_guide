import { useEffect, useState } from 'react';
import { Hotel, UtensilsCrossed, MapPin, ExternalLink } from 'lucide-react';
import { supabase } from '@/lib/supabase';

// Defined here so that src/types/index.ts does not need to change.
interface NearbyRecommendation {
  id: string;
  destination_id: string;
  category: 'hotel' | 'restaurant';
  name: string;
  tags: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  maps_url: string | null;
}

interface PlaceInfo {
  name: string;
  district: string;
  state: string;
}

interface NearbyPlacesProps {
  destinationId: string;
}

function mapsSearchUrl(kind: 'hotels' | 'restaurants', place: PlaceInfo | null): string | null {
  if (!place) return null;
  const query = `${kind} near ${place.name}, ${place.district}, ${place.state}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function NearbyPlaces({ destinationId }: NearbyPlacesProps) {
  const [items, setItems] = useState<NearbyRecommendation[]>([]);
  const [place, setPlace] = useState<PlaceInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);

    async function load() {
      const [nearby, dest] = await Promise.all([
        supabase
          .from('nearby_recommendations')
          .select('*')
          .eq('destination_id', destinationId)
          .order('distance_km', { ascending: true }),
        supabase
          .from('destinations')
          .select('name, district, state')
          .eq('id', destinationId)
          .maybeSingle(),
      ]);

      if (cancelled) return;

      setPlace(dest.data ? (dest.data as PlaceInfo) : null);

      if (nearby.error) {
        console.error('Failed to load nearby places:', nearby.error);
        setFailed(true);
        setItems([]);
      } else {
        setItems((nearby.data ?? []) as NearbyRecommendation[]);
      }
      setLoading(false);
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [destinationId]);

  const hotels = items.filter((i) => i.category === 'hotel');
  const restaurants = items.filter((i) => i.category === 'restaurant');
  const hotelsUrl = mapsSearchUrl('hotels', place);
  const restaurantsUrl = mapsSearchUrl('restaurants', place);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#b7e4c7]/40 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <MapPin className="w-5 h-5 text-[#2d6a4f]" />
        <h2 className="font-display text-lg font-semibold text-[#1b4332]">Stay &amp; eat nearby</h2>
      </div>

      {loading && <p className="text-sm text-[#4a5d52]">Loading nearby places…</p>}

      {!loading && failed && (
        <p className="text-sm text-[#4a5d52]">Couldn't load nearby places right now.</p>
      )}

      {!loading && !failed && items.length === 0 && (
        <div className="bg-[#f0f7f0] rounded-xl p-4">
          <p className="text-sm text-[#1b4332] leading-relaxed">
            We don't have verified hotel or restaurant listings for this area yet. Nature and
            heritage spots like this are often away from towns, so stays and meals may be in the
            nearest town or village. It's worth checking options before you travel.
          </p>
          <div className="flex flex-wrap gap-3 mt-3">
            {hotelsUrl && <MapsLink href={hotelsUrl} label="Search hotels on Google Maps" />}
            {restaurantsUrl && (
              <MapsLink href={restaurantsUrl} label="Search restaurants on Google Maps" />
            )}
          </div>
        </div>
      )}

      {!loading && !failed && items.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-6">
          <PlaceColumn
            title="Where to stay"
            icon={<Hotel className="w-4 h-4" />}
            places={hotels}
            emptyText="We don't have hotel listings for this area yet. Stays may be in the nearest town."
            searchUrl={hotelsUrl}
            searchLabel="Search hotels on Google Maps"
          />
          <PlaceColumn
            title="Where to eat"
            icon={<UtensilsCrossed className="w-4 h-4" />}
            places={restaurants}
            emptyText="We don't have restaurant listings for this area yet. Meals may be in the nearest town."
            searchUrl={restaurantsUrl}
            searchLabel="Search restaurants on Google Maps"
          />
        </div>
      )}

      {!loading && !failed && items.length > 0 && (
        <p className="text-xs text-[#4a5d52] mt-4">Place data © OpenStreetMap contributors</p>
      )}
    </div>
  );
}

function MapsLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs font-medium text-[#2d6a4f] hover:text-[#1b4332]"
    >
      {label} <ExternalLink className="w-3 h-3" />
    </a>
  );
}

function PlaceColumn({
  title,
  icon,
  places,
  emptyText,
  searchUrl,
  searchLabel,
}: {
  title: string;
  icon: React.ReactNode;
  places: NearbyRecommendation[];
  emptyText: string;
  searchUrl: string | null;
  searchLabel: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3 text-[#2d6a4f]">
        {icon}
        <h3 className="font-semibold text-sm text-[#1b4332]">{title}</h3>
      </div>

      {places.length === 0 ? (
        <div>
          <p className="text-sm text-[#4a5d52] mb-2">{emptyText}</p>
          {searchUrl && <MapsLink href={searchUrl} label={searchLabel} />}
        </div>
      ) : (
        <div className="space-y-2">
          {places.map((p) => (
            <div key={p.id} className="bg-[#f0f7f0] rounded-xl p-3">
              <div className="font-semibold text-[#1b4332] text-sm">{p.name}</div>
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4a5d52] mt-0.5">
                {p.distance_km != null && <span>{p.distance_km.toFixed(1)} km away</span>}
                {p.tags && <span className="capitalize">· {p.tags}</span>}
              </div>
              {p.maps_url && (
                <a
                  href={p.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2d6a4f] hover:text-[#1b4332] mt-1.5"
                >
                  View on Maps <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}