import CoreGraphics
import CoreText
import CoreVideo
import Foundation

// 녹화 영상에 그릴 관절 선과 반복 수입니다. 좌표는 프레임 너비와 높이 기준 0~1이고 왼쪽 위가 원점입니다.
struct RecordingOverlay {
  // 이 관절을 찾은 카메라 프레임의 시각(초)입니다.
  var time: Double
  // 선 하나가 [x1, y1, x2, y2] 네 값입니다.
  var lines: [Double]
  // 관절 하나가 [x, y] 두 값입니다.
  var points: [Double]
  // 판정을 멈춘 동안에는 앱 화면처럼 흐리게 그립니다.
  var dimmed: Bool
  var label: String

  // BGRA 픽셀 위에 바로 그립니다. 크기는 720x1280 프레임에서 앱 화면과 비슷하게 보이는 값(픽셀)입니다.
  func draw(on buffer: CVPixelBuffer) {
    CVPixelBufferLockBaseAddress(buffer, [])
    defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
    let width = CVPixelBufferGetWidth(buffer)
    let height = CVPixelBufferGetHeight(buffer)
    guard let context = CGContext(
      data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height, bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
    ) else { return }
    // 기본 원점은 왼쪽 아래라서 관절 좌표와 같게 위아래를 뒤집습니다.
    context.translateBy(x: 0, y: CGFloat(height))
    context.scaleBy(x: 1, y: -1)
    drawSkeleton(context, size: CGSize(width: width, height: height))
    drawLabel(context)
  }

  private func drawSkeleton(_ context: CGContext, size: CGSize) {
    let color = CGColor(red: 1, green: 1, blue: 1, alpha: dimmed ? 0.35 : 1)
    func point(_ values: [Double], _ index: Int) -> CGPoint {
      CGPoint(x: values[index] * size.width, y: values[index + 1] * size.height)
    }
    context.setStrokeColor(color)
    context.setLineCap(.round)
    context.setLineWidth(7)
    for index in stride(from: 0, to: lines.count - 3, by: 4) {
      context.move(to: point(lines, index))
      context.addLine(to: point(lines, index + 2))
    }
    context.strokePath()
    context.setLineWidth(4)
    context.setFillColor(CGColor(red: 0.07, green: 0.07, blue: 0.07, alpha: 1))
    for index in stride(from: 0, to: points.count - 1, by: 2) {
      let center = point(points, index)
      context.addEllipse(in: CGRect(x: center.x - 8, y: center.y - 8, width: 16, height: 16))
    }
    context.drawPath(using: .fillStroke)
  }

  private func drawLabel(_ context: CGContext) {
    guard !label.isEmpty, let font = CTFontCreateUIFontForLanguage(.emphasizedSystem, 48, "ko" as CFString) else { return }
    let text = NSAttributedString(string: label, attributes: [
      NSAttributedString.Key(kCTFontAttributeName as String): font,
      NSAttributedString.Key(kCTForegroundColorAttributeName as String): CGColor(red: 1, green: 1, blue: 1, alpha: 1),
    ])
    let line = CTLineCreateWithAttributedString(text)
    var ascent: CGFloat = 0
    var descent: CGFloat = 0
    let width = CGFloat(CTLineGetTypographicBounds(line, &ascent, &descent, nil))
    let box = CGRect(x: 32, y: 32, width: width + 48, height: ascent + descent + 24)
    context.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 0.5))
    context.addPath(CGPath(roundedRect: box, cornerWidth: box.height / 2, cornerHeight: box.height / 2, transform: nil))
    context.fillPath()
    context.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
    context.textPosition = CGPoint(x: box.minX + 24, y: box.minY + 12 + ascent)
    CTLineDraw(line, context)
  }
}
