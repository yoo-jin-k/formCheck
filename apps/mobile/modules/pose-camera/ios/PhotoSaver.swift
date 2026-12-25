import ExpoModulesCore
import Photos

// 운동 영상을 사진 앱에 복사합니다. 추가만 할 수 있는 권한을 써서 사용자의 다른 사진은 볼 수 없습니다.
enum PhotoSaver {
  static func save(_ url: URL, promise: Promise) {
    PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
      guard status == .authorized || status == .limited else {
        promise.reject("PHOTOS_DENIED", "사진 앱에 추가할 권한이 없습니다.")
        return
      }
      PHPhotoLibrary.shared().performChanges {
        PHAssetCreationRequest.forAsset().addResource(with: .video, fileURL: url, options: nil)
      } completionHandler: { saved, _ in
        if saved { promise.resolve(nil) } else { promise.reject("SAVE_FAILED", "영상을 사진 앱에 저장하지 못했습니다.") }
      }
    }
  }
}
