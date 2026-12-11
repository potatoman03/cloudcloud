import Darwin
import Foundation

/// A previously observed pairing. This does not establish plan entitlement.
struct T3Provider: Hashable, Sendable {
  let id: String
  let model: String
}

struct T3Result: Sendable {
  let threadID: String
  let runID: String?
  let status: String
  let reply: String?
  let error: String?
  let provider: String?
  let model: String?
}

/// Native host bridge only. Never expose these owner-level operations over HTTP.
enum T3Client {
  private struct Failure: LocalizedError {
    let errorDescription: String?
    init(_ description: String) { errorDescription = description }
  }

  private struct Runtime: Decodable {
    let version: Int
    let host: String?
    let origin: String
    let port: Int
    let pid: Int32
  }

  private struct ThreadInfo: Decodable {
    let threadId: String
    let projectId: String
    let providerInstanceId: String
    let model: String
    let status: String
    let activeRunId: String?
    let latestRunId: String?
    let waitingForInput: Bool?
    let pendingRequestCount: Int?
    let readOnly: Bool?
  }

  private struct Detail: Decodable {
    struct Message: Decodable {
      let role: String
      let text: String
      let runId: String?
    }
    let thread: ThreadInfo
    let messages: [Message]
    let error: String?
  }

  private struct Receipt: Decodable {
    let threadId: String
    let runId: String?
    let status: String?
    let delivery: String?
  }

  private static let home = FileManager.default.homeDirectoryForCurrentUser
  private static let base = home.appending(path: ".t3")
  private static let uncertain = Failure(
    "Delivery is uncertain. Check T3 Code before submitting again.")

  static func version() async throws -> String {
    let output = try await run(["--version"])
    let version = String(decoding: output, as: UTF8.self).trimmingCharacters(
      in: .whitespacesAndNewlines)
    guard
      version.range(of: #"^t3 v?[0-9][0-9A-Za-z.+-]{1,80}$"#, options: .regularExpression) != nil
    else {
      throw Failure("Unrecognized T3 Code installation.")
    }
    return version
  }

  static func providers(projectPath: String) async throws -> [T3Provider] {
    let rows = try await list(projectPath)
    let pairs = rows.compactMap { row -> T3Provider? in
      guard valid(row.providerInstanceId), valid(row.model) else { return nil }
      return T3Provider(id: row.providerInstanceId, model: row.model)
    }
    return Set(pairs).sorted { ($0.id, $0.model) < ($1.id, $1.model) }
  }

  static func start(projectPath: String, provider: String, model: String, prompt: String)
    async throws -> T3Result
  {
    try validate(provider, model, prompt)
    let path = try project(projectPath)
    return try await dispatch(
      ["thread", "start", "--json", "--provider", provider, "--model", model, path, "-"],
      provider, model, prompt)
  }

  static func send(
    projectPath: String, threadID: String, provider: String, model: String, prompt: String
  ) async throws -> T3Result {
    try validate(provider, model, prompt)
    let detail = try await read(projectPath, threadID)
    let thread = detail.thread
    guard thread.providerInstanceId == provider, thread.model == model else {
      throw Failure("The provider or model changed. Verify the thread in T3 Code.")
    }
    guard thread.readOnly != true, thread.waitingForInput != true, thread.pendingRequestCount == 0
    else {
      throw Failure("Check permissions and pending questions in T3 Code before sending.")
    }
    let result = try await dispatch(
      ["thread", "send", "--json", threadID, "-"], provider, model, prompt)
    guard result.threadID == threadID else { throw uncertain }
    return result
  }

  static func show(projectPath: String, threadID: String) async throws -> T3Result {
    let detail = try await read(projectPath, threadID)
    let thread = detail.thread
    let runID = thread.activeRunId ?? thread.latestRunId
    let waiting = thread.waitingForInput == true || (thread.pendingRequestCount ?? 0) > 0
    let reply = detail.messages.last { $0.role == "assistant" && $0.runId == runID }
    return T3Result(
      threadID: threadID, runID: runID, status: waiting ? "waiting" : thread.status,
      reply: reply?.text, error: detail.error,
      provider: thread.providerInstanceId, model: thread.model)
  }

  private static func valid(_ value: String) -> Bool {
    value.range(of: #"\A[A-Za-z0-9_][A-Za-z0-9._:/+-]{0,199}\z"#, options: .regularExpression)
      != nil
  }

  private static func validate(_ provider: String, _ model: String, _ prompt: String) throws {
    guard valid(provider), valid(model) else {
      throw Failure("Choose an explicit provider instance and model.")
    }
    guard !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
      prompt.utf8.count <= 128 * 1024, !prompt.contains("\0")
    else {
      throw Failure("Use a nonempty message up to 128 KiB.")
    }
  }

  private static func project(_ path: String) throws -> String {
    guard path.hasPrefix("/"), !path.contains("\0") else {
      throw Failure("Choose an absolute project path.")
    }
    let url = URL(fileURLWithPath: path).resolvingSymlinksInPath().standardizedFileURL
    guard url.path != "/", url.path != home.path,
      (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true
    else {
      throw Failure("Choose an existing project directory registered in T3 Code.")
    }
    return url.path
  }

  private static func list(_ path: String) async throws -> [ThreadInfo] {
    let data = try await run(["thread", "list", "--json", "--project", try project(path)])
    return try JSONDecoder().decode([ThreadInfo].self, from: data)
  }

  private static func read(_ path: String, _ id: String) async throws -> Detail {
    guard valid(id), let row = try await list(path).first(where: { $0.threadId == id }) else {
      throw Failure("This thread is unavailable in the selected project.")
    }
    let data = try await run(["thread", "show", "--json", "--messages", "10", id])
    let detail = try JSONDecoder().decode(Detail.self, from: data)
    guard detail.thread.threadId == id, detail.thread.projectId == row.projectId else {
      throw Failure("Thread ownership changed. Refresh the project.")
    }
    return detail
  }

  private static func dispatch(
    _ args: [String], _ provider: String, _ model: String, _ prompt: String
  ) async throws -> T3Result {
    let data = try await run(args, prompt: prompt)
    guard let receipt = try? JSONDecoder().decode(Receipt.self, from: data), valid(receipt.threadId)
    else {
      throw uncertain
    }
    return T3Result(
      threadID: receipt.threadId, runID: receipt.runId,
      status: receipt.delivery ?? receipt.status ?? "submitted",
      reply: nil, error: nil, provider: provider, model: model)
  }

  // Reject symlinks and group/other-writable files in the user-owned runtime.
  private static func owned(_ url: URL, directory: Bool = false) -> Bool {
    var info = stat()
    guard lstat(url.path, &info) == 0 else { return false }
    return info.st_uid == getuid() && info.st_mode & 0o022 == 0
      && info.st_mode & S_IFMT == (directory ? S_IFDIR : S_IFREG)
  }

  private static func launcher() throws -> URL {
    for root in [base, home.appending(path: ".local")] {
      let bin = root.appending(path: "bin")
      let file = bin.appending(path: "t3")
      if owned(root, directory: true), owned(bin, directory: true), owned(file),
        FileManager.default.isExecutableFile(atPath: file.path)
      {
        return file
      }
    }
    throw Failure("No trusted T3 launcher found in ~/.t3/bin or ~/.local/bin.")
  }

  private static func verifyLocalServer() throws {
    let dir = base.appending(path: "userdata")
    let url = dir.appending(path: "server-runtime.json")
    let hosts = ["127.0.0.1", "::1", "localhost"]
    var info = proc_bsdinfo()
    let size = Int32(MemoryLayout<proc_bsdinfo>.size)
    guard owned(base, directory: true), owned(dir, directory: true), owned(url),
      let data = try? Data(contentsOf: url), data.count < 65536,
      let state = try? JSONDecoder().decode(Runtime.self, from: data), state.version == 1,
      let host = state.host, hosts.contains(host), (1...65535).contains(state.port),
      state.origin == "http://\(host == "::1" ? "[::1]" : host):\(state.port)",
      state.pid > 0, proc_pidinfo(state.pid, PROC_PIDTBSDINFO, 0, &info, size) == size,
      info.pbi_uid == getuid()
    else {
      throw Failure("Start your T3 Code server on 127.0.0.1 with the default local data directory.")
    }
  }

  private static func run(_ args: [String], prompt: String? = nil) async throws -> Data {
    try Task.checkCancellation()
    return try await Task.detached(priority: .userInitiated) {
      let process = Process()
      process.executableURL = try launcher()
      if args.first == "thread" { try verifyLocalServer() }
      process.currentDirectoryURL = home
      process.environment = [
        "HOME": home.path, "T3CODE_HOME": base.path,
        "PATH": "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin", "LANG": "en_US.UTF-8",
      ]
      process.arguments = args
      let pipe = Pipe()
      let input = Pipe()
      process.standardOutput = pipe
      process.standardError = FileHandle.nullDevice
      process.standardInput = input
      try process.run()
      let timer = DispatchWorkItem { if process.isRunning { process.terminate() } }
      DispatchQueue.global().asyncAfter(deadline: .now() + 30, execute: timer)
      defer { timer.cancel() }
      let handle = input.fileHandleForWriting
      DispatchQueue.global().async {
        defer { try? handle.close() }
        if let prompt {
          _ = fcntl(handle.fileDescriptor, F_SETNOSIGPIPE, 1)
          try? handle.write(contentsOf: Data(prompt.utf8))
        }
      }
      var output = Data()
      let limit = 8 * 1024 * 1024
      while let chunk = try pipe.fileHandleForReading.read(upToCount: 65536), !chunk.isEmpty {
        output.append(chunk)
        if output.count > limit {
          if process.isRunning { process.terminate() }
          break
        }
      }
      process.waitUntilExit()
      guard process.terminationStatus == 0, output.count <= limit else {
        if prompt != nil { throw uncertain }
        throw Failure("Could not read T3 Code. Verify the local server and registered project.")
      }
      return output
    }.value
  }
}
