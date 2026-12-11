import Foundation

@main struct Check {
  @MainActor static func main() {
    let file = URL(fileURLWithPath: CommandLine.arguments[1])
    let store = Workspace(file: file)
    store.inspect("slope")
    let initial = store.project.jobs.count
    store.projects[0].jobs[0].next = .sample(.claude)
    store.projects[0].jobs[0].draft = "Review the approach"
    store.submit(true)
    precondition(store.error.isEmpty && store.job?.id == "slope")
    precondition(store.job?.turns.last?.previous?.provider == .codex)
    precondition(store.job?.active.provider == .claude)
    store.projects[0].draft = "Have agy review the slope graph"
    store.submit(false)
    precondition(store.project.jobs.count == initial && store.job?.active.provider == .antigravity)
    precondition(store.job?.turns.count == 2)
    let reopened = Workspace(file: file)
    reopened.inspect("slope")
    precondition(reopened.error.isEmpty && reopened.job?.turns.count == 2)
    precondition(reopened.job?.active.provider == .antigravity)
    print("Same-thread handoff and restart passed")
  }
}
