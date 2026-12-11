# 카메라 영상에서 관절 좌표를 뽑는 iOS 모듈입니다. 자세 인식은 MediaPipe Pose Landmarker를 사용합니다.
Pod::Spec.new do |s|
  s.name           = 'PoseCamera'
  s.version        = '0.1.0'
  s.summary        = 'Camera preview with on-device pose landmarks'
  s.author         = 'FormCheck'
  s.homepage       = 'https://github.com/yoo-jin-k/formCheck'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.dependency 'ExpoModulesCore'
  s.dependency 'MediaPipeTasksVision', '1.0.1'
  s.source_files = '**/*.swift'
end
