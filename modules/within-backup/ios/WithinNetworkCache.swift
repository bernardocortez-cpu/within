import ExpoModulesCore
import Foundation

/**
 iOS keeps what the app downloads in a file of its own, `Cache.db`: health records, sessions, photos. It stayed there after
 signing out and after deleting the account. From here on it is only kept in memory, and what was in the file goes.
 */
public class WithinNetworkCache: ExpoAppDelegateSubscriber {
  // Before React Native starts, so that no request finds the cache of the system.
  public func application(_ application: UIApplication, willFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    URLCache.shared = URLCache(memoryCapacity: 8_000_000, diskCapacity: 0)
    guard let id = Bundle.main.bundleIdentifier, let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return true }
    for name in ["Cache.db", "Cache.db-wal", "Cache.db-shm", "fsCachedData"] {
      try? FileManager.default.removeItem(at: caches.appendingPathComponent(id).appendingPathComponent(name))
    }
    return true
  }
}
