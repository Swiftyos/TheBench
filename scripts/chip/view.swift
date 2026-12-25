// Opens one page in a Mac web view that nobody sees, and leaves it open until it's stopped.
import WebKit
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); c.preferences.inactiveSchedulingPolicy = .none
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: 300, height: 200), configuration: c); v.load(URLRequest(url: URL(string: CommandLine.arguments[1])!))
app.run()
