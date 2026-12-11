import SwiftUI

struct ProjectView: View {
  @EnvironmentObject var store: Workspace
  var body: some View {
    VStack(spacing: 0) {
      HStack {
        Text(store.project.name).font(.system(size: 15, weight: .medium)).lineLimit(1)
        Spacer()
        Text(store.project.path == nil ? "Project" : "T3 · Live").foregroundStyle(.secondary)
        if store.job == nil && !store.project.jobs.isEmpty {
          Button {
            store.inspect(store.project.jobs.last!.id)
          } label: {
            Image(systemName: "sidebar.right")
          }.buttonStyle(.plain)
        }
      }.padding(.horizontal, 23).frame(height: 48)
      ScrollViewReader { proxy in
        ScrollView {
          VStack(alignment: .leading, spacing: 22) {
            if store.project.id == "sample" {
              Prompt("Can we make the slope exercise interactive? Check it on mobile too.")
              Text(
                "I picked up the existing lesson and split the keyboard and mobile checks into two threads."
              )
              VStack(alignment: .leading, spacing: 10) {
                ForEach(store.project.jobs.prefix(3)) { job in link(job) }
              }
              Text(
                "The graph is ready. Students can choose an answer, get a hint and try again without leaving the exercise."
              )
              Button {
                store.selected = "slope"
                store.tab = .preview
              } label: {
                Label("Try the exercise", systemImage: "arrow.up.right.square")
              }.buttonStyle(.link)
              Prompt("Have Devin test the retry flow before we open a PR.")
              Text(
                store.project.jobs[3].status == "running"
                  ? "Devin is checking that a second attempt clears the previous feedback. I’ll keep the PR on hold until that passes."
                  : "The browser check is paused. The PR is still on hold.")
              link(store.project.jobs[3])
            } else if store.project.exchanges.isEmpty {
              Text("What are we working on?").font(.title2.weight(.medium))
              Text(
                store.project.path == nil
                  ? "Type a task to try automatic routing locally."
                  : "Messages go to T3 Code using the selected provider. Follow-ups stay in the same conversation."
              ).foregroundStyle(.secondary)
            }
            ForEach(store.project.exchanges) { turn in
              Prompt(turn.question)
              Text(turn.response)
              ForEach(store.project.jobs.filter { turn.targets.contains($0.id) }) { job in link(job)
              }
              DisclosureGroup("Why this route?") { Text(turn.reason).padding(.top, 6) }.font(
                .callout
              ).foregroundStyle(.secondary)
            }
            Color.clear.frame(height: 1).id("end")
          }.font(.system(size: 16)).lineSpacing(5).textSelection(.enabled).frame(
            maxWidth: 660, alignment: .leading
          ).padding(.horizontal, 32).padding(.vertical, 23)
        }.onChange(of: store.project.exchanges.count) { _, _ in proxy.scrollTo("end") }
      }
      Composer(worker: false)
    }
  }
  func link(_ job: Job) -> some View {
    Button {
      store.inspect(job.id)
    } label: {
      HStack(spacing: 7) {
        Image(systemName: "arrow.turn.down.right")
        Text(job.title).lineLimit(1)
        if job.status == "running" {
          Image(systemName: "ellipsis").foregroundStyle(.green)
        } else {
          Image(systemName: job.status == "paused" ? "pause" : "checkmark").font(.caption)
        }
      }.font(.system(size: 13)).foregroundStyle(.secondary)
    }.buttonStyle(.plain).help(job.provider.title)
  }
}
