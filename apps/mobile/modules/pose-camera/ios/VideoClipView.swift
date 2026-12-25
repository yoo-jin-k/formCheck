import AVFoundation
import ExpoModulesCore

// 앨범에서 고른 영상(분석 직후의 임시 복사본 또는 기록에 저장한 복사본)의 한 구간을 소리 없이 반복 재생합니다. 반복(회차)을 누르면 그 구간만 다시 보여 줍니다.
// 회전 정보는 AVPlayerLayer가 적용하므로 세로로 찍은 영상도 바로 선 채로 보입니다.
final class VideoClipView: ExpoView {
  private let player = AVQueuePlayer()
  private let playerLayer = AVPlayerLayer()
  private var looper: AVPlayerLooper?
  private var asset: AVURLAsset?

  // 분석이 끝난 임시 복사본이나 기록 폴더에 저장한 영상의 경로입니다. 두 폴더 밖의 경로는 열지 않습니다.
  var path: String? { didSet { if path != oldValue { reload() } } }
  // 반복 재생할 구간(초)입니다. end가 start보다 작거나 같으면 영상 전체를 반복합니다.
  var start: Double = 0 { didSet { if start != oldValue { reload() } } }
  var end: Double = 0 { didSet { if end != oldValue { reload() } } }
  var playing: Bool = true { didSet { applyPlaying() } }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    player.isMuted = true
    // 다른 앱의 음악을 끊지 않습니다.
    player.preventsDisplaySleepDuringVideoPlayback = false
    playerLayer.player = player
    playerLayer.videoGravity = .resizeAspect
    layer.addSublayer(playerLayer)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    playerLayer.frame = bounds
  }

  private func reload() {
    looper?.disableLooping()
    looper = nil
    player.removeAllItems()
    guard let path, PickedVideos.contains(path) || VideoLibrary.contains(path) else { return }
    if asset?.url.path != path { asset = AVURLAsset(url: URL(fileURLWithPath: path)) }
    guard let asset else { return }
    let item = AVPlayerItem(asset: asset)
    let range: CMTimeRange
    if end > start {
      range = CMTimeRange(
        start: CMTime(seconds: max(0, start), preferredTimescale: 600),
        end: CMTime(seconds: end, preferredTimescale: 600)
      )
    } else {
      range = CMTimeRange(start: .zero, duration: .positiveInfinity)
    }
    looper = AVPlayerLooper(player: player, templateItem: item, timeRange: range)
    applyPlaying()
  }

  private func applyPlaying() {
    if playing { player.play() } else { player.pause() }
  }

  deinit {
    looper?.disableLooping()
    player.pause()
  }
}
