import AVFoundation
import Foundation

// 운동 영상을 저장할지 사용자가 고를 때까지 앱의 임시 폴더에 보관합니다.
// 임시 폴더는 백업되지 않고 앱 밖에서 볼 수 없습니다. 고르지 않은 영상이 남지 않도록 앱을 켤 때도 비웁니다.
final class RecordingStore {
  static let shared = RecordingStore()

  struct Clip {
    let url: URL
    let set: Int
    // 영상 첫 프레임의 카메라 시각(초)입니다. 관절 좌표(onPose의 timestamp)와 같은 시계라 판정 시각을 영상 시각으로 바꾸는 데 씁니다.
    let start: Double
  }

  private let folder = FileManager.default.temporaryDirectory.appendingPathComponent("workout-recordings", isDirectory: true)
  private let lock = NSLock()
  private var clips: [Clip] = []
  // 지울 때마다 늘어납니다. 지우기 전에 시작한 녹화가 나중에 끝나도 목록에 다시 들어오지 않게 합니다.
  private var generation = 0
  // 녹화 파일은 비동기로 마무리되므로, 목록을 읽기 전에 모두 끝나기를 기다립니다.
  private let finishing = DispatchGroup()

  func currentGeneration() -> Int {
    lock.lock()
    defer { lock.unlock() }
    return generation
  }

  func newFile() throws -> URL {
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder.appendingPathComponent("\(UUID().uuidString).mov")
  }

  func beginFinishing() { finishing.enter() }

  // url이 nil이면 남길 영상이 없는 녹화입니다.
  func endFinishing(_ clip: Clip?, generation started: Int) {
    lock.lock()
    if let clip {
      if started == generation { clips.append(clip) } else { try? FileManager.default.removeItem(at: clip.url) }
    }
    lock.unlock()
    finishing.leave()
  }

  func whenReady(_ action: @escaping ([Clip]) -> Void) {
    finishing.notify(queue: .global(qos: .userInitiated)) {
      self.lock.lock()
      let current = self.clips
      self.lock.unlock()
      action(current)
    }
  }

  // 다시 세는 세트의 영상만 지웁니다.
  func discard(set: Int) {
    whenReady { _ in
      self.lock.lock()
      let removed = self.clips.filter { $0.set == set }
      self.clips.removeAll { $0.set == set }
      self.lock.unlock()
      removed.forEach { try? FileManager.default.removeItem(at: $0.url) }
    }
  }

  // 기록 폴더로 옮긴 영상을 목록에서 뺍니다. 파일은 건드리지 않습니다.
  func forget(_ kept: [Clip]) {
    lock.lock()
    defer { lock.unlock() }
    clips.removeAll { clip in kept.contains { $0.url == clip.url } }
  }

  func clear() {
    lock.lock()
    defer { lock.unlock() }
    generation += 1
    clips.forEach { try? FileManager.default.removeItem(at: $0.url) }
    clips = []
  }

  // 앱을 켤 때 부릅니다. 지난번에 앱이 갑자기 꺼져 남은 파일까지 지웁니다.
  func removeLeftovers() {
    clear()
    try? FileManager.default.removeItem(at: folder)
  }

  static func bytes(of clips: [Clip]) -> Int {
    clips.reduce(0) { $0 + (((try? $1.url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize) ?? 0) }
  }
}

// 카메라 프레임에 관절 선과 반복 수를 그려 영상 파일 하나를 만듭니다. 소리는 녹음하지 않습니다.
// 관절은 프레임보다 조금 늦게 도착합니다. 프레임을 복사해 잠시 들고 있다가, 같은 시각의 관절이 오면 그려서 몸과 선이 어긋나지 않게 합니다.
// 모든 함수는 카메라 프레임 큐에서만 부릅니다.
final class WorkoutRecorder {
  let set: Int
  // 1분에 약 22MB입니다. 720p에서 자세를 알아보기에 충분하고 발열과 저장 공간 부담이 적은 값입니다.
  private static let bitsPerSecond = 3_000_000
  // 이보다 짧으면 시작하자마자 멈춘 것이라 남기지 않습니다.
  private static let minimumSeconds = 2.0
  // 남은 공간이 이보다 적으면 녹화하지 않아 기록 저장에 영향을 주지 않게 합니다.
  private static let requiredBytes: Int64 = 500 * 1024 * 1024
  // 관절을 기다리는 최대 시간(초)입니다. 넘으면 가장 가까운 관절로 그리거나 영상만 남겨, 쌓인 프레임이 메모리를 채우지 않게 합니다.
  private static let maximumWait = 0.5
  // 프레임과 이만큼(초) 넘게 차이 나는 관절은 다른 자세이므로 그리지 않습니다.
  private static let maximumOffset = 0.25

  private let store: RecordingStore
  private let generation: Int
  private let writer: AVAssetWriter
  private let input: AVAssetWriterInput
  private let adaptor: AVAssetWriterInputPixelBufferAdaptor
  private var waiting: [(buffer: CVPixelBuffer, time: CMTime)] = []
  private var overlays: [RecordingOverlay] = []
  private let startTime: CMTime
  private var lastTime: CMTime

  // 공간이 부족하거나 파일을 만들 수 없으면 nil입니다. 이때도 운동 측정은 그대로 이어집니다.
  init?(firstFrame sample: CMSampleBuffer, set: Int, store: RecordingStore = .shared) {
    guard
      let image = CMSampleBufferGetImageBuffer(sample),
      Self.hasSpace(),
      let url = try? store.newFile(),
      let writer = try? AVAssetWriter(outputURL: url, fileType: .mov)
    else { return nil }
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.hevc,
      AVVideoWidthKey: CVPixelBufferGetWidth(image),
      AVVideoHeightKey: CVPixelBufferGetHeight(image),
      AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: Self.bitsPerSecond],
    ])
    input.expectsMediaDataInRealTime = true
    guard writer.canAdd(input) else { return nil }
    writer.add(input)
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: CVPixelBufferGetWidth(image),
      kCVPixelBufferHeightKey as String: CVPixelBufferGetHeight(image),
      kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
    ])
    guard writer.startWriting() else {
      try? FileManager.default.removeItem(at: url)
      return nil
    }
    let time = CMSampleBufferGetPresentationTimeStamp(sample)
    writer.startSession(atSourceTime: time)
    self.set = set
    self.store = store
    self.generation = store.currentGeneration()
    self.writer = writer
    self.input = input
    self.adaptor = adaptor
    startTime = time
    lastTime = time
  }

  private static func hasSpace() -> Bool {
    let values = try? FileManager.default.temporaryDirectory.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
    guard let free = values?.volumeAvailableCapacityForImportantUsage else { return true }
    return free > requiredBytes
  }

  func append(_ sample: CMSampleBuffer) {
    guard writer.status == .writing, let image = CMSampleBufferGetImageBuffer(sample), let copy = copy(image) else { return }
    waiting.append((copy, CMSampleBufferGetPresentationTimeStamp(sample)))
    writeReadyFrames()
  }

  func add(_ overlay: RecordingOverlay) {
    overlays.append(overlay)
    writeReadyFrames()
  }

  // 원본 프레임은 관절 인식이 함께 읽고 있으므로 그 위에 그리지 않고 복사본을 씁니다.
  private func copy(_ source: CVPixelBuffer) -> CVPixelBuffer? {
    var target: CVPixelBuffer?
    guard let pool = adaptor.pixelBufferPool,
      CVPixelBufferPoolCreatePixelBuffer(nil, pool, &target) == kCVReturnSuccess, let target,
      CVPixelBufferGetHeight(target) == CVPixelBufferGetHeight(source)
    else { return nil }
    CVPixelBufferLockBaseAddress(source, .readOnly)
    CVPixelBufferLockBaseAddress(target, [])
    defer {
      CVPixelBufferUnlockBaseAddress(target, [])
      CVPixelBufferUnlockBaseAddress(source, .readOnly)
    }
    guard let from = CVPixelBufferGetBaseAddress(source), let to = CVPixelBufferGetBaseAddress(target) else { return nil }
    let fromRow = CVPixelBufferGetBytesPerRow(source)
    let toRow = CVPixelBufferGetBytesPerRow(target)
    for row in 0..<CVPixelBufferGetHeight(source) {
      memcpy(to + row * toRow, from + row * fromRow, min(fromRow, toRow))
    }
    return target
  }

  private func writeReadyFrames(all: Bool = false) {
    while let frame = waiting.first {
      let time = CMTimeGetSeconds(frame.time)
      // 관절 시각은 밀리초에서 잘려 있어 1ms 차이는 같은 프레임으로 봅니다.
      let matched = (overlays.last?.time ?? -.infinity) >= time - 0.001
      let newest = CMTimeGetSeconds(waiting[waiting.count - 1].time)
      guard all || matched || newest - time > Self.maximumWait else { return }
      waiting.removeFirst()
      write(frame.buffer, at: frame.time)
      overlays.removeAll { $0.time < time - Self.maximumOffset }
    }
  }

  // 인코더가 밀리면 그 프레임만 건너뜁니다. 기다리면 관절 인식까지 늦어지기 때문입니다.
  private func write(_ buffer: CVPixelBuffer, at time: CMTime) {
    guard writer.status == .writing, input.isReadyForMoreMediaData else { return }
    let seconds = CMTimeGetSeconds(time)
    let nearest = overlays.min { abs($0.time - seconds) < abs($1.time - seconds) }
    if let nearest, abs(nearest.time - seconds) <= Self.maximumOffset { nearest.draw(on: buffer) }
    if adaptor.append(buffer, withPresentationTime: time) { lastTime = time }
  }

  func finish() {
    writeReadyFrames(all: true)
    let url = writer.outputURL
    let long = CMTimeGetSeconds(CMTimeSubtract(lastTime, startTime)) >= Self.minimumSeconds
    store.beginFinishing()
    guard writer.status == .writing, long else {
      if writer.status == .writing { writer.cancelWriting() }
      try? FileManager.default.removeItem(at: url)
      store.endFinishing(nil, generation: generation)
      return
    }
    input.markAsFinished()
    let start = CMTimeGetSeconds(startTime)
    writer.finishWriting { [writer, store, set, generation] in
      let completed = writer.status == .completed
      if !completed { try? FileManager.default.removeItem(at: url) }
      store.endFinishing(completed ? .init(url: url, set: set, start: start) : nil, generation: generation)
    }
  }
}
