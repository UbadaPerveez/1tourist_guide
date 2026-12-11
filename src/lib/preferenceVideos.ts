export interface PreferenceVideoItem {
  id: string;
  label: string;
  url: string;
}

export const PREFERENCE_VIDEOS: PreferenceVideoItem[] = [
  {
    id: "nature",
    label: "Scenic Nature",
    url: "https://ccjnhztoyvcvzfbwhsxe.supabase.co/storage/v1/object/public/preference-videos/jog%20falls).mp4",
  },
  {
    id: "wildlife",
    label: "Wildlife & Safari",
    url: "https://ccjnhztoyvcvzfbwhsxe.supabase.co/storage/v1/object/public/preference-videos/desert.mp4",
  },
  {
    id: "adventure",
    label: "Adventure",
    url: "https://ccjnhztoyvcvzfbwhsxe.supabase.co/storage/v1/object/public/preference-videos/backwaters.mp4",
  },
  {
    id: "spiritual",
    label: "Spiritual",
    url: "https://ccjnhztoyvcvzfbwhsxe.supabase.co/storage/v1/object/public/preference-videos/taj%20mahal).mp4",
  },
];
