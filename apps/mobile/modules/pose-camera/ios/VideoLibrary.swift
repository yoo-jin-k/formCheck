import AVFoundation
import Foundation

// 사용자가 저장한 운동 영상을 기록별 폴더에 보관합니다. 앱을 지우면 함께 지워집니다.
// 실시간 운동 영상은 set-세트-순서.mov, 앨범에서 불러와 센 영상은 album.확장자 하나와
// 구간 다시 보기에 쓰는 album.json(반복 시각을 영상 시각으로 바꾸는 값, 각도)을 둡니다.
// 앨범 영상은 복사본이라 사용자가 사진 앱에서 원본을 지워도 기록에서 다시 볼 수 있습니다.
// 실시간 운동 영상 옆의 set-세트-순서.json에는 offset(초)을 둡니다. 그 세트 판정 시각에서 offset을 빼면 영상 안의 시각입니다.
// 이 값이 없던 때 저장한 영상은 offset이 nil이고, 구간 표시 없이 재생만 합니다.
enum VideoLibrary {
  struct Video {
    let name: String
    let set: Int
    let seconds: Double
    let bytes: Int
    let path: String
    let offset: Double?
    // 회전 정보를 적용해 바로 세운 뒤의 크기(픽셀)입니다. 읽지 못하면 0입니다.
    let width: Double
    let height: Double
  }

  // 세로로 찍은 영상은 회전 정보가 따로 있어, 적용한 뒤의 너비와 높이를 돌려줍니다.
  private static func uprightSize(_ asset: AVURLAsset) -> CGSize {
    guard let track = asset.tracks(withMediaType: .video).first else { return .zero }
    let size = track.naturalSize.applying(track.preferredTransform)
    return CGSize(width: abs(size.width), height: abs(size.height))
  }

  enum Failure: Error { case invalidName, notFound, invalidReview }

  // 아이폰 카메라와 사진 앱이 주는 영상 형식입니다.
  private static let videoExtensions: Set<String> = ["mov", "mp4", "m4v"]
  static let albumReviewName = "album.json"
  // 구간 정보 파일의 최대 크기입니다. 3분 영상의 각도(약 2700개)가 넉넉히 들어갑니다.
  private static let albumReviewLimit = 1_000_000

  private static func isVideo(_ name: String) -> Bool {
    videoExtensions.contains((name as NSString).pathExtension.lowercased())
  }

  private static var root: URL {
    FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("workout-videos", isDirectory: true)
  }

  // 기록 번호는 UUID만 받아, 다른 폴더를 가리키는 값이 들어오지 않게 합니다.
  private static func folder(_ record: String) throws -> URL {
    guard let id = UUID(uuidString: record) else { throw Failure.invalidName }
    return root.appendingPathComponent(id.uuidString.lowercased(), isDirectory: true)
  }

  static func file(_ record: String, _ name: String) throws -> URL {
    guard name == (name as NSString).lastPathComponent, isVideo(name) else { throw Failure.invalidName }
    let url = try folder(record).appendingPathComponent(name)
    guard FileManager.default.fileExists(atPath: url.path) else { throw Failure.notFound }
    return url
  }

  // 기록 폴더를 만듭니다. 영상은 크고 사적인 자료라 iCloud 백업에 자동으로 올리지 않습니다.
  private static func prepare(_ record: String) throws -> URL {
    let target = try folder(record)
    try FileManager.default.createDirectory(at: target, withIntermediateDirectories: true)
    var backup = root
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try backup.setResourceValues(values)
    return target
  }

  // 기록 폴더 안의 영상인지 확인합니다. 화면에서 받은 경로로 다른 파일을 열지 않게 합니다.
  static func contains(_ path: String) -> Bool {
    let url = URL(fileURLWithPath: path).standardizedFileURL
    let folder = url.deletingLastPathComponent()
    return isVideo(url.lastPathComponent)
      && UUID(uuidString: folder.lastPathComponent) != nil
      && folder.deletingLastPathComponent().path == root.standardizedFileURL.path
  }

  // 앨범에서 불러와 센 영상의 임시 복사본을 기록 폴더로 옮기고, 구간 정보(JSON 객체)를 함께 씁니다.
  // 하나라도 실패하면 영상을 임시 폴더로 되돌려 결과 화면에서 다시 저장할 수 있게 합니다.
  static func keepPicked(path: String, record: String, review: String) throws {
    guard PickedVideos.contains(path) else { throw Failure.invalidName }
    let data = Data(review.utf8)
    guard data.count <= albumReviewLimit,
          (try? JSONSerialization.jsonObject(with: data)) is [String: Any] else { throw Failure.invalidReview }
    let source = URL(fileURLWithPath: path)
    let ext = source.pathExtension.lowercased()
    guard videoExtensions.contains(ext) else { throw Failure.invalidName }
    let target = try prepare(record)
    let video = target.appendingPathComponent("album").appendingPathExtension(ext)
    // 같은 기록에 다시 저장하면(저장 버튼을 두 번 누름) 앞의 영상을 바꿉니다.
    for name in (try? FileManager.default.contentsOfDirectory(atPath: target.path)) ?? [] where name.hasPrefix("album.") {
      try? FileManager.default.removeItem(at: target.appendingPathComponent(name))
    }
    try FileManager.default.moveItem(at: source, to: video)
    do {
      try data.write(to: target.appendingPathComponent(albumReviewName), options: .atomic)
    } catch {
      try? FileManager.default.moveItem(at: video, to: source)
      throw error
    }
  }

  // 앨범 영상의 구간 정보입니다. 영상이 없거나 지웠으면 nil입니다.
  static func albumReview(_ record: String) throws -> String? {
    let target = try folder(record)
    let names = (try? FileManager.default.contentsOfDirectory(atPath: target.path)) ?? []
    guard names.contains(where: { $0.hasPrefix("album.") && isVideo($0) }) else { return nil }
    guard let data = try? Data(contentsOf: target.appendingPathComponent(albumReviewName)),
          data.count <= albumReviewLimit else { return nil }
    return String(data: data, encoding: .utf8)
  }

  // 임시 녹화를 기록 폴더로 옮깁니다. 하나라도 실패하면 모두 제자리로 돌려 다시 시도할 수 있게 합니다.
  static func keep(_ clips: [RecordingStore.Clip], record: String, origins: [String: Double] = [:]) throws {
    let target = try prepare(record)
    var moved: [(from: URL, to: URL)] = []
    var written: [URL] = []
    do {
      // 한 세트를 멈췄다 이어 찍으면 영상이 여럿이라 순서 번호를 붙입니다.
      for (index, clip) in clips.enumerated() {
        let base = String(format: "set-%02d-%03d", clip.set, index + 1)
        let destination = target.appendingPathComponent(base + ".mov")
        try FileManager.default.moveItem(at: clip.url, to: destination)
        moved.append((clip.url, destination))
        // 판정 시작 시각을 모르는 세트(측정 전에 끝남 등)는 구간 정보 없이 영상만 둡니다.
        if let origin = origins[String(clip.set)], origin.isFinite {
          let sidecar = target.appendingPathComponent(base + ".json")
          let data = try JSONSerialization.data(withJSONObject: ["version": 1, "offset": clip.start - origin])
          try data.write(to: sidecar, options: .atomic)
          written.append(sidecar)
        }
      }
    } catch {
      moved.forEach { try? FileManager.default.moveItem(at: $0.to, to: $0.from) }
      written.forEach { try? FileManager.default.removeItem(at: $0) }
      throw error
    }
  }

  // 실시간 운동 영상의 offset입니다. 파일이 없거나 형식이 다르면 nil입니다.
  private static func offset(of video: URL) -> Double? {
    let sidecar = video.deletingPathExtension().appendingPathExtension("json")
    guard let data = try? Data(contentsOf: sidecar), data.count < 1000,
          let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          object["version"] as? Int == 1,
          let value = object["offset"] as? Double, value.isFinite else { return nil }
    return value
  }

  static func list(_ record: String) throws -> [Video] {
    let target = try folder(record)
    let names = (try? FileManager.default.contentsOfDirectory(atPath: target.path)) ?? []
    // 앨범 영상(album.*)은 세트 번호가 없어 0입니다.
    return names.filter(isVideo).sorted().map { name in
      let url = target.appendingPathComponent(name)
      let asset = AVURLAsset(url: url)
      let size = uprightSize(asset)
      return Video(
        name: name,
        set: Int(name.split(separator: "-").dropFirst().first ?? "") ?? 0,
        seconds: CMTimeGetSeconds(asset.duration),
        bytes: (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0,
        path: url.path,
        offset: name.hasPrefix("set-") ? offset(of: url) : nil,
        width: size.width,
        height: size.height
      )
    }
  }

  static func delete(_ record: String, _ name: String) throws {
    let video = try file(record, name)
    try FileManager.default.removeItem(at: video)
    // 영상을 지우면 옆의 구간 정보(set-….json, album.json)도 쓸모가 없어 함께 지웁니다.
    try? FileManager.default.removeItem(at: video.deletingPathExtension().appendingPathExtension("json"))
  }
}
