import ExpoModulesCore
import Foundation

public class WithinBackupModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WithinBackup")

    // Apple forbids health data in iCloud backups. This only flags the files; nothing is moved or rewritten.
    // Missing files are skipped. Returns how many files carry the flag afterwards.
    AsyncFunction("excludeAsync") { (paths: [String]) -> Int in
      var excluded = 0
      for path in paths {
        var url = URL(fileURLWithPath: path.hasPrefix("file://") ? URL(string: path)?.path ?? path : path)
        guard FileManager.default.fileExists(atPath: url.path) else { continue }
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
        excluded += 1
      }
      return excluded
    }
  }
}
