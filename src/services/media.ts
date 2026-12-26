import { Linking, Platform } from 'react-native';
import type { Preferences } from '../store';

const providers = {
  Spotify: ['spotify:', 'https://open.spotify.com/'],
  'Apple Music': ['music:', 'https://music.apple.com/'],
  'YouTube Music': ['youtubemusic:', 'https://music.youtube.com/'],
};

export interface MediaService {
  launch(provider: Preferences['provider']): Promise<void>;
}
export const mediaService: MediaService = {
  async launch(provider) {
    const [app, web] = providers[provider];
    if (Platform.OS !== 'web' && await Linking.canOpenURL(app).catch(() => false)) {
      try {
        await Linking.openURL(app);
        return;
      } catch {
        // Continue via the provider's universal link.
      }
    }
    await Linking.openURL(web);
  },
};
