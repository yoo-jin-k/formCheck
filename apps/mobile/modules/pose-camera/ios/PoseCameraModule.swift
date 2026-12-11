import AVFoundation
import ExpoModulesCore

// 앱 화면(JS)에 카메라 권한 요청과 관절 인식 카메라 뷰를 제공합니다.
public class PoseCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PoseCamera")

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

    View(PoseCameraView.self) {
      // onPose: 프레임마다 인식한 관절 좌표, onStatus: 모델 준비와 오류 상태입니다.
      Events("onPose", "onStatus")

      Prop("facing") { (view: PoseCameraView, facing: String) in
        view.setFacing(facing == "back" ? .back : .front)
      }

      Prop("active") { (view: PoseCameraView, active: Bool) in
        view.setActive(active)
      }
    }
  }
}
