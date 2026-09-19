export type SettingsSection = 'account' | 'app' | 'hosting' | 'themes' | 'scrapers';

export const SETTINGS_SECTIONS: Array<{
  id: SettingsSection;
  label: string;
  description: string;
}> = [
  { id: 'account', label: 'Account', description: 'AniList credentials and login status.' },
  { id: 'app', label: 'App', description: 'Desktop background checks and updates.' },
  { id: 'hosting', label: 'Self-hosting', description: 'Run on your network for phones/tablets.' },
  { id: 'scrapers', label: 'Scraper logging', description: 'Monitor provider stability and errors.' },
  { id: 'themes', label: 'Themes', description: 'Pick a look that fits your vibe.' },
];
