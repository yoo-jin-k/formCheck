import AVFoundation
import CoreImage
import ExpoModulesCore
import MediaPipeTasksVision
import PhotosUI
import UniformTypeIdentifiers

// 앨범에서 고른 운동 영상에서 관절 좌표를 뽑습니다. 영상과 좌표는 휴대폰 밖으로 보내지 않습니다.
// 고른 영상은 앱 임시 폴더에 복사합니다. 분석에 실패하면 바로 지우고, 성공하면 결과 화면에서 구간을 다시 보는 동안 두었다가
// 화면을 나갈 때 지웁니다(discardPickedVideo). 앱이 그 사이 꺼지면 다음에 켤 때 지웁니다.
enum PickedVideos {
  static let folder = FileManager.default.temporaryDirectory.appendingPathComponent("picked-videos", isDirectory: true)

  // 앱이 분석 도중 종료되면 복사본이 남을 수 있어, 모듈을 만들 때 지웁니다.
  static func removeLeftovers() {
    try? FileManager.default.removeItem(at: folder)
  }

  // 이 폴더 안의 파일만 열거나 지웁니다. 화면에서 받은 경로로 다른 파일을 건드리지 않게 합니다.
  static func contains(_ path: String) -> Bool {
    let url = URL(fileURLWithPath: path).standardizedFileURL
    return url.deletingLastPathComponent().path == folder.standardizedFileURL.path
  }

  static func remove(_ path: String) {
    guard contains(path) else { return }
    try? FileManager.default.removeItem(atPath: path)
  }
}

// 사진 보관함 권한 없이, 사용자가 시스템 선택 화면에서 고른 영상 한 개만 읽습니다.
final class VideoPicker: NSObject, PHPickerViewControllerDelegate {
  static let shared = VideoPicker()
  private var promise: Promise?

  func present(from controller: UIViewController?, promise: Promise) {
    guard let controller else {
      promise.reject("NO_SCREEN", "영상 선택 화면을 열 수 없습니다.")
      return
    }
    // 선택 화면이 이미 열려 있으면 두 번째 요청은 거절합니다.
    guard self.promise == nil else {
      promise.reject("BUSY", "영상 선택 화면이 이미 열려 있습니다.")
      return
    }
    var configuration = PHPickerConfiguration()
    configuration.filter = .videos
    configuration.selectionLimit = 1
    // 원본 그대로 받습니다. 호환 형식으로 바꾸면 긴 영상은 변환에 오래 걸립니다.
    configuration.preferredAssetRepresentationMode = .current
    let picker = PHPickerViewController(configuration: configuration)
    picker.delegate = self
    self.promise = promise
    controller.present(picker, animated: true)
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let promise else { return }
    self.promise = nil
    // 취소하면 null입니다.
    guard let provider = results.first?.itemProvider,
          provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier) else {
      promise.resolve(nil)
      return
    }
    // 시스템이 넘겨준 파일은 이 함수 안에서만 읽을 수 있어 앱 임시 폴더로 복사합니다.
    provider.loadFileRepresentation(forTypeIdentifier: UTType.movie.identifier) { url, _ in
      guard let url else {
        promise.reject("READ_FAILED", "영상을 불러오지 못했습니다. iCloud에만 있는 영상이면 사진 앱에서 먼저 내려받아 주세요.")
        return
      }
      do {
        try FileManager.default.createDirectory(at: PickedVideos.folder, withIntermediateDirectories: true)
        let target = PickedVideos.folder.appendingPathComponent(UUID().uuidString)
          .appendingPathExtension(url.pathExtension.isEmpty ? "mov" : url.pathExtension)
        try FileManager.default.copyItem(at: url, to: target)
        promise.resolve(target.path)
      } catch {
        promise.reject("COPY_FAILED", "영상을 불러오지 못했습니다. 휴대폰의 남은 저장 공간을 확인해 주세요.")
      }
    }
  }
}

// 영상의 프레임을 처음부터 끝까지 읽으며 MediaPipe 영상 모드로 관절을 찾습니다.
// 좌표는 카메라와 같은 정규화 좌표(0~1)이고, 영상을 세로로 바로 세운 뒤의 너비와 높이 기준입니다.
final class VideoPoseReader {
  static let shared = VideoPoseReader()

  // 너무 짧으면 반복을 볼 수 없고, 너무 길면 분석이 오래 걸려 휴대폰이 뜨거워집니다.
  // 3분 영상은 초당 15번 분석하면 2700프레임이고, 최근 아이폰에서 1분 30초 안팎이 걸립니다(추정).
  static let shortestSeconds = 1.0
  static let longestSeconds = 180.0
  // 실시간 운동과 같은 간격(약 15fps)으로 분석해 같은 판정 기준이 맞게 합니다.
  private static let interval = 1.0 / 15
  // 긴 변을 이 크기로 줄여 분석합니다. 실시간 카메라(1280x720)와 같은 크기이고, 4K 영상도 같은 시간에 처리합니다.
  private static let longestSide = 1280.0

  private let queue = DispatchQueue(label: "formcheck.video-pose", qos: .userInitiated)
  private let lock = NSLock()
  private var cancelled = false
  private var running = false
  private let context = CIContext()

  func cancel() {
    lock.lock()
    cancelled = true
    lock.unlock()
  }

  private var isCancelled: Bool {
    lock.lock()
    defer { lock.unlock() }
    return cancelled
  }

  func analyze(path: String, progress: @escaping (Double) -> Void, promise: Promise) {
    lock.lock()
    if running {
      lock.unlock()
      promise.reject("BUSY", "다른 영상을 분석하는 중입니다.")
      return
    }
    running = true
    cancelled = false
    lock.unlock()

    PoseModel.ensureDownloaded { [weak self] model in
      guard let self else { return }
      self.queue.async {
        var succeeded = false
        defer {
          // 실패하면 복사본을 지웁니다. 성공하면 결과 화면이 구간 재생에 쓰고 나갈 때 지웁니다.
          if !succeeded { PickedVideos.remove(path) }
          self.lock.lock()
          self.running = false
          self.lock.unlock()
        }
        switch model {
        case .failure:
          promise.reject("MODEL", "자세 인식 모델을 내려받지 못했습니다. 인터넷 연결을 확인해 주세요.")
        case .success(let modelPath):
          do {
            let result = try self.read(path: path, modelPath: modelPath, progress: progress)
            succeeded = true
            promise.resolve(result)
          } catch let error as VideoReadError {
            promise.reject(error.code, error.message)
          } catch {
            promise.reject("READ_FAILED", "영상을 읽지 못했습니다. 다른 영상을 골라 주세요.")
          }
        }
      }
    }
  }

  private func read(path: String, modelPath: String, progress: (Double) -> Void) throws -> [String: Any] {
    let asset = AVURLAsset(url: URL(fileURLWithPath: path))
    guard let track = asset.tracks(withMediaType: .video).first else {
      throw VideoReadError(code: "NO_VIDEO", message: "영상이 들어 있지 않은 파일입니다.")
    }
    let duration = CMTimeGetSeconds(asset.duration)
    guard duration.isFinite, duration >= Self.shortestSeconds else {
      throw VideoReadError(code: "TOO_SHORT", message: "1초보다 긴 영상을 골라 주세요.")
    }
    guard duration <= Self.longestSeconds else {
      throw VideoReadError(code: "TOO_LONG", message: "3분 이하로 자른 영상을 골라 주세요. 사진 앱의 편집에서 자를 수 있어요.")
    }

    // 휴대폰으로 세로로 찍은 영상은 가로로 저장되고 회전 정보만 붙어 있어, 먼저 바로 세웁니다.
    let orientation = Self.orientation(of: track.preferredTransform)
    let natural = track.naturalSize
    let rotated = [.left, .right, .leftMirrored, .rightMirrored].contains(orientation)
    let upright = rotated ? CGSize(width: natural.height, height: natural.width) : natural
    let scale = min(1, Self.longestSide / max(upright.width, upright.height))
    // 픽셀 버퍼 크기는 짝수로 맞춥니다.
    let width = Int(upright.width * scale / 2) * 2
    let height = Int(upright.height * scale / 2) * 2
    guard width > 0, height > 0 else {
      throw VideoReadError(code: "NO_VIDEO", message: "영상 크기를 읽지 못했습니다.")
    }

    let reader = try AVAssetReader(asset: asset)
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    ])
    output.alwaysCopiesSampleData = false
    reader.add(output)
    guard reader.startReading() else {
      throw VideoReadError(code: "READ_FAILED", message: "영상을 읽지 못했습니다. 다른 영상을 골라 주세요.")
    }
    defer { reader.cancelReading() }

    let landmarker = try Self.makeLandmarker(modelPath: modelPath)
    let pool = try Self.makePool(width: width, height: height)
    var frames: [[String: Any]] = []
    var lastTime = -Double.infinity
    var lastMilliseconds = -1
    var lastProgress = 0.0

    while let sample = output.copyNextSampleBuffer() {
      if isCancelled { throw VideoReadError(code: "CANCELLED", message: "분석을 멈췄습니다.") }
      let time = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sample))
      // 간격보다 촘촘한 프레임은 건너뜁니다. 영상 앞뒤가 잘려 시각이 0이 아닐 수도 있어 그대로 씁니다.
      guard time.isFinite, time - lastTime >= Self.interval * 0.9 else { continue }
      let milliseconds = Int(time * 1000)
      // MediaPipe 영상 모드는 프레임 시각(ms)이 계속 늘어나야 합니다.
      guard milliseconds > lastMilliseconds, let source = CMSampleBufferGetImageBuffer(sample) else { continue }
      lastTime = time
      lastMilliseconds = milliseconds
      try autoreleasepool {
        let buffer = try render(source, orientation: orientation, scale: scale, pool: pool)
        let result = try landmarker.detect(videoFrame: try MPImage(pixelBuffer: buffer), timestampInMilliseconds: milliseconds)
        // 관절 하나를 [x, y, z, visibility]로 보냅니다. 카메라 모듈과 같은 형식입니다.
        let poses = result.landmarks.map { pose in
          pose.map { [Double($0.x), Double($0.y), Double($0.z), $0.visibility?.doubleValue ?? 0] }
        }
        frames.append(["timestamp": time, "poses": poses])
      }
      // 진행률은 0.02(2%)마다 한 번만 알려 화면 갱신을 줄입니다.
      let ratio = min(1, max(0, time / duration))
      if ratio - lastProgress >= 0.02 {
        lastProgress = ratio
        progress(ratio)
      }
    }
    if reader.status == .failed {
      throw VideoReadError(code: "READ_FAILED", message: "영상을 끝까지 읽지 못했습니다. 다른 영상을 골라 주세요.")
    }
    progress(1)
    return ["width": width, "height": height, "duration": duration, "frames": frames]
  }

  // 회전 정보를 적용하고 크기를 줄인 프레임을 새 버퍼에 그립니다.
  private func render(_ source: CVPixelBuffer, orientation: CGImagePropertyOrientation, scale: Double, pool: CVPixelBufferPool) throws -> CVPixelBuffer {
    var image = CIImage(cvPixelBuffer: source).oriented(orientation)
    image = image.transformed(by: CGAffineTransform(translationX: -image.extent.minX, y: -image.extent.minY))
    if scale < 1 { image = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale)) }
    var output: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &output)
    guard let output else { throw VideoReadError(code: "READ_FAILED", message: "영상을 처리할 메모리가 부족합니다.") }
    context.render(image, to: output)
    return output
  }

  private static func makeLandmarker(modelPath: String) throws -> PoseLandmarker {
    let options = PoseLandmarkerOptions()
    options.baseOptions.modelAssetPath = modelPath
    options.runningMode = .video
    // 실시간 카메라와 같은 값입니다. 두 명까지 찾아 여러 사람이 잡힌 프레임을 가려냅니다.
    options.numPoses = 2
    options.minPoseDetectionConfidence = 0.5
    options.minPosePresenceConfidence = 0.5
    options.minTrackingConfidence = 0.5
    return try PoseLandmarker(options: options)
  }

  private static func makePool(width: Int, height: Int) throws -> CVPixelBufferPool {
    let attributes: [String: Any] = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: width,
      kCVPixelBufferHeightKey as String: height,
      kCVPixelBufferIOSurfacePropertiesKey as String: [:],
    ]
    var pool: CVPixelBufferPool?
    CVPixelBufferPoolCreate(nil, nil, attributes as CFDictionary, &pool)
    guard let pool else { throw VideoReadError(code: "READ_FAILED", message: "영상을 처리할 메모리가 부족합니다.") }
    return pool
  }

  // 영상 트랙의 회전 행렬을 사진 방향 값으로 바꿉니다. 아이폰으로 세로로 찍으면 (0, 1, -1, 0)입니다.
  static func orientation(of transform: CGAffineTransform) -> CGImagePropertyOrientation {
    switch (transform.a.rounded(), transform.b.rounded(), transform.c.rounded(), transform.d.rounded()) {
    case (0, 1, -1, 0): return .right
    case (0, -1, 1, 0): return .left
    case (-1, 0, 0, -1): return .down
    case (-1, 0, 0, 1): return .upMirrored
    case (1, 0, 0, -1): return .downMirrored
    case (0, 1, 1, 0): return .leftMirrored
    case (0, -1, -1, 0): return .rightMirrored
    default: return .up
    }
  }
}

// 화면에 그대로 보여 줄 수 있는 실패 이유입니다.
struct VideoReadError: Error {
  let code: String
  let message: String
}
