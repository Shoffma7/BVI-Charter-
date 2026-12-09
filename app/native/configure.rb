# Run by CI after `cap add ios`: signing settings, push entitlement, version numbers.
require 'xcodeproj'
team  = ENV.fetch('APPLE_TEAM_ID')
build = ENV.fetch('BUILD_NUMBER')
proj = Xcodeproj::Project.open('ios/App/App.xcodeproj')
proj.targets.each do |t|
  next unless t.name == 'App'
  t.build_configurations.each do |c|
    s = c.build_settings
    s['DEVELOPMENT_TEAM'] = team
    s['CODE_SIGN_STYLE'] = 'Automatic'
    s['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
    s['CURRENT_PROJECT_VERSION'] = build
    s['MARKETING_VERSION'] = '1.0'
    s['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'
  end
end
proj.save
