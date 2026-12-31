import { Directory, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { OfflineManager } from '@maplibre/maplibre-react-native';
import { setHealthOn } from '../health/account-consent';

/** What a deleted account leaves on the phone outside the database: exported routes, copies of photos, the map of where the person was. */
export async function clearLeftovers(owner: string) {
  const work = [
    async () => { for (const item of Paths.cache.list()) if (/^within-.*\.gpx$/.test(item.name)) item.delete(); },
    async () => { const photos = new Directory(Paths.cache, 'ImagePicker'); if (photos.exists) photos.delete(); },
    async () => { await OfflineManager.clearAmbientCache(); },
    async () => { await setHealthOn({ get: async () => null, set: async () => {}, remove: key => SecureStore.deleteItemAsync(key) }, owner, false); },
  ];
  // The account is already gone: one that fails must not keep the others from being tried.
  await Promise.allSettled(work.map(step => step()));
}
