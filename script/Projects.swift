import SwiftUI
import WebKit

@main
struct ProjectsApp: App {
  @NSApplicationDelegateAdaptor(ProjectsDelegate.self) var delegate
  var body: some Scene {
    Window("Cloudcloud Projects", id: "projects") {
      ProjectsView().frame(minWidth: 720, minHeight: 520)
        .preferredColorScheme(.dark)
    }
    .defaultSize(width: 1320, height: 840)
  }
}

class ProjectsDelegate: NSObject, NSApplicationDelegate {
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func applicationWillTerminate(_ notification: Notification) {
    if ProjectsView.server.isRunning { ProjectsView.server.terminate() }
  }
}

struct ProjectsView: NSViewRepresentable {
  static let server = Process()
  func makeCoordinator() -> Coordinator { Coordinator() }
  final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    let usage = UsageBrowser()
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
      guard frame.isMainFrame else { completionHandler(nil); return }
      let panel = NSOpenPanel()
      panel.allowsMultipleSelection = parameters.allowsMultipleSelection
      panel.begin { response in completionHandler(response == .OK ? panel.urls : nil) }
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction,
                 didBecome download: WKDownload) { download.delegate = self }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
      let panel = NSSavePanel()
      panel.nameFieldStringValue = (suggestedFilename as NSString).lastPathComponent
      panel.begin { response in completionHandler(response == .OK ? panel.url : nil) }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
      if let url = action.request.url {
        if url.scheme == "http", url.host == "127.0.0.1", url.port == 4329 {
          if action.shouldPerformDownload && action.sourceFrame.isMainFrame && url.path == "/api/artifacts/file" {
            decisionHandler(.download)
          } else {
            decisionHandler(.allow)
          }
          return
        }
        let thread = url.scheme == "t3code" && url.host == "threads"
        let session = url.scheme == "https" && url.host == "app.devin.ai" &&
          url.user == nil && url.password == nil && url.port == nil &&
          url.path.range(of: #"^/sessions/[a-zA-Z0-9-]+$"#, options: .regularExpression) != nil
        let external = url.scheme == "https" && url.host != nil && url.user == nil && url.password == nil
        if action.sourceFrame.isMainFrame && action.navigationType == .linkActivated && (thread || session || external) {
          NSWorkspace.shared.open(url)
        }
      }
      decisionHandler(.cancel)
    }
  }
  func makeNSView(context: Context) -> WKWebView {
    let web = WKWebView()
    web.navigationDelegate = context.coordinator
    web.uiDelegate = context.coordinator
    context.coordinator.usage.start(web)
    web.underPageBackgroundColor = .windowBackgroundColor
    let resources = Bundle.main.resourceURL!
    let node = (try? String(contentsOf: resources.appendingPathComponent("node-path"), encoding: .utf8)) ?? ""
    let server = Self.server
    server.executableURL = URL(fileURLWithPath: node)
    server.arguments = [resources.appendingPathComponent("boat/projects.mjs").path]
    server.environment = ProcessInfo.processInfo.environment.merging(["PATH": URL(fileURLWithPath: node).deletingLastPathComponent().path + ":/usr/bin:/bin:/usr/sbin:/sbin"]) { _, new in new }
    let pipe = Pipe()
    server.standardOutput = pipe
    server.standardError = pipe
    pipe.fileHandleForReading.readabilityHandler = { handle in
      let data = handle.availableData
      guard !data.isEmpty else { handle.readabilityHandler = nil; return }
      let text = String(decoding: data, as: UTF8.self)
      DispatchQueue.main.async {
        if text.contains("Projects at http://127.0.0.1:4329") {
          web.load(URLRequest(url: URL(string:"http://127.0.0.1:4329/")!))
        } else if text.contains("EADDRINUSE") {
          web.loadHTMLString("<p>Port 4329 is in use. Stop the web server and reopen Projects.</p>", baseURL: nil)
        }
      }
    }
    do { try server.run() }
    catch { web.loadHTMLString("<p>Node is missing. Rebuild Projects after installing Node.</p>", baseURL: nil) }
    return web
  }
  func updateNSView(_ web: WKWebView, context: Context) {}
}
