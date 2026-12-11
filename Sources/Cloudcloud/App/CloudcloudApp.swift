import SwiftUI

@main
struct CloudcloudApp: App {
  @StateObject var store = Workspace()
  var body: some Scene {
    Window("Cloudcloud", id: "main") {
      ContentView().environmentObject(store)
        .frame(minWidth: 940, minHeight: 610)
    }
    .windowStyle(.hiddenTitleBar).defaultSize(width: 1340, height: 815)
    .commands {
      CommandGroup(replacing: .newItem) {
        Button("New Thread") { store.newThread() }.keyboardShortcut("n")
        Button("New Project") { store.adding = true }.keyboardShortcut(
          "n", modifiers: [.command, .shift])
        Button("Find Thread") { store.searching = true }.keyboardShortcut("k")
      }
      SidebarCommands()
    }
    Settings { ConnectionsView() }
  }
}
