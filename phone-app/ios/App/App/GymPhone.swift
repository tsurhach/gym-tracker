import AuthenticationServices
import Capacitor
import HealthKit
import UIKit
import UserNotifications

// What the page cannot do by itself. Called from phone-app/native/*.js and replace/js/passkey.js.
@objc(GymPhone)
class GymPhone: CAPPlugin, CAPBridgedPlugin {
    let identifier = "GymPhone"
    let jsName = "GymPhone"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "quietNotices", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "loadData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buzz", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "askHealth", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveWorkout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "passkeyRegister", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "passkeyAssert", returnType: CAPPluginReturnPromise)
    ]

    // MARK: Saved data
    // Library/Application Support/data.json: kept by iPhone and part of its backup. previous.json is the copy as it
    // was when the app was last opened. One queue, so two writes never cross.
    private let disk = DispatchQueue(label: "gym.data")

    private func file(_ name: String) throws -> URL {
        try FileManager.default
            .url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent(name)
    }

    // A missing file is nil; a file that is there but cannot be read is an error.
    private func text(_ name: String) throws -> String? {
        let url = try file(name)
        guard FileManager.default.fileExists(atPath: url.path) else { return nil }
        return String(decoding: try Data(contentsOf: url), as: UTF8.self)
    }

    @objc func loadData(_ call: CAPPluginCall) {
        disk.async {
            do {
                var out = JSObject()
                if let main = try self.text("data.json") { out["main"] = main }
                if let previous = try? self.text("previous.json") { out["previous"] = previous }
                call.resolve(out)
            } catch {
                call.reject("read failed", "READ", error)
            }
        }
    }

    @objc func saveData(_ call: CAPPluginCall) {
        guard let text = call.getString("text") else { return call.reject("text missing") }
        let before = call.getString("before") ?? ""
        // A few seconds more if the phone is being locked right now.
        var task = UIBackgroundTaskIdentifier.invalid
        let done = { DispatchQueue.main.async { UIApplication.shared.endBackgroundTask(task) } }
        DispatchQueue.main.async {
            task = UIApplication.shared.beginBackgroundTask(expirationHandler: { UIApplication.shared.endBackgroundTask(task) })
            self.disk.async {
                defer { done() }
                do {
                    let main = try self.file("data.json")
                    if before != "", FileManager.default.fileExists(atPath: main.path) {
                        let old = try Data(contentsOf: main)
                        let name = before == "rescue" ? "rescue-\(Int(Date().timeIntervalSince1970)).json" : "previous.json"
                        try old.write(to: try self.file(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                    }
                    try Data(text.utf8).write(to: main, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                    call.resolve()
                } catch {
                    call.reject("write failed", "WRITE", error)
                }
            }
        }
    }

    // Simulator self-test only: nobody is there to tap Allow, so ask for silent notifications, which iPhone grants
    // without a question. Does nothing in a store build.
    @objc func quietNotices(_ call: CAPPluginCall) {
        #if DEBUG
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .provisional]) { ok, _ in call.resolve(["ok": ok]) }
        #else
        call.reject("self-test only")
        #endif
    }

    // MARK: Screen and buzz
    @objc func keepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    @objc func buzz(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            call.resolve()
        }
    }

    // MARK: Apple Health (write only)
    private let health = HKHealthStore()

    @objc func askHealth(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.resolve(["allowed": false]) }
        let kind = HKObjectType.workoutType()
        health.requestAuthorization(toShare: [kind], read: []) { _, error in
            if let error { return call.reject("health", "HEALTH", error) }
            call.resolve(["allowed": self.health.authorizationStatus(for: kind) == .sharingAuthorized])
        }
    }

    @objc func saveWorkout(_ call: CAPPluginCall) {
        guard let start = call.getDouble("start"), let end = call.getDouble("end"), end > start else {
            return call.reject("times missing")
        }
        var notes: [String: Any] = [:]
        if let id = call.getString("id") { notes[HKMetadataKeyExternalUUID] = id }
        if let name = call.getString("name"), !name.isEmpty { notes[HKMetadataKeyWorkoutBrandName] = name }
        let setup = HKWorkoutConfiguration()
        setup.activityType = .traditionalStrengthTraining
        setup.locationType = .indoor
        let builder = HKWorkoutBuilder(healthStore: health, configuration: setup, device: .local())
        Task {
            do {
                try await builder.beginCollection(at: Date(timeIntervalSince1970: start / 1000))
                if !notes.isEmpty { try await builder.addMetadata(notes) }
                try await builder.endCollection(at: Date(timeIntervalSince1970: end / 1000))
                _ = try await builder.finishWorkout()
                call.resolve()
            } catch {
                call.reject("health", "HEALTH", error)
            }
        }
    }

    // MARK: Face ID sign-in (passkeys)
    // Works only once the website lists this app (phone-app/README.md, switch day).
    private var signIn: SignIn?

    @objc func passkeyRegister(_ call: CAPPluginCall) {
        guard let site = call.getString("site"), let challenge = data(call, "challenge"),
              let user = data(call, "userId"), let name = call.getString("name") else { return call.reject("missing") }
        let request = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: site)
            .createCredentialRegistrationRequest(challenge: challenge, name: name, userID: user)
        request.userVerificationPreference = .required
        if #available(iOS 18.0, *), let salt = data(call, "salt") {
            request.prf = .inputValues(.init(saltInput1: salt))
        }
        run(request, call)
    }

    @objc func passkeyAssert(_ call: CAPPluginCall) {
        guard let site = call.getString("site"), let challenge = data(call, "challenge") else { return call.reject("missing") }
        let request = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: site)
            .createCredentialAssertionRequest(challenge: challenge)
        request.userVerificationPreference = .required
        if let id = data(call, "credentialId") {
            request.allowedCredentials = [ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: id)]
        }
        if #available(iOS 18.0, *), let salt = data(call, "salt") {
            request.prf = .inputValues(.init(saltInput1: salt))
        }
        run(request, call)
    }

    private func data(_ call: CAPPluginCall, _ key: String) -> Data? {
        call.getString(key).flatMap { Data(base64url: $0) }
    }

    private func run(_ request: ASAuthorizationRequest, _ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let window = self.bridge?.viewController?.view.window else { return call.reject("no window") }
            let job = SignIn(window: window) { result in
                self.signIn = nil
                switch result {
                case .success(let answer): call.resolve(answer)
                case .failure(let error):
                    let closed = (error as? ASAuthorizationError)?.code == .canceled
                    call.reject(error.localizedDescription, closed ? "CANCELED" : "PASSKEY", error)
                }
            }
            self.signIn = job
            job.start(request)
        }
    }
}

// One sign-in window and its answer, in the words js/sync.js expects.
private class SignIn: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    private let window: UIWindow
    private let done: (Result<JSObject, Error>) -> Void

    init(window: UIWindow, done: @escaping (Result<JSObject, Error>) -> Void) {
        self.window = window
        self.done = done
    }

    func start(_ request: ASAuthorizationRequest) {
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        controller.performRequests()
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor { window }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        done(.failure(error))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        var out = JSObject()
        if let made = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration {
            out["credentialId"] = made.credentialID.base64url
            out["clientDataJSON"] = made.rawClientDataJSON.base64url
            out["attestation"] = (made.rawAttestationObject ?? Data()).base64url
            if #available(iOS 18.0, *), let key = made.prf?.first { out["prf"] = key.withUnsafeBytes { Data($0) }.base64url }
        } else if let used = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
            out["credentialId"] = used.credentialID.base64url
            out["clientDataJSON"] = used.rawClientDataJSON.base64url
            out["authenticatorData"] = used.rawAuthenticatorData.base64url
            out["signature"] = used.signature.base64url
            out["userHandle"] = used.userID.base64url
            if #available(iOS 18.0, *), let key = used.prf?.first { out["prf"] = key.withUnsafeBytes { Data($0) }.base64url }
        }
        done(.success(out))
    }
}

private extension Data {
    init?(base64url text: String) {
        var s = text.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while s.count % 4 != 0 { s += "=" }
        self.init(base64Encoded: s)
    }
    var base64url: String {
        base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}
