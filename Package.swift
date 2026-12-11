// swift-tools-version: 5.10
import PackageDescription

let package = Package(
  name: "Cloudcloud", platforms: [.macOS(.v14)],
  products: [.executable(name: "Cloudcloud", targets: ["Cloudcloud"])],
  targets: [.executableTarget(name: "Cloudcloud")])
