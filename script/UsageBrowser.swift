import AppKit
import WebKit

// Separate from the local app page. Only the provider web view owns its login.
@MainActor
final class UsageBrowser: NSObject, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
  private let pages = [
    "claudeAgent": "https://claude.ai/settings/usage",
    "acpRegistry_devin": "https://app.devin.ai/settings/usage",
    "antigravity": "https://one.google.com/ai/activity",
  ]
  private var views: [String: WKWebView] = [:]
  private var windows: [String: NSWindow] = [:]
  private var attempts: [String: Int] = [:]
  private var timer: Timer?
  weak var parent: WKWebView?
  private let directory = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(
    ".cloudcloud/usage")
  private let parser =
    (try? String(
      contentsOf: Bundle.main.resourceURL!.appendingPathComponent("boat/dashboard.js"),
      encoding: .utf8)) ?? ""
  private func file(_ key: String) -> URL { directory.appendingPathComponent(key + ".json") }
  func start(_ web: WKWebView) {
    parent = web
    web.configuration.userContentController.add(self, name: "usageLogin")
    timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
      Task { @MainActor in self?.tick() }
    }
    tick()
  }
  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage
  ) {
    guard message.frameInfo.isMainFrame, message.webView === parent,
      message.frameInfo.request.url?.absoluteString == "http://127.0.0.1:4329/",
      let action = message.body as? String
    else { return }
    let key = action.hasPrefix("disconnect:") ? String(action.dropFirst(11)) : action
    guard pages[key] != nil else { return }
    if action.hasPrefix("disconnect:") {
      windows[key]?.close()
      attempts[key] = nil
      views.removeValue(forKey: key)?.stopLoading()
      UserDefaults.standard.removeObject(forKey: "usage.sync." + key)
      try? FileManager.default.removeItem(at: file(key))
      parent?.evaluateJavaScript("window.refreshUsage?.()")
      return
    }
    let view = browser(key)
    if windows[key] == nil {
      let window = NSWindow(
        contentRect: NSRect(x: 0, y: 0, width: 980, height: 750),
        styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered,
        defer: false)
      window.isReleasedWhenClosed = false
      window.title = "Connect usage · Open Usage after signing in"
      let go = NSButton(
        title: "Open usage after sign-in", target: self, action: #selector(openUsage(_:)))
      go.identifier = NSUserInterfaceItemIdentifier(key)
      let bar = NSStackView(views: [
        NSTextField(labelWithString: "Sync usage every five minutes on this Mac."), NSView(), go,
      ])
      bar.edgeInsets = NSEdgeInsets(top: 8, left: 16, bottom: 8, right: 16)
      let content = NSStackView(views: [bar, view])
      content.orientation = .vertical
      content.alignment = .width
      content.spacing = 0
      content.frame = window.contentView!.bounds
      window.contentView = content
      window.delegate = self
      window.center()
      windows[key] = window
    }
    windows[key]?.makeKeyAndOrderFront(nil)
    load(key)
  }
  @objc private func openUsage(_ sender: NSButton) {
    if let key = sender.identifier?.rawValue, pages[key] != nil { load(key) }
  }
  func windowWillClose(_ notification: Notification) {
    guard let window = notification.object as? NSWindow,
      let key = windows.first(where: { $0.value === window })?.key
    else { return }
    windows[key] = nil
    attempts[key] = nil
    window.contentView = nil
    views.removeValue(forKey: key)?.stopLoading()
  }
  private func browser(_ key: String) -> WKWebView {
    if let view = views[key] { return view }
    let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 980, height: 750))
    view.navigationDelegate = self
    views[key] = view
    return view
  }
  private func load(_ key: String) {
    attempts[key] = 0
    browser(key).load(
      URLRequest(
        url: URL(string: pages[key]!)!, cachePolicy: .reloadIgnoringLocalCacheData,
        timeoutInterval: 40))
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    guard let url = action.request.url, url.scheme == "https", url.host != nil else {
      decisionHandler(.cancel)
      return
    }
    if action.targetFrame?.isMainFrame == true,
      let key = views.first(where: { $0.value === webView })?.key
    {
      windows[key]?.title = "Usage · " + (url.host ?? "")
    }
    decisionHandler(.allow)
  }
  private var next = [String: Date]()
  private func tick() {
    for key in pages.keys {
      let active = windows[key] != nil
      if !active && attempts[key] == nil {
        guard UserDefaults.standard.bool(forKey: "usage.sync." + key),
          next[key, default: .distantPast] <= Date()
        else { continue }
        next[key] = Date().addingTimeInterval(300)
        load(key)
        continue
      }
      guard let view = views[key] else { continue }
      attempts[key, default: 0] += 1
      if !active && attempts[key, default: 0] > 24 {
        attempts[key] = nil
        views.removeValue(forKey: key)?.stopLoading()
        continue
      }
      guard !view.isLoading, view.url?.host == URL(string: pages[key]!)?.host else { continue }
      let script =
        parser + "\nJSON.parse(JSON.stringify(dashboardReading('" + key
        + "', location.href, document.body?.innerText)))"
      view.evaluateJavaScript(script, in: nil, in: .defaultClient) {
        [weak self, weak view] result in
        guard let self, let view, self.views[key] === view,
          case .success(let value) = result, var reading = value as? [String: Any],
          reading["credits"] is NSNumber
        else { return }
        let date = ISO8601DateFormatter().string(from: Date())
        reading["date"] = date
        reading["source"] = "Browser"
        if !active, let old = try? Data(contentsOf: self.file(key)),
          let previous = try? JSONSerialization.jsonObject(with: old) as? [String: Any],
          previous["plan"] as? String != reading["plan"] as? String
        {
          return
        }
        do {
          try FileManager.default.createDirectory(
            at: self.directory, withIntermediateDirectories: true,
            attributes: [.posixPermissions: 0o700])
          try JSONSerialization.data(withJSONObject: reading).write(
            to: self.file(key), options: .atomic)
        } catch { return }
        UserDefaults.standard.set(true, forKey: "usage.sync." + key)
        self.next[key] = Date().addingTimeInterval(300)
        self.attempts[key] = nil
        if active {
          self.windows[key]?.title = "Usage connected · " + (view.url?.host ?? "")
          self.windows[key]?.close()
        }
        self.views[key] = nil
        self.parent?.evaluateJavaScript(
          "if(document.getElementById('usagePanel')?.open) window.refreshUsage?.()")
      }
    }
  }
}
