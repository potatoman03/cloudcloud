import Foundation
import JavaScriptCore

struct RouteInput: Codable {
  let id: String
  let title: String
  let status: String
  let aliases: [String]
  let provider: String
  let projectId: String
  let parentThreadId: String?
}

struct RoutingResult: Decodable {
  let action: String
  let threadId: String?
  let title: String
  let text: String
  let reason: String
  let provider: String?
  let tasks: [RoutingResult]
  let parentThreadId: String?
}

enum Router {
  private struct Request: Encodable {
    let projectId: String
    let text: String
    let threads: [RouteInput]
    let recentThreadId: String?
    let threadId: String?
  }

  private enum Failure: LocalizedError {
    case missingResource, loadFailed, routingFailed

    var errorDescription: String? {
      switch self {
      case .missingResource: return "The app is missing its routing module."
      case .loadFailed: return "The project router could not start."
      case .routingFailed: return "Could not route this project message."
      }
    }
  }

  static func decide(
    projectID: String, text: String, threads: [RouteInput], recent: String?, thread: String? = nil
  ) throws -> RoutingResult {
    guard let url = Bundle.main.url(forResource: "router", withExtension: "mjs") else {
      throw Failure.missingResource
    }
    // JSContext evaluates classic scripts. Adapt the one exported function
    // without interpolating any project or user data into executable code.
    let source = try String(contentsOf: url, encoding: .utf8)
      .replacingOccurrences(of: "export function route(", with: "function route(")
    let bridge = "\n;(payload) => JSON.stringify(route(JSON.parse(payload)))"
    guard let context = JSContext(),
      let decide = context.evaluateScript(source + bridge, withSourceURL: url),
      context.exception == nil, decide.isObject
    else {
      throw Failure.loadFailed
    }

    let request = Request(
      projectId: projectID, text: text,
      threads: threads.filter { $0.projectId == projectID },
      recentThreadId: recent, threadId: thread)
    let payload = String(decoding: try JSONEncoder().encode(request), as: UTF8.self)
    guard let result = decide.call(withArguments: [payload]),
      context.exception == nil, result.isString, let json = result.toString()
    else {
      throw Failure.routingFailed
    }
    return try JSONDecoder().decode(RoutingResult.self, from: Data(json.utf8))
  }
}
