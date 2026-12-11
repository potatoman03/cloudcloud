import SwiftUI

@MainActor final class Workspace: ObservableObject {
  @Published var projects: [Project] = [
    .sample, Project(name: "Website", symbol: "globe"),
    Project(name: "Design system", symbol: "square.on.square"),
  ]
  { didSet { save() } }
  @Published var index = 0
  @Published var selected: String? = "qa"
  @Published var tab = Pane.thread
  @Published var adding = false
  @Published var searching = false
  @Published var error = ""
  @Published var editing = false
  var project: Project { projects[index] }
  var job: Job? { project.jobs.first { $0.id == selected } }
  let file: URL
  init(file: URL = URL.applicationSupportDirectory.appending(path: "Cloudcloud/workspace.json")) {
    self.file = file
    guard FileManager.default.fileExists(atPath: file.path) else { return }
    do {
      let stored = try WorkspaceFile.read(file)
      if !stored.isEmpty {
        projects = stored
        selected = project.jobs.last?.id
      }
    } catch {
      self.error = "Unable to read workspace. Changes are disabled until recovery."
      locked = true
    }
  }
  private var locked = false
  private func save() {
    guard !locked else { return }
    do {
      try FileManager.default.createDirectory(
        at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
      try JSONEncoder().encode(projects).write(to: file, options: .atomic)
    } catch { self.error = "Unable to save workspace: " + error.localizedDescription }
  }
  func switchTo(_ position: Int) {
    index = position
    selected = project.jobs.last?.id
    tab = .thread
  }
  func inspect(_ id: String) {
    selected = id
    tab = .thread
  }
  func newThread() {
    editing = true
    if !project.draft.hasPrefix("/new ") { projects[index].draft = "/new " + project.draft }
  }
  func submit(_ worker: Bool) {
    guard !locked else { return }
    var copy = project
    let text = (worker ? job?.draft ?? "" : copy.draft).trimmingCharacters(
      in: .whitespacesAndNewlines)
    guard !text.isEmpty else { return }
    var dispatch = [String]()
    do {
      let records = copy.jobs.map {
        RouteInput(
          id: $0.id, title: $0.title, status: $0.status, aliases: $0.aliases,
          provider: $0.provider.rawValue, projectId: copy.id, parentThreadId: $0.parent)
      }
      let choice = try Router.decide(
        projectID: copy.id, text: text, threads: records, recent: copy.recent,
        thread: worker ? selected : nil)
      let plans = choice.action == "split" ? choice.tasks : [choice]
      var notes = [String]()
      var targets = [String]()
      for plan in plans {
        if plan.action == "inspect" {
          notes.append("I couldn’t identify a unique thread. No work started.")
          continue
        }
        if plan.action == "answer" {
          if let job = copy.jobs.first(where: { $0.id == plan.threadId }) {
            notes.append("“" + job.title + "” · " + job.status)
            targets.append(job.id)
          } else {
            notes.append("I don’t have matching evidence yet.")
          }
          continue
        }
        let existing = copy.jobs.first { $0.id == plan.threadId }
        let pick = worker ? existing?.next : copy.next
        let requested = plan.provider.flatMap(Provider.init(rawValue:))
        let same = existing.flatMap {
          requested == nil || requested == $0.provider ? $0.active : nil
        }
        guard
          let model = pick ?? same
            ?? copy.choices.first(where: { requested == nil || $0.provider == requested })
        else {
          error = "This provider is not configured for the project. No messages were sent."
          return
        }
        if copy.path != nil
          && !["completed", "done", "failed", "cancelled", "interrupted"].contains(
            existing?.status ?? "done")
        {
          error =
            "The current turn hasn’t finished. Refresh its status or check T3 before sending again."
          return
        }
        var task =
          existing ?? Job(title: plan.title, provider: model.provider, parent: plan.parentThreadId)
        if dispatch.contains(task.id) {
          error = "Send one turn at a time to this thread."
          return
        }
        let previous = existing?.active
        let state = copy.path == nil ? "Demo" : "Submitting"
        let turn = Turn(
          prompt: worker ? text : plan.text, choice: model, previous: previous, state: state)
        task.turns.append(turn)
        task.provider = model.provider
        task.next = nil
        task.status = copy.path == nil ? "running" : "submitting"
        if worker { task.draft = "" }
        if let n = copy.jobs.firstIndex(where: { $0.id == task.id }) {
          copy.jobs[n] = task
        } else {
          copy.jobs.append(task)
        }
        targets.append(task.id)
        dispatch.append(task.id)
        if !worker { copy.recent = task.id }
        notes.append(
          (previous != nil && previous != model ? "Handed off to " : "Routed to ") + model.label)
      }
      if !worker {
        copy.exchanges.append(
          Exchange(
            question: text, response: notes.joined(separator: " · "),
            reason: plans.map { $0.reason }.joined(separator: " · "), targets: targets))
        copy.draft = ""
        copy.next = nil
      }
      projects[index] = copy
      if selected == nil || worker {
        selected = targets.first
        tab = .thread
      }
      if let path = copy.path {
        for task in copy.jobs where dispatch.contains(task.id) {
          Task { await self.execute(task, path: path) }
        }
      }
    } catch { self.error = error.localizedDescription }
  }
}
