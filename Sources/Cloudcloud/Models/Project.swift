import Foundation

enum Pane: String, CaseIterable {
  case thread = "Thread"
  case preview = "Preview"
  case changes = "Changes"
  case trace = "Trace"
}
enum Provider: String, CaseIterable, Codable {
  case claude, codex, antigravity, devin
  var title: String {
    switch self {
    case .claude: "Claude Code"
    case .codex: "Codex"
    case .antigravity: "Antigravity"
    case .devin: "Devin"
    }
  }
}
struct Job: Identifiable, Codable {
  var id = UUID().uuidString
  var title: String
  var provider: Provider
  var status = "done"
  var aliases: [String] = []
  var parent: String?
  var turns: [Turn] = []
  var next: ModelChoice?
  var active: ModelChoice { turns.last?.choice ?? .sample(provider) }
  var draft = ""
}
struct Exchange: Identifiable, Codable {
  var id = UUID().uuidString
  var question: String
  var response: String
  var reason: String
  var targets: [String]
}
struct Project: Identifiable, Codable {
  var id = UUID().uuidString
  var name: String
  var symbol = "folder"
  var jobs: [Job] = []
  var exchanges: [Exchange] = []
  var draft = ""
  var recent: String?
  var path: String?
  var approved: [ModelChoice] = []
  var next: ModelChoice?
  var choices: [ModelChoice] { path == nil ? ModelChoice.examples : approved }
  static let sample = Project(
    id: "sample", name: "Tutor", symbol: "graduationcap",
    jobs: [
      Job(
        id: "slope", title: "Build the slope exercise", provider: .codex,
        aliases: ["graph", "slope", "lesson"]),
      Job(
        id: "keys", title: "Review keyboard access", provider: .claude,
        aliases: ["accessibility", "keyboard"], parent: "slope"),
      Job(
        id: "mobile", title: "Check the mobile layout", provider: .antigravity,
        aliases: ["mobile", "375px"], parent: "slope"),
      Job(
        id: "qa", title: "Test the retry flow", provider: .devin, status: "running",
        aliases: ["QA", "retry", "browser"], parent: "slope"),
    ], recent: "slope")
}

struct ModelChoice: Hashable, Codable {
  var provider: Provider
  var instance: String
  var model: String
  var label: String { provider.title + " · " + model }
  static var examples: [Self] {
    [
      Self(provider: .codex, instance: "codex", model: "GPT-6.2 Sol"),
      Self(provider: .codex, instance: "codex", model: "GPT-6.2 Astra"),
      Self(provider: .claude, instance: "claude", model: "Opus"),
      Self(provider: .claude, instance: "claude", model: "Sonnet"),
      Self(provider: .antigravity, instance: "antigravity", model: "Gemini Pro"),
      Self(provider: .devin, instance: "devin", model: "Auto"),
    ]
  }
  static func sample(_ p: Provider) -> Self { examples.first { $0.provider == p }! }
}
struct Turn: Identifiable, Codable {
  var id = UUID().uuidString
  let prompt: String
  let choice: ModelChoice
  let previous: ModelChoice?
  var remote: String?
  var state: String
  var reply: String?
  var run: String?
}
