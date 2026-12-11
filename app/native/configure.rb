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
# Firebase config must be inside the app bundle or FirebaseApp.configure() crashes at launch
app = proj.targets.find { |t| t.name == 'App' }
group = proj.main_group.find_subpath('App', true)
plist = 'GoogleService-Info.plist'
ref = group.files.find { |f| f.path == plist } || group.new_file(plist)
unless app.resources_build_phase.files_references.include?(ref)
  app.resources_build_phase.add_file_reference(ref)
end
proj.save
