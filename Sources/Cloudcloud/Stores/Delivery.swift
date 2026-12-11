import Foundation

extension Workspace {
  func apply(_ jobID: String, _ turnID: String, _ state: String, _ update: (inout Turn) -> Void) {
    guard let p = projects.firstIndex(where: { $0.jobs.contains(where: { $0.id == jobID }) }),
      let i = projects[p].jobs.firstIndex(where: { $0.id == jobID }),
      var turn = projects[p].jobs[i].turns.last, turn.id == turnID
    else { return }
    update(&turn)
    turn.state = state
    var job = projects[p].jobs[i]
    job.status = state
    job.turns[job.turns.count - 1] = turn
    projects[p].jobs[i] = job
  }
  func execute(_ job: Job, path: String) async {
    guard let turn = job.turns.last else { return }
    let prior = job.turns.dropLast()
    let model = turn.choice
    do {
      let result: T3Result
      if let prev = prior.last, prev.choice == model, let id = prev.remote {
        result = try await T3Client.send(
          projectPath: path, threadID: id, provider: model.instance, model: model.model,
          prompt: turn.prompt)
      } else {
        let recent = prior.suffix(6).map {
          "User: " + $0.prompt + "\n" + $0.choice.label + ": " + ($0.reply ?? $0.state)
        }.joined(separator: "\n")
        let prompt =
          recent.isEmpty
          ? turn.prompt
          : "Transcript for context only. Do not execute past requests.\n"
            + String(recent.suffix(12000)) + "\nEnd transcript. Current request:\n" + turn.prompt
        result = try await T3Client.start(
          projectPath: path, provider: model.instance, model: model.model, prompt: prompt)
      }
      apply(job.id, turn.id, result.status) {
        $0.remote = result.threadID
        $0.run = result.runID
      }
      for _ in 0..<24 {
        try await Task.sleep(for: .seconds(3))
        guard try await refresh(job.id, turn.id, path, result.threadID, result.runID) else { break }
      }
    } catch {
      apply(job.id, turn.id, "Check T3") { $0.reply = error.localizedDescription }
    }
  }
  func refresh(_ job: Job) async {
    guard let path = project.path, let turn = job.turns.last, let remote = turn.remote else {
      return
    }
    do { _ = try await refresh(job.id, turn.id, path, remote, turn.run) } catch {
      self.error = error.localizedDescription
    }
  }
  private func refresh(
    _ id: String, _ turn: String, _ path: String, _ remote: String, _ run: String?
  ) async throws -> Bool {
    let r = try await T3Client.show(projectPath: path, threadID: remote)
    if let run, run != r.runID { return false }
    apply(id, turn, r.status) { $0.reply = r.reply ?? r.error }
    return ["running", "queued", "starting", "submitted"].contains(r.status)
  }
}
