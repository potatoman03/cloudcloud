import SwiftUI

struct WorkerView: View {
  @EnvironmentObject var store: Workspace
  let job: Job
  var body: some View {
    VStack(spacing: 0) {
      HStack(spacing: 14) {
        Button {
          store.selected = nil
        } label: {
          Image(systemName: "chevron.left")
        }.help("Close thread")
        Text(job.title).lineLimit(1).font(.system(size: 14, weight: .medium))
        Spacer()
        ForEach(Pane.allCases, id: \.self) { panel in
          if panel != .preview || store.project.id == "sample" {
            Button {
              store.tab = panel
            } label: {
              Image(systemName: icon(panel)).foregroundStyle(
                store.tab == panel ? Color.primary : Color.secondary)
            }.help(panel.rawValue).accessibilityLabel(panel.rawValue)
          }
        }
      }.buttonStyle(.plain).padding(.horizontal, 20).frame(height: 48)
      Divider()
      if store.tab == .preview {
        LessonPreview().padding(15)
      } else {
        ScrollViewReader { proxy in
          ScrollView {
            VStack(alignment: .leading, spacing: 20) {
              if store.tab == .thread { conversation }
              if store.tab == .trace { trace }
              if store.tab == .changes { changes }
              Color.clear.frame(height: 1).id("end")
            }.font(.system(size: 16)).lineSpacing(5).textSelection(.enabled).frame(
              maxWidth: 690, alignment: .leading
            ).padding(.horizontal, 32).padding(.vertical, 24)
          }.id(job.id).onChange(of: job.turns.count) { _, _ in proxy.scrollTo("end") }
        }
      }
      Composer(worker: true)
    }.background(.primary.opacity(0.012))
  }
  func icon(_ panel: Pane) -> String {
    switch panel {
    case .thread: "bubble.left"
    case .preview: "macwindow"
    case .changes: "chevron.left.forwardslash.chevron.right"
    case .trace: "waveform.path.ecg"
    }
  }
  var initial: Provider {
    job.turns.first?.previous?.provider ?? job.turns.first?.choice.provider ?? job.provider
  }
  @ViewBuilder var conversation: some View {
    HStack {
      Text(initial.title).fontWeight(.medium)
      Text(store.project.path == nil ? "·  Demo" : "·  T3").foregroundStyle(.secondary)
      Spacer()
      if store.project.path != nil {
        Button("Refresh") { Task { await store.refresh(job) } }
      } else if let i = store.project.jobs.firstIndex(where: { $0.id == job.id }),
        job.status != "done"
      {
        Button(job.status == "running" ? "Pause" : "Resume") {
          store.projects[store.index].jobs[i].status =
            job.status == "running" ? "paused" : "running"
        }.buttonStyle(.plain).foregroundStyle(.secondary)
      }
    }.font(.system(size: 13))
    if job.id == "qa" {
      Prompt("Test a wrong answer followed by a correct one. Check both desktop and mobile.")
      Text("I tried the exercise at two widths. The first attempt shows a hint at both sizes.")
      Button {
        store.tab = .preview
      } label: {
        Label("Open exercise preview", systemImage: "macwindow")
      }.buttonStyle(.link)
      Text("Retry behavior").fontWeight(.semibold)
      Text(
        "I chose **3/2** first. The hint told me to divide the rise by the run, without giving the answer away."
      )
      Text("“Try again. Divide rise by run.”").italic().foregroundStyle(.secondary).padding(
        .leading, 16
      ).overlay(alignment: .leading) { Rectangle().fill(.tertiary).frame(width: 2) }
      Text(
        "Next I’ll choose **2/3** and check that the hint disappears before the success message is announced."
      )
      Button {
        store.tab = .trace
      } label: {
        Label(
          job.status == "running" ? "Checking the second attempt…" : "Browser check paused",
          systemImage: "arrow.turn.down.right")
      }.buttonStyle(.plain).font(.system(size: 13)).foregroundStyle(.secondary)
    } else if job.id == "slope" {
      Text(
        "The exercise now connects two points on a graph. A wrong answer gives a hint, and a new selection clears the previous feedback."
      )
    } else if job.id == "keys" {
      Text("The answer buttons support focus, arrow navigation and Return.")
    } else if job.id == "mobile" {
      Text("Use the phone control in Preview to try a narrow layout.")
    }
    ForEach(job.turns) { turn in
      Prompt(turn.prompt)
      HStack(spacing: 7) {
        if let prior = turn.previous, prior != turn.choice {
          Text(prior.provider.title)
          Image(systemName: "arrow.right")
        }
        Text(turn.choice.label)
        Text("· " + turn.state)
      }.font(.system(size: 12)).foregroundStyle(.secondary)
      if let prior = turn.previous, prior != turn.choice, store.project.path != nil {
        Text("Linked T3 session · recent context shared").foregroundStyle(.secondary).font(.caption)
      }
      if let response = turn.reply { Text(response) }
    }
  }
  var trace: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("Activity").font(.headline)
      Text(job.active.label + "  ·  " + job.status).foregroundStyle(.secondary)
      if let parent = job.parent, let task = store.project.jobs.first(where: { $0.id == parent }) {
        Button("From " + task.title) { store.inspect(parent) }.buttonStyle(.link)
      }
      if job.id == "qa" { Text("Opened exercise → checked first answer → retry pending") }
      ForEach(store.project.exchanges.filter { $0.targets.contains(job.id) }) { turn in
        Text(turn.reason)
      }
      ForEach(job.turns) { turn in Text(turn.choice.label + " · " + turn.state) }
    }
  }
  @ViewBuilder var changes: some View {
    if ["qa", "slope", "mobile", "keys"].contains(job.id) {
      Text("Lesson.swift   ·   Sample diff").font(.headline)
      Text("− Text(question)").foregroundStyle(.red).monospaced()
      Text("+ SlopeGraph()\n+ AnswerPicker(selection: $answer)\n+ HintView(answer)")
        .foregroundStyle(.green).monospaced()
      Text("PR on hold pending browser checks.").foregroundStyle(.secondary)
    } else {
      Text("No changes yet.").foregroundStyle(.secondary)
    }
  }
}
