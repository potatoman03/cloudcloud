import SwiftUI

struct ContentView: View {
  @EnvironmentObject var store: Workspace
  @State var name = ""
  @State var query = ""
  var body: some View {
    NavigationSplitView {
      SidebarView().navigationSplitViewColumnWidth(min: 185, ideal: 218, max: 290)
    } detail: {
      HSplitView {
        ProjectView().frame(minWidth: 335, idealWidth: 490, maxWidth: .infinity)
        if let task = store.job {
          WorkerView(job: task).frame(minWidth: 365, idealWidth: 585, maxWidth: .infinity)
        }
      }
    }
    .sheet(isPresented: $store.adding) { NewProject() }
    .sheet(isPresented: $store.searching) {
      VStack {
        TextField("Search threads", text: $query)
        List(
          store.project.jobs.filter {
            query.isEmpty || $0.title.localizedCaseInsensitiveContains(query)
          }
        ) { job in
          Button(job.title) {
            store.inspect(job.id)
            store.searching = false
          }.buttonStyle(.plain)
        }
        Button("Close") { store.searching = false }.keyboardShortcut(.cancelAction)
      }.padding(16).frame(width: 420, height: 315)
    }
    .alert(
      "Workspace",
      isPresented: Binding(get: { !store.error.isEmpty }, set: { _ in store.error = "" })
    ) {
      Button("OK") { store.error = "" }
    } message: {
      Text(store.error)
    }
  }
}
struct SidebarView: View {
  @EnvironmentObject var store: Workspace
  var body: some View {
    VStack(spacing: 0) {
      VStack(alignment: .leading, spacing: 6) {
        side("New thread", "square.and.pencil") { store.newThread() }
        side("Search", "magnifyingglass") { store.searching = true }
        side("New project", "folder.badge.plus") { store.adding = true }
        Text("Pinned").font(.subheadline).foregroundStyle(.secondary).padding(.top, 24).padding(
          .leading, 10)
        ForEach(store.projects.indices, id: \.self) { i in
          let item = store.projects[i]
          side(
            item.name, item.symbol, i == store.index, [Color.pink, .green, .orange, .blue][i % 4]
          ) { store.switchTo(i) }
        }
        Text("Threads").font(.subheadline).foregroundStyle(.secondary).padding(.top, 23).padding(
          .leading, 10)
        ScrollView {
          VStack(spacing: 3) {
            ForEach(store.project.jobs) { job in
              Button {
                store.inspect(job.id)
              } label: {
                HStack(spacing: 9) {
                  Circle().fill(
                    job.status == "running" ? Color.green : Color.secondary.opacity(0.4)
                  ).frame(width: 6, height: 6)
                  Text(job.title).lineLimit(1).font(.system(size: 13))
                  Spacer(minLength: 0)
                }.padding(.vertical, 8).padding(.horizontal, 11).contentShape(Rectangle())
              }.buttonStyle(.plain).background(
                .primary.opacity(store.selected == job.id ? 0.07 : 0),
                in: RoundedRectangle(cornerRadius: 8))
            }
          }
        }
      }.padding(.horizontal, 10).padding(.top, 12)
      Divider()
      SettingsLink {
        HStack {
          Image(systemName: "gearshape")
          Text("Settings")
          Spacer()
          Text(store.project.path == nil ? "Demo" : "T3").foregroundStyle(.secondary)
        }
      }.buttonStyle(.plain).padding(17)
    }
  }
  func side(
    _ title: String, _ icon: String, _ active: Bool = false, _ tint: Color = .primary,
    action: @escaping () -> Void
  ) -> some View {
    Button(action: action) {
      HStack(spacing: 10) {
        Image(systemName: icon).foregroundStyle(tint).frame(width: 18)
        Text(title).lineLimit(1)
        Spacer(minLength: 0)
      }.font(.system(size: 14)).padding(.vertical, 8).padding(.horizontal, 10).contentShape(
        Rectangle())
    }
    .buttonStyle(.plain).background(
      .primary.opacity(active ? 0.12 : 0), in: RoundedRectangle(cornerRadius: 8))
  }
}
struct ConnectionsView: View {
  var body: some View {
    Form {
      Section("Runtime") {
        Text(
          "Demo projects stay local. T3 projects send messages using your T3 server. Configure accounts in T3 Code."
        )

      }
      Section("Storage") {
        Text(
          "Saved to Application Support / Cloudcloud / workspace.json. Stored as plain text. Do not paste credentials."
        )
      }
    }.formStyle(.grouped).frame(width: 480, height: 360)
  }
}
