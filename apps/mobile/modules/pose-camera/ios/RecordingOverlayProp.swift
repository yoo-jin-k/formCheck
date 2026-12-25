import ExpoModulesCore

// JS가 보내는 관절 선과 반복 수의 형식입니다. 그리기 코드는 다른 모듈에 의존하지 않도록 변환만 여기서 합니다.
struct RecordingOverlayProp: Record {
  @Field var time: Double = 0
  @Field var lines: [Double] = []
  @Field var points: [Double] = []
  @Field var dimmed: Bool = false
  @Field var label: String = ""

  var overlay: RecordingOverlay {
    RecordingOverlay(time: time, lines: lines, points: points, dimmed: dimmed, label: label)
  }
}
