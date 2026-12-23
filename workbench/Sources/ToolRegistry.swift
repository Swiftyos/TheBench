import AppKit
import Foundation

struct ToolSpec {
    let id: String
    let name: String
    let category: String
    let symbolName: String
    let candidateBinaries: [String]
    let candidateApps: [String]
    let versionArgs: [String]
    let installHint: String
    let installUrl: String
}

struct ToolStatus: Codable {
    let id: String
    let name: String
    let category: String
    let symbolName: String
    let installed: Bool
    let version: String?
    let path: String?
    let appPath: String?
    let installHint: String
    let installUrl: String
}

struct RunResult: Codable {
    let ok: Bool
    let exitCode: Int32
    let stdout: String
    let stderr: String
    let artifacts: [RunArtifact]
    let error: String?
}

struct RunArtifact: Codable {
    let name: String
    let content: String
    let encoding: String
}

struct RunInputFile: Codable {
    let name: String
    let content: String
}

struct RunRequest: Codable {
    let tool: String
    let args: [String]
    let files: [RunInputFile]?
    let timeoutMs: Int?
}

final class ToolRegistry {
    static let specs: [ToolSpec] = [
        ToolSpec(
            id: "openscad",
            name: "OpenSCAD",
            category: "CAD",
            symbolName: "cube.transparent",
            candidateBinaries: [
                "/opt/homebrew/bin/openscad",
                "/usr/local/bin/openscad",
                "/Applications/OpenSCAD.app/Contents/MacOS/OpenSCAD",
            ],
            candidateApps: [
                "/Applications/OpenSCAD.app",
            ],
            versionArgs: ["--version"],
            installHint: "brew install --cask openscad",
            installUrl: "https://openscad.org/downloads.html"
        ),
        ToolSpec(
            id: "freecad",
            name: "FreeCAD",
            category: "CAD",
            symbolName: "gearshape.2",
            candidateBinaries: [
                "/Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd",
                "/Applications/FreeCAD.app/Contents/MacOS/FreeCADCmd",
                "/opt/homebrew/bin/freecadcmd",
                "/usr/local/bin/freecadcmd",
            ],
            candidateApps: [
                "/Applications/FreeCAD.app",
            ],
            versionArgs: ["--version"],
            installHint: "brew install --cask freecad",
            installUrl: "https://www.freecad.org/downloads.php"
        ),
        ToolSpec(
            id: "kicad",
            name: "KiCad",
            category: "Electronics",
            symbolName: "cpu",
            candidateBinaries: [
                "/opt/homebrew/bin/kicad-cli",
                "/usr/local/bin/kicad-cli",
                "/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli",
                "/Applications/KiCad.app/Contents/MacOS/kicad-cli",
            ],
            candidateApps: [
                "/Applications/KiCad/KiCad.app",
                "/Applications/KiCad.app",
            ],
            versionArgs: ["--version"],
            installHint: "brew install --cask kicad",
            installUrl: "https://www.kicad.org/download/"
        ),
        ToolSpec(
            id: "blender",
            name: "Blender",
            category: "Render",
            symbolName: "camera.aperture",
            candidateBinaries: [
                "/Applications/Blender.app/Contents/MacOS/Blender",
                "/opt/homebrew/bin/blender",
                "/usr/local/bin/blender",
            ],
            candidateApps: [
                "/Applications/Blender.app",
            ],
            versionArgs: ["--version"],
            installHint: "brew install --cask blender",
            installUrl: "https://www.blender.org/download/"
        ),
        ToolSpec(
            id: "python3",
            name: "Python 3",
            category: "Scripting",
            symbolName: "terminal",
            candidateBinaries: [
                "/opt/homebrew/bin/python3",
                "/usr/local/bin/python3",
                "/usr/bin/python3",
            ],
            candidateApps: [],
            versionArgs: ["--version"],
            installHint: "brew install python",
            installUrl: "https://www.python.org/downloads/"
        ),
        ToolSpec(
            id: "ffmpeg",
            name: "FFmpeg",
            category: "Media",
            symbolName: "film",
            candidateBinaries: [
                "/opt/homebrew/bin/ffmpeg",
                "/opt/homebrew/opt/ffmpeg@6/bin/ffmpeg",
                "/usr/local/bin/ffmpeg",
            ],
            candidateApps: [],
            versionArgs: ["-version"],
            installHint: "brew install ffmpeg",
            installUrl: "https://ffmpeg.org/download.html"
        ),
        ToolSpec(
            id: "slicer",
            name: "PrusaSlicer / OrcaSlicer",
            category: "CAM / 3D Print",
            symbolName: "printer.filled.and.paper",
            candidateBinaries: [
                "/Applications/PrusaSlicer.app/Contents/MacOS/PrusaSlicer",
                "/Applications/Original Prusa Drivers/PrusaSlicer.app/Contents/MacOS/PrusaSlicer",
                "/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer",
                "/Applications/BambuStudio.app/Contents/MacOS/BambuStudio",
                "/opt/homebrew/bin/prusa-slicer",
            ],
            candidateApps: [
                "/Applications/PrusaSlicer.app",
                "/Applications/OrcaSlicer.app",
                "/Applications/BambuStudio.app",
            ],
            versionArgs: ["--help"],
            installHint: "brew install --cask prusaslicer",
            installUrl: "https://www.prusa3d.com/page/prusaslicer_424/"
        ),
    ]

    private let lock = NSLock()
    private var cached: [ToolStatus] = []

    var statuses: [ToolStatus] {
        lock.lock()
        defer { lock.unlock() }
        return cached
    }

    func quickScan() {
        let fm = FileManager.default
        let appEntries = (try? fm.contentsOfDirectory(atPath: "/Applications")) ?? []
        let initial = Self.specs.map { spec -> ToolStatus in
            let appPath = findApp(spec: spec, appEntries: appEntries, fm: fm)
            let binPath = findBinary(spec: spec, appPath: appPath, fm: fm)
            return ToolStatus(
                id: spec.id,
                name: spec.name,
                category: spec.category,
                symbolName: spec.symbolName,
                installed: binPath != nil || appPath != nil,
                version: nil,
                path: binPath,
                appPath: appPath,
                installHint: spec.installHint,
                installUrl: spec.installUrl
            )
        }
        lock.lock()
        cached = initial
        lock.unlock()
    }

    @discardableResult
    func scan() -> [ToolStatus] {
        let fm = FileManager.default
        let appEntries = (try? fm.contentsOfDirectory(atPath: "/Applications")) ?? []
        var results = [ToolStatus?](repeating: nil, count: Self.specs.count)
        let writeLock = NSLock()
        DispatchQueue.concurrentPerform(iterations: Self.specs.count) { idx in
            let spec = Self.specs[idx]
            let appPath = self.findApp(spec: spec, appEntries: appEntries, fm: FileManager.default)
            let binPath = self.findBinary(spec: spec, appPath: appPath, fm: FileManager.default)
            let installed = binPath != nil || appPath != nil
            let version = binPath.flatMap { self.probeVersion(binary: $0, args: spec.versionArgs) }
            let status = ToolStatus(
                id: spec.id,
                name: spec.name,
                category: spec.category,
                symbolName: spec.symbolName,
                installed: installed,
                version: version,
                path: binPath,
                appPath: appPath,
                installHint: spec.installHint,
                installUrl: spec.installUrl
            )
            writeLock.lock()
            results[idx] = status
            writeLock.unlock()
        }
        let finalResults = results.compactMap { $0 }
        lock.lock()
        cached = finalResults
        lock.unlock()
        return finalResults
    }

    func icon(for status: ToolStatus) -> NSImage {
        if let appPath = status.appPath, FileManager.default.fileExists(atPath: appPath) {
            let icon = NSWorkspace.shared.icon(forFile: appPath)
            icon.size = NSSize(width: 24, height: 24)
            return icon
        }
        if let img = NSImage(systemSymbolName: status.symbolName, accessibilityDescription: status.name) {
            let config = NSImage.SymbolConfiguration(pointSize: 16, weight: .medium)
            return img.withSymbolConfiguration(config) ?? img
        }
        return NSImage(size: NSSize(width: 24, height: 24))
    }

    func run(request: RunRequest) -> RunResult {
        guard let status = statuses.first(where: { $0.id == request.tool }) else {
            return RunResult(ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Unknown tool: \(request.tool)")
        }
        guard status.installed, let bin = status.path else {
            return RunResult(ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "\(status.name) is not installed on this machine.")
        }

        let fm = FileManager.default
        let runDir = fm.temporaryDirectory.appendingPathComponent("palware-run-\(UUID().uuidString)", isDirectory: true)
        do {
            try fm.createDirectory(at: runDir, withIntermediateDirectories: true)
        } catch {
            return RunResult(ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Could not create temp run directory.")
        }
        defer { try? fm.removeItem(at: runDir) }

        var inputNames = Set<String>()
        if let files = request.files {
            for file in files {
                guard isSafeFilename(file.name) else {
                    return RunResult(ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Invalid filename: \(file.name)")
                }
                let dest = runDir.appendingPathComponent(file.name)
                do {
                    try file.content.write(to: dest, atomically: true, encoding: .utf8)
                    inputNames.insert(file.name)
                } catch {
                    return RunResult(ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Could not write input file \(file.name)")
                }
            }
        }

        let process = Process()
        process.executableURL = URL(fileURLWithPath: bin)
        process.arguments = request.args
        process.currentDirectoryURL = runDir
        var env = ProcessInfo.processInfo.environment
        let extraPath = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
        env["PATH"] = extraPath + ":" + (env["PATH"] ?? "")
        process.environment = env

        let outPipe = Pipe()
        let errPipe = Pipe()
        process.standardOutput = outPipe
        process.standardError = errPipe

        let timeoutSec = min(max(Double(request.timeoutMs ?? 60_000) / 1000.0, 1.0), 120.0)
        do {
            try process.run()
        } catch {
            return RunResult(ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Failed to launch \(status.name): \(error.localizedDescription)")
        }

        let sema = DispatchSemaphore(value: 0)
        process.terminationHandler = { _ in sema.signal() }
        let timedOut = sema.wait(timeout: .now() + timeoutSec) == .timedOut
        if timedOut {
            process.terminate()
            _ = sema.wait(timeout: .now() + 2.0)
        }

        let stdoutData = outPipe.fileHandleForReading.readDataToEndOfFile()
        let stderrData = errPipe.fileHandleForReading.readDataToEndOfFile()
        let stdout = String(data: stdoutData.prefix(64_000), encoding: .utf8) ?? ""
        let stderr = String(data: stderrData.prefix(64_000), encoding: .utf8) ?? ""

        if timedOut {
            return RunResult(ok: false, exitCode: -1, stdout: stdout, stderr: stderr, artifacts: [], error: "Timed out after \(Int(timeoutSec))s.")
        }

        var artifacts: [RunArtifact] = []
        if let produced = try? fm.contentsOfDirectory(atPath: runDir.path) {
            for name in produced.sorted() where !inputNames.contains(name) && !name.hasPrefix(".") {
                let url = runDir.appendingPathComponent(name)
                guard let attrs = try? fm.attributesOfItem(atPath: url.path),
                      let size = attrs[.size] as? Int,
                      size <= 500_000,
                      let data = try? Data(contentsOf: url) else { continue }
                if isTextArtifact(name), let text = String(data: data, encoding: .utf8) {
                    artifacts.append(RunArtifact(name: name, content: text, encoding: "utf8"))
                } else {
                    artifacts.append(RunArtifact(name: name, content: data.base64EncodedString(), encoding: "base64"))
                }
            }
        }

        return RunResult(
            ok: process.terminationStatus == 0,
            exitCode: process.terminationStatus,
            stdout: stdout,
            stderr: stderr,
            artifacts: artifacts,
            error: process.terminationStatus == 0 ? nil : "\(status.name) exited with status \(process.terminationStatus)"
        )
    }

    private func isSafeFilename(_ name: String) -> Bool {
        !name.isEmpty && name.count <= 160 && !name.contains("/") && !name.contains("\\") && !name.hasPrefix(".")
    }

    private func isTextArtifact(_ name: String) -> Bool {
        let ext = URL(fileURLWithPath: name).pathExtension.lowercased()
        return ["md", "txt", "csv", "json", "svg", "html", "htm", "scad", "py", "step", "stp", "obj", "gcode"].contains(ext)
    }

    private func findApp(spec: ToolSpec, appEntries: [String], fm: FileManager) -> String? {
        for path in spec.candidateApps {
            if fm.fileExists(atPath: path) { return path }
        }
        // Match versioned apps like OpenSCAD-2021.01.app
        let prefix: String
        switch spec.id {
        case "openscad": prefix = "openscad"
        case "freecad": prefix = "freecad"
        case "blender": prefix = "blender"
        case "slicer": prefix = "prusaslicer"
        default: return nil
        }
        if let match = appEntries.first(where: { $0.lowercased().hasPrefix(prefix) && $0.hasSuffix(".app") }) {
            return "/Applications/\(match)"
        }
        return nil
    }

    private func findBinary(spec: ToolSpec, appPath: String?, fm: FileManager) -> String? {
        for path in spec.candidateBinaries {
            if fm.isExecutableFile(atPath: path) { return path }
        }
        if let appPath = appPath {
            let macOSDir = URL(fileURLWithPath: appPath).appendingPathComponent("Contents/MacOS")
            if let files = try? fm.contentsOfDirectory(atPath: macOSDir.path) {
                for name in files {
                    let full = macOSDir.appendingPathComponent(name).path
                    if fm.isExecutableFile(atPath: full) { return full }
                }
            }
        }
        return which(spec.id == "kicad" ? "kicad-cli" : spec.id)
    }

    private func which(_ cmd: String) -> String? {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/which")
        process.arguments = [cmd]
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:" + (env["PATH"] ?? "")
        process.environment = env
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = Pipe()
        do {
            try process.run()
            process.waitUntilExit()
            guard process.terminationStatus == 0 else { return nil }
            let out = String(data: pipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8)?
                .trimmingCharacters(in: .whitespacesAndNewlines)
            return (out?.isEmpty == false) ? out : nil
        } catch {
            return nil
        }
    }

    private func probeVersion(binary: String, args: [String]) -> String? {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: binary)
        process.arguments = args
        let outPipe = Pipe()
        let errPipe = Pipe()
        process.standardOutput = outPipe
        process.standardError = errPipe
        do {
            try process.run()
        } catch {
            return nil
        }
        let sema = DispatchSemaphore(value: 0)
        process.terminationHandler = { _ in sema.signal() }
        if sema.wait(timeout: .now() + 3.0) == .timedOut {
            process.terminate()
            return nil
        }
        let out = String(data: outPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
        let err = String(data: errPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
        let combined = (out + "\n" + err)
            .split(separator: "\n")
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .first(where: { !$0.isEmpty })
        guard let line = combined else { return nil }
        return String(line.prefix(64))
    }
}
