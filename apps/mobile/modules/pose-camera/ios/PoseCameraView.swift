import AVFoundation
import ExpoModulesCore
import MediaPipeTasksVision

// 카메라 미리보기를 보여 주고, 프레임마다 기기 안에서 관절 좌표를 인식해 JS로 보냅니다.
// 좌표는 웹과 같은 MediaPipe 정규화 좌표(0~1, 영상 너비와 높이 기준)입니다.
// 전면 카메라는 미리보기와 같은 좌우 반전 영상으로 인식하므로, JS는 좌표를 그대로 화면에 그리면 됩니다.
final class PoseCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onPose = EventDispatcher()
  let onStatus = EventDispatcher()

  private let session = AVCaptureSession()
  private let previewLayer = AVCaptureVideoPreviewLayer()
  private let output = AVCaptureVideoDataOutput()
  // 카메라 설정과 시작, 중지는 메인 스레드를 막지 않도록 전용 큐에서 순서대로 처리합니다.
  private let sessionQueue = DispatchQueue(label: "formcheck.pose-camera.session")
  private let frameQueue = DispatchQueue(label: "formcheck.pose-camera.frames")
  private var facing: AVCaptureDevice.Position = .front
  private var active = false
  private var configured = false
  private var engine: PoseEngine?
  // 녹화 상태는 프레임 큐에서만 읽고 씁니다.
  private var recordingSet = 0
  private var recorder: WorkoutRecorder?
  // 공간 부족 등으로 녹화를 시작하지 못한 세트입니다. 프레임마다 다시 시도하지 않게 합니다.
  private var failedSet: Int?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
    previewLayer.session = session
    previewLayer.videoGravity = .resizeAspectFill
    layer.addSublayer(previewLayer)
    output.alwaysDiscardsLateVideoFrames = true
    // MediaPipe는 BGRA 픽셀 형식을 받습니다.
    output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    output.setSampleBufferDelegate(self, queue: frameQueue)
    loadEngine()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    // 화면 배치가 바뀔 때 영상만 늦게 따라와 관절 표시와 어긋나지 않도록 기본 애니메이션을 끕니다.
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    previewLayer.frame = bounds
    CATransaction.commit()
  }

  override func removeFromSuperview() {
    setActive(false)
    super.removeFromSuperview()
  }

  func setFacing(_ position: AVCaptureDevice.Position) {
    guard position != facing || !configured else { return }
    facing = position
    sessionQueue.async { self.configureSession() }
  }

  func setRecordingOverlay(_ overlay: RecordingOverlay) {
    frameQueue.async { self.recorder?.add(overlay) }
  }

  func setRecordingSet(_ set: Int) {
    frameQueue.async {
      guard set != self.recordingSet else { return }
      self.recordingSet = set
      self.failedSet = nil
      self.stopRecorder()
    }
  }

  private func stopRecorder() {
    recorder?.finish()
    recorder = nil
  }

  private func record(_ sampleBuffer: CMSampleBuffer) {
    guard recordingSet > 0, failedSet != recordingSet else { return }
    if recorder == nil {
      recorder = WorkoutRecorder(firstFrame: sampleBuffer, set: recordingSet)
      if recorder == nil { failedSet = recordingSet }
    }
    recorder?.append(sampleBuffer)
  }

  func setActive(_ value: Bool) {
    active = value
    // 카메라를 끄면 녹화도 바로 마무리해, 앱이 뒤로 가더라도 지금까지의 영상이 남게 합니다.
    if !value { frameQueue.async { self.stopRecorder() } }
    sessionQueue.async {
      if value {
        if !self.configured { self.configureSession() }
        if !self.session.isRunning { self.session.startRunning() }
      } else if self.session.isRunning {
        self.session.stopRunning()
      }
    }
  }

  // 모델은 처음 한 번 MediaPipe 공개 저장소에서 받아 캐시에 저장하고, 이후에는 저장한 파일을 씁니다.
  private func loadEngine() {
    sendStatus("loadingModel")
    PoseModel.ensureDownloaded { [weak self] result in
      guard let self else { return }
      switch result {
      case .success(let path):
        do {
          self.engine = try PoseEngine(modelPath: path) { [weak self] payload in
            DispatchQueue.main.async { self?.onPose(payload) }
          }
          self.sendStatus("ready")
        } catch {
          self.sendStatus("error", message: "자세 인식 모델을 준비하지 못했습니다. \(error.localizedDescription)", cause: "model")
        }
      case .failure:
        self.sendStatus("error", message: "자세 인식 모델을 내려받지 못했습니다. 인터넷 연결을 확인해 주세요.", cause: "model")
      }
    }
  }

  // 오류는 원인(camera, model)을 함께 보내 화면이 알맞은 해결 방법을 안내하게 합니다.
  private func sendStatus(_ state: String, message: String? = nil, cause: String? = nil) {
    DispatchQueue.main.async {
      var payload: [String: Any] = ["state": state]
      if let message { payload["message"] = message }
      if let cause { payload["cause"] = cause }
      self.onStatus(payload)
    }
  }

  // 선택한 방향의 카메라로 입력을 바꾸고, 세로 화면 기준으로 회전된 프레임을 받도록 맞춥니다.
  private func configureSession() {
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    session.sessionPreset = .hd1280x720
    session.inputs.forEach { session.removeInput($0) }
    guard
      let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: facing),
      let input = try? AVCaptureDeviceInput(device: device),
      session.canAddInput(input)
    else {
      sendStatus("error", message: "카메라를 열 수 없습니다.", cause: "camera")
      return
    }
    session.addInput(input)
    if !session.outputs.contains(output), session.canAddOutput(output) {
      session.addOutput(output)
    }
    if let connection = output.connection(with: .video) {
      if #available(iOS 17.0, *) {
        if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
      } else if connection.isVideoOrientationSupported {
        connection.videoOrientation = .portrait
      }
      if connection.isVideoMirroringSupported {
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = facing == .front
      }
    }
    configured = true
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    guard active else { return }
    engine?.process(sampleBuffer)
    record(sampleBuffer)
  }
}

// MediaPipe 실시간 인식을 감쌉니다. 이전 프레임을 처리하는 동안 들어온 프레임은 버려, 지연이 쌓이지 않게 합니다.
final class PoseEngine: NSObject, PoseLandmarkerLiveStreamDelegate {
  private var landmarker: PoseLandmarker?
  private let emit: ([String: Any]) -> Void
  private let lock = NSLock()
  // 분석 간격(ms)입니다. 초당 약 15번이면 반복을 세기에 충분하고, 모든 프레임을 분석할 때보다 발열이 적습니다.
  // 카메라 프레임 간격(약 33ms)의 두 배보다 조금 짧게 두어 한 프레임씩 건너뛰게 합니다.
  private let minimumInterval = 60
  private var busy = false
  private var lastTimestamp = -1
  private var sentAt: [Int: CFTimeInterval] = [:]
  private var frameSize = CGSize.zero

  init(modelPath: String, emit: @escaping ([String: Any]) -> Void) throws {
    self.emit = emit
    super.init()
    let options = PoseLandmarkerOptions()
    options.baseOptions.modelAssetPath = modelPath
    options.runningMode = .liveStream
    // 웹과 같이 두 명까지 찾아, 여러 사람이 잡힌 프레임을 판정에서 제외할 수 있게 합니다.
    options.numPoses = 2
    options.minPoseDetectionConfidence = 0.5
    options.minPosePresenceConfidence = 0.5
    options.minTrackingConfidence = 0.5
    options.poseLandmarkerLiveStreamDelegate = self
    landmarker = try PoseLandmarker(options: options)
  }

  func process(_ sampleBuffer: CMSampleBuffer) {
    // 간격이 짧은 프레임은 건너뜁니다. MediaPipe 실시간 모드에 필요한, 시각(ms)이 계속 증가하는 조건도 함께 지켜집니다.
    let time = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
    let timestamp = Int(CMTimeGetSeconds(time) * 1000)
    lock.lock()
    if busy || (lastTimestamp >= 0 && timestamp - lastTimestamp < minimumInterval) {
      lock.unlock()
      return
    }
    busy = true
    lastTimestamp = timestamp
    sentAt[timestamp] = CACurrentMediaTime()
    lock.unlock()
    if let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) {
      frameSize = CGSize(width: CVPixelBufferGetWidth(buffer), height: CVPixelBufferGetHeight(buffer))
    }
    do {
      let image = try MPImage(sampleBuffer: sampleBuffer, orientation: .up)
      try landmarker?.detectAsync(image: image, timestampInMilliseconds: timestamp)
    } catch {
      finish(timestamp)
    }
  }

  // 처리 중 표시를 풀고, 해당 프레임을 넘긴 시각을 돌려줘 추론 시간(ms)을 계산하게 합니다.
  @discardableResult
  private func finish(_ timestamp: Int) -> CFTimeInterval? {
    lock.lock()
    defer { lock.unlock() }
    busy = false
    return sentAt.removeValue(forKey: timestamp)
  }

  func poseLandmarker(
    _ poseLandmarker: PoseLandmarker,
    didFinishDetection result: PoseLandmarkerResult?,
    timestampInMilliseconds: Int,
    error: Error?
  ) {
    let started = finish(timestampInMilliseconds)
    guard let result else { return }
    // 관절 하나를 [x, y, z, visibility]로 보냅니다. 신뢰도가 없으면 0으로 두어 판정에서 제외되게 합니다.
    let poses = result.landmarks.map { pose in
      pose.map { point in
        [Double(point.x), Double(point.y), Double(point.z), point.visibility?.doubleValue ?? 0]
      }
    }
    var payload: [String: Any] = [
      "timestamp": Double(timestampInMilliseconds) / 1000,
      "width": Double(frameSize.width),
      "height": Double(frameSize.height),
      "poses": poses,
    ]
    if let started { payload["inferenceMs"] = (CACurrentMediaTime() - started) * 1000 }
    emit(payload)
  }
}

// 자세 인식 모델 파일을 내려받아 캐시 폴더에 보관합니다.
// 측면 자세와 헐렁한 옷에서 관절을 더 안정적으로 잡도록 lite 대신 full 모델을 씁니다.
// 휴대폰 성능에 여유가 있어 처리 시간이 조금 늘어도 실시간 판정 간격(0.125초) 안에 들어옵니다.
enum PoseModel {
  static let url = URL(string: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task")!

  static func ensureDownloaded(completion: @escaping (Result<String, Error>) -> Void) {
    let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    let file = folder.appendingPathComponent("pose_landmarker_full.task")
    if FileManager.default.fileExists(atPath: file.path) {
      completion(.success(file.path))
      return
    }
    URLSession.shared.downloadTask(with: url) { temporary, response, error in
      guard let temporary, (response as? HTTPURLResponse)?.statusCode == 200 else {
        completion(.failure(error ?? URLError(.badServerResponse)))
        return
      }
      do {
        try? FileManager.default.removeItem(at: file)
        try FileManager.default.moveItem(at: temporary, to: file)
        completion(.success(file.path))
      } catch {
        completion(.failure(error))
      }
    }.resume()
  }
}
