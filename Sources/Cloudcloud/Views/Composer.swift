import SwiftUI

struct Composer: View {
  @EnvironmentObject var store: Workspace
  @FocusState var focus: Bool
  let worker: Bool
  var text: Binding<String> {
    Binding(
      get: { worker ? store.job?.draft ?? "" : store.project.draft },
      set: { value in
        if worker {
          if let i = store.project.jobs.firstIndex(where: { $0.id == store.selected }) {
            store.projects[store.index].jobs[i].draft = value
          }
        } else {
          store.projects[store.index].draft = value
        }
      })
  }
  func select(_ choice: ModelChoice?) {
    if worker, let i = store.project.jobs.firstIndex(where: { $0.id == store.selected }) {
      store.projects[store.index].jobs[i].next = choice
    } else {
      store.projects[store.index].next = choice
    }
  }
  var body: some View {
    VStack(spacing: 10) {
      HStack(alignment: .bottom, spacing: 12) {
        TextField(
          worker ? "Steer this thread…" : "Ask a question or start a task…", text: text,
          axis: .vertical
        )
        .textFieldStyle(.plain).lineLimit(1...5).focused($focus).font(.system(size: 15))
        .onKeyPress(keys: [.return]) { press in
          if press.modifiers.contains(.shift) { return .ignored }
          store.submit(worker)
          return .handled
        }.padding(.vertical, 4)
        Button {
          store.submit(worker)
        } label: {
          Image(systemName: "arrow.up.circle.fill").font(.system(size: 24))
        }.buttonStyle(.plain)
          .disabled(text.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty).help(
            "Send")
      }.padding(.horizontal, 14).padding(.vertical, 12)
        .background(.primary.opacity(0.065), in: RoundedRectangle(cornerRadius: 17))
        .overlay(RoundedRectangle(cornerRadius: 17).stroke(.primary.opacity(focus ? 0.26 : 0.09)))
      HStack {
        Menu {
          ForEach(store.project.jobs) { job in
            Button(job.title) {
              text.wrappedValue = "@" + job.id + " " + text.wrappedValue
              focus = true
            }
          }
        } label: {
          Image(systemName: "plus")
        }.menuStyle(.borderlessButton).menuIndicator(.hidden).fixedSize().help("Reference a thread")
        if worker {
          Text("Direct").foregroundStyle(.secondary)
        } else {
          Text("Auto-route").foregroundStyle(.secondary)
        }
        Spacer()
        Menu {
          Button(worker ? "Keep current model" : "Automatic") { select(nil) }
          Divider()
          ForEach(store.project.choices, id: \.self) { choice in
            Button(choice.label) { select(choice) }
          }
        } label: {
          Text(
            worker
              ? (store.job?.next ?? store.job?.active)?.label ?? "Model"
              : store.project.next?.label ?? "Auto"
          ).lineLimit(1)
        }.menuStyle(.borderlessButton).fixedSize().help("Provider and model for next turn")
      }.padding(.horizontal, 6).font(.system(size: 13))
    }.padding(.horizontal, 20).padding(.top, 10).padding(.bottom, 17)
      .onChange(of: store.editing) { _, on in
        if on && !worker {
          focus = true
          store.editing = false
        }
      }
  }
}
struct Prompt: View {
  let text: String
  init(_ text: String) { self.text = text }
  var body: some View {
    HStack {
      Spacer(minLength: 24)
      Text(text).padding(.vertical, 12).padding(.horizontal, 16).background(
        Color.pink.opacity(0.12), in: RoundedRectangle(cornerRadius: 17))
    }
  }
}
