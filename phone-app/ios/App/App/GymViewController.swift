import Capacitor

// The one screen of the app: the web view, with our own phone features added.
class GymViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GymPhone())
    }
}
