import SwiftUI

struct NewProject: View {
  @EnvironmentObject var store: Workspace
  @State var name = ""
  @State var folder = ""
  @State var live = false
  @State var note = ""
  @State var provider = Provider.codex
  @State var instance = "codex"
  @State var model = ""
  @State var choices: [ModelChoice] = []
  @State var consent = false
  @State var observed: [T3Provider] = []
  @State var checking = false
  var choice: ModelChoice { ModelChoice(provider: provider, instance: instance, model: model) }
  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("New project").font(.title2.weight(.semibold))
      TextField("Project name", text: $name)
      Picker("Runtime", selection: $live) {
        Text("Local demo").tag(false)
        Text("T3 Code").tag(true)
      }.pickerStyle(.segmented)
      if live {
        Button(folder.isEmpty ? "Choose a registered T3 project…" : folder) {
          let panel = NSOpenPanel()
          panel.canChooseDirectories = true
          panel.canChooseFiles = false
          panel.allowsMultipleSelection = false
          panel.begin { result in
            guard result == .OK, let url = panel.url else { return }
            folder = url.path
            consent = false
            choices = []
            observed = []
            if name.isEmpty { name = url.lastPathComponent }
            checking = true
            note = "Reading local T3 project…"
            Task {
              defer { checking = false }
              do {
                let version = try await T3Client.version()
                observed = try await T3Client.providers(projectPath: folder)
                note = version + " · " + String(observed.count) + " previous model selections"
              } catch { note = error.localizedDescription }
            }
          }
        }.disabled(checking)
        Text(note).font(.caption).foregroundStyle(.secondary)
        if !observed.isEmpty {
          Menu("Previously used in T3") {
            ForEach(observed, id: \.self) { item in
              Button(item.id + " / " + item.model) {
                instance = item.id
                model = item.model
                provider =
                  Provider.allCases.first { item.id.lowercased().contains($0.rawValue) } ?? .codex
              }
            }
          }
        }
        HStack {
          Picker("", selection: $provider) {
            ForEach(Provider.allCases, id: \.self) { p in Text(p.title).tag(p) }
          }.labelsHidden()
            .onChange(of: provider) { old, p in
              if instance == old.rawValue {
                instance = p.rawValue
                model = ""
              }
            }
          TextField("Instance ID", text: $instance)
          TextField("Model slug", text: $model)
          Button("Add") {
            choices.append(choice)
            consent = false
          }.disabled(model.isEmpty || instance.isEmpty || choices.contains(choice))
        }
        ForEach(choices, id: \.self) { item in
          HStack {
            Text(item.label + "  ·  " + item.instance)
            Spacer()
            Button("Remove") {
              choices.removeAll { $0 == item }
              consent = false
            }
          }
        }
        Text(
          "Messages run in T3 using its existing permissions, which may include full disk access and paid usage. Switching models sends recent thread context to the selected provider. Handle approvals in T3."
        ).foregroundStyle(.secondary)
        Toggle(
          "I verified this folder, the provider IDs, permissions and billing in T3.", isOn: $consent
        )
      }
      HStack {
        Spacer()
        Button("Cancel") { store.adding = false }.keyboardShortcut(.cancelAction)
        Button("Create") {
          store.projects.append(
            Project(name: name, path: live ? folder : nil, approved: live ? choices : []))
          store.switchTo(store.projects.count - 1)
          store.adding = false
        }.keyboardShortcut(.defaultAction).disabled(
          name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || (live
              && (checking || !consent || choices.isEmpty || folder.isEmpty
                || !note.hasPrefix("t3 ")))
        )
      }
    }.padding(24).frame(width: 540)
  }
}
