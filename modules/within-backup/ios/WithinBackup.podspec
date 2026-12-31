Pod::Spec.new do |s|
  s.name           = 'WithinBackup'
  s.version        = '0.1.0'
  s.summary        = 'Keeps health data out of iCloud backup and out of the network cache'
  s.description    = 'Sets isExcludedFromBackup on files owned by the app, and keeps what is downloaded only in memory.'
  s.author         = 'Bernardo Cortez'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
