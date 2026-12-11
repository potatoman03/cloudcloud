import Foundation

enum WorkspaceFile {
  static func read(_ url: URL) throws -> [Project] {
    let data = try Data(contentsOf: url)
    let decoder = JSONDecoder()
    if let current = try? decoder.decode([Project].self, from: data) { return current }
    guard var migrated = try JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
      throw CocoaError(.fileReadCorruptFile)
    }
    for i in migrated.indices {
      guard migrated[i]["lead"] != nil, var jobs = migrated[i]["jobs"] as? [[String: Any]] else {
        throw CocoaError(.fileReadCorruptFile)
      }
      migrated[i]["approved"] = [String]()
      for n in jobs.indices {
        guard let old = jobs[n]["messages"] as? [String], let name = jobs[n]["provider"] as? String,
          let provider = Provider(rawValue: name)
        else { throw CocoaError(.fileReadCorruptFile) }
        let turns = old.map {
          Turn(prompt: $0, choice: .sample(provider), previous: nil, state: "Demo")
        }
        jobs[n]["turns"] = try JSONSerialization.jsonObject(with: JSONEncoder().encode(turns))
      }
      migrated[i]["jobs"] = jobs
    }
    return try decoder.decode(
      [Project].self, from: JSONSerialization.data(withJSONObject: migrated))
  }
}
