import AVFoundation
import AVKit
import ExpoModulesCore

// 앱 화면(JS)에 카메라 권한 요청과 관절 인식 카메라 뷰를 제공합니다.
public class PoseCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PoseCamera")

    OnCreate {
      RecordingStore.shared.removeLeftovers()
      PickedVideos.removeLeftovers()
    }

    // 앨범 영상 분석의 진행률(0~1)입니다.
    Events("onVideoProgress")

    // 권한 상태를 granted, denied, undetermined 중 하나로 돌려줍니다.
    Function("getPermissionStatus") { () -> String in
      switch AVCaptureDevice.authorizationStatus(for: .video) {
      case .authorized: return "granted"
      case .notDetermined: return "undetermined"
      default: return "denied"
      }
    }

    AsyncFunction("requestPermission") { (promise: Promise) in
      AVCaptureDevice.requestAccess(for: .video) { granted in
        promise.resolve(granted)
      }
    }

    // 아직 저장하지 않은 운동 영상의 개수와 전체 크기(바이트)입니다.
    AsyncFunction("getRecordings") { (promise: Promise) in
      RecordingStore.shared.whenReady { clips in
        promise.resolve(["count": clips.count, "bytes": RecordingStore.bytes(of: clips)])
      }
    }

    // 임시 영상을 기록에 딸린 영상으로 옮깁니다. 실패하면 임시 영상을 그대로 두어 다시 시도할 수 있습니다.
    // origins는 세트 번호(문자열)별로 그 세트 판정이 시작된 카메라 시각(초)입니다. 영상마다 판정 시각과의 차이를 남깁니다.
    AsyncFunction("keepRecordings") { (record: String, origins: [String: Double], promise: Promise) in
      RecordingStore.shared.whenReady { clips in
        do {
          try VideoLibrary.keep(clips, record: record, origins: origins)
          RecordingStore.shared.forget(clips)
          promise.resolve(clips.count)
        } catch {
          promise.reject("KEEP_FAILED", "영상을 저장하지 못했습니다.")
        }
      }
    }

    AsyncFunction("listVideos") { (record: String) -> [[String: Any]] in
      try VideoLibrary.list(record).map {
        ["name": $0.name, "set": $0.set, "seconds": $0.seconds, "bytes": $0.bytes, "path": $0.path, "offset": $0.offset.map { $0 as Any } ?? NSNull(),
         "width": $0.width, "height": $0.height]
      }
    }

    AsyncFunction("deleteVideo") { (record: String, name: String) in
      try VideoLibrary.delete(record, name)
    }

    AsyncFunction("exportVideo") { (record: String, name: String, promise: Promise) in
      do {
        PhotoSaver.save(try VideoLibrary.file(record, name), promise: promise)
      } catch {
        promise.reject("NOT_FOUND", "영상을 찾을 수 없습니다.")
      }
    }

    // 아이폰 기본 재생 화면을 띄웁니다.
    AsyncFunction("playVideo") { (record: String, name: String) in
      let url = try VideoLibrary.file(record, name)
      let controller = AVPlayerViewController()
      controller.player = AVPlayer(url: url)
      self.appContext?.utilities?.currentViewController()?.present(controller, animated: true) {
        controller.player?.play()
      }
    }.runOnQueue(.main)

    // 앨범에서 영상 한 개를 고르게 하고, 앱 임시 폴더에 복사한 파일 경로를 돌려줍니다. 취소하면 null입니다.
    AsyncFunction("pickVideo") { (promise: Promise) in
      VideoPicker.shared.present(from: self.appContext?.utilities?.currentViewController(), promise: promise)
    }.runOnQueue(.main)

    // 고른 영상의 관절 좌표를 프레임마다 돌려줍니다. 끝나면 복사본은 지웁니다.
    AsyncFunction("analyzeVideo") { (path: String, promise: Promise) in
      VideoPoseReader.shared.analyze(path: path, progress: { [weak self] ratio in
        self?.sendEvent("onVideoProgress", ["ratio": ratio])
      }, promise: promise)
    }

    Function("cancelVideoAnalysis") { VideoPoseReader.shared.cancel() }

    // 앨범에서 불러와 센 영상을 기록에 딸린 영상으로 옮깁니다. review는 구간 다시 보기에 쓰는 JSON 문자열입니다.
    AsyncFunction("keepPickedVideo") { (path: String, record: String, review: String) in
      try VideoLibrary.keepPicked(path: path, record: record, review: review)
    }

    // 기록에 딸린 앨범 영상의 구간 정보(JSON 문자열)입니다. 없으면 null입니다.
    AsyncFunction("readAlbumReview") { (record: String) -> String? in
      try VideoLibrary.albumReview(record)
    }

    // 결과 화면을 나갈 때 앨범 영상의 임시 복사본을 지웁니다. 앱 임시 폴더 밖의 경로는 무시합니다.
    Function("discardPickedVideo") { (path: String) in PickedVideos.remove(path) }

    Function("discardSetRecordings") { (set: Int) in RecordingStore.shared.discard(set: set) }

    Function("clearRecordings") { RecordingStore.shared.clear() }

    View(PoseCameraView.self) {
      // onPose: 프레임마다 인식한 관절 좌표, onStatus: 모델 준비와 오류 상태입니다.
      Events("onPose", "onStatus")

      Prop("facing") { (view: PoseCameraView, facing: String) in
        view.setFacing(facing == "back" ? .back : .front)
      }

      Prop("active") { (view: PoseCameraView, active: Bool) in
        view.setActive(active)
      }

      // 녹화할 세트 번호입니다. 0이면 녹화하지 않습니다.
      Prop("recordingSet") { (view: PoseCameraView, set: Int) in
        view.setRecordingSet(set)
      }

      Prop("recordingOverlay") { (view: PoseCameraView, value: RecordingOverlayProp?) in
        if let value { view.setRecordingOverlay(value.overlay) }
      }
    }

    // 앨범 영상의 한 구간을 반복 재생하는 화면입니다. 기본 화면(PoseCameraView) 다음에 둬야 기존 카메라 화면 이름이 바뀌지 않습니다.
    View(VideoClipView.self) {
      Prop("path") { (view: VideoClipView, path: String?) in view.path = path }
      Prop("start") { (view: VideoClipView, start: Double) in view.start = start }
      Prop("end") { (view: VideoClipView, end: Double) in view.end = end }
      Prop("playing") { (view: VideoClipView, playing: Bool) in view.playing = playing }
    }
  }
}
