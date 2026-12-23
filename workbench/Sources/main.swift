import AppKit
import Foundation
import Security

final class PairingTokenStore {
    private let fileURL: URL
    private(set) var token: String

    init() {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = appSupport.appendingPathComponent("PalwareWorkbench", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        self.fileURL = dir.appendingPathComponent("pairing-token.txt")
        if let existing = try? String(contentsOf: fileURL, encoding: .utf8)
            .trimmingCharacters(in: .whitespacesAndNewlines),
           !existing.isEmpty {
            self.token = existing
        } else {
            self.token = Self.generate()
            Self.save(token: self.token, to: fileURL)
        }
    }

    @discardableResult
    func rotate() -> String {
        token = Self.generate()
        Self.save(token: token, to: fileURL)
        return token
    }

    private static func generate() -> String {
        let alphabet = Array("ABCDEFGHJKLMNPQRSTUVWXYZ23456789")
        var bytes = [UInt8](repeating: 0, count: 8)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let chars = bytes.map { alphabet[Int($0) % alphabet.count] }
        return "PAL-" + String(chars[0..<4]) + "-" + String(chars[4..<8])
    }

    private static func save(token: String, to url: URL) {
        try? (token + "\n").write(to: url, atomically: true, encoding: .utf8)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
    }
}

final class WorkbenchPopoverViewController: NSViewController {
    private let registry: ToolRegistry
    private let tokenStore: PairingTokenStore
    private let port: UInt16
    private let onRescan: () -> Void
    private let onQuit: () -> Void

    private let stackView = NSStackView()
    private let summaryLabel = NSTextField(labelWithString: "")
    private let tokenField = NSTextField(labelWithString: "")
    private let copyFeedbackLabel = NSTextField(labelWithString: "")
    private let listStack = NSStackView()

    init(
        registry: ToolRegistry,
        tokenStore: PairingTokenStore,
        port: UInt16,
        onRescan: @escaping () -> Void,
        onQuit: @escaping () -> Void
    ) {
        self.registry = registry
        self.tokenStore = tokenStore
        self.port = port
        self.onRescan = onRescan
        self.onQuit = onQuit
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError() }

    override func loadView() {
        let root = NSView(frame: NSRect(x: 0, y: 0, width: 350, height: 470))
        self.view = root

        stackView.orientation = .vertical
        stackView.alignment = .leading
        stackView.spacing = 10
        stackView.edgeInsets = NSEdgeInsets(top: 14, left: 16, bottom: 14, right: 16)
        stackView.translatesAutoresizingMaskIntoConstraints = false
        root.addSubview(stackView)

        NSLayoutConstraint.activate([
            stackView.topAnchor.constraint(equalTo: root.topAnchor),
            stackView.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            stackView.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            stackView.bottomAnchor.constraint(equalTo: root.bottomAnchor),
        ])

        // Header
        let headerRow = NSStackView()
        headerRow.orientation = .horizontal
        headerRow.alignment = .centerY
        headerRow.spacing = 8

        let titleLabel = NSTextField(labelWithString: "Engineering Workbench")
        titleLabel.font = NSFont.systemFont(ofSize: 15, weight: .bold)

        let runningPill = NSTextField(labelWithString: "● 127.0.0.1:\(port)")
        runningPill.font = NSFont.monospacedSystemFont(ofSize: 11, weight: .medium)
        runningPill.textColor = NSColor.systemGreen

        headerRow.addArrangedSubview(titleLabel)
        headerRow.addArrangedSubview(NSView())
        headerRow.addArrangedSubview(runningPill)
        headerRow.translatesAutoresizingMaskIntoConstraints = false
        stackView.addArrangedSubview(headerRow)
        headerRow.widthAnchor.constraint(equalTo: stackView.widthAnchor, constant: -32).isActive = true

        summaryLabel.font = NSFont.systemFont(ofSize: 12)
        summaryLabel.textColor = .secondaryLabelColor
        stackView.addArrangedSubview(summaryLabel)

        // Pairing token card
        let tokenBox = NSBox()
        tokenBox.boxType = .custom
        tokenBox.cornerRadius = 8
        tokenBox.borderWidth = 1
        tokenBox.borderColor = NSColor.separatorColor
        tokenBox.fillColor = NSColor.controlBackgroundColor
        tokenBox.contentViewMargins = NSSize(width: 10, height: 8)
        tokenBox.translatesAutoresizingMaskIntoConstraints = false

        let tokenInner = NSStackView()
        tokenInner.orientation = .vertical
        tokenInner.alignment = .leading
        tokenInner.spacing = 6

        let tokenCaption = NSTextField(labelWithString: "PAIRING TOKEN")
        tokenCaption.font = NSFont.systemFont(ofSize: 10, weight: .semibold)
        tokenCaption.textColor = .secondaryLabelColor

        let tokenRow = NSStackView()
        tokenRow.orientation = .horizontal
        tokenRow.alignment = .centerY
        tokenRow.spacing = 6

        tokenField.font = NSFont.monospacedSystemFont(ofSize: 15, weight: .bold)
        tokenField.isSelectable = true

        let copyBtn = NSButton(title: "Copy", target: self, action: #selector(copyToken))
        copyBtn.bezelStyle = .rounded
        copyBtn.controlSize = .small

        let rotateBtn = NSButton(title: "New", target: self, action: #selector(rotateToken))
        rotateBtn.bezelStyle = .rounded
        rotateBtn.controlSize = .small

        tokenRow.addArrangedSubview(tokenField)
        tokenRow.addArrangedSubview(NSView())
        tokenRow.addArrangedSubview(copyBtn)
        tokenRow.addArrangedSubview(rotateBtn)

        copyFeedbackLabel.font = NSFont.systemFont(ofSize: 11)
        copyFeedbackLabel.textColor = .secondaryLabelColor
        copyFeedbackLabel.stringValue = "Paste this token in Palware Studio → Workbench"

        tokenInner.addArrangedSubview(tokenCaption)
        tokenInner.addArrangedSubview(tokenRow)
        tokenInner.addArrangedSubview(copyFeedbackLabel)
        tokenBox.contentView = tokenInner

        stackView.addArrangedSubview(tokenBox)
        tokenBox.widthAnchor.constraint(equalTo: stackView.widthAnchor, constant: -32).isActive = true

        // Tools list
        let toolsHeader = NSTextField(labelWithString: "ENGINEERING TOOLS")
        toolsHeader.font = NSFont.systemFont(ofSize: 10, weight: .semibold)
        toolsHeader.textColor = .secondaryLabelColor
        stackView.addArrangedSubview(toolsHeader)

        listStack.orientation = .vertical
        listStack.alignment = .leading
        listStack.spacing = 6
        listStack.translatesAutoresizingMaskIntoConstraints = false
        stackView.addArrangedSubview(listStack)
        listStack.widthAnchor.constraint(equalTo: stackView.widthAnchor, constant: -32).isActive = true

        // Footer buttons
        let divider = NSBox()
        divider.boxType = .separator
        stackView.addArrangedSubview(divider)
        divider.widthAnchor.constraint(equalTo: stackView.widthAnchor, constant: -32).isActive = true

        let footer = NSStackView()
        footer.orientation = .horizontal
        footer.alignment = .centerY
        footer.spacing = 8

        let rescanBtn = NSButton(title: "Rescan", target: self, action: #selector(handleRescan))
        rescanBtn.bezelStyle = .rounded

        let quitBtn = NSButton(title: "Quit Workbench", target: self, action: #selector(handleQuit))
        quitBtn.bezelStyle = .rounded

        footer.addArrangedSubview(rescanBtn)
        footer.addArrangedSubview(NSView())
        footer.addArrangedSubview(quitBtn)
        stackView.addArrangedSubview(footer)
        footer.widthAnchor.constraint(equalTo: stackView.widthAnchor, constant: -32).isActive = true

        reload()
    }

    func reload() {
        let statuses = registry.statuses
        let installedCount = statuses.filter { $0.installed }.count
        summaryLabel.stringValue = "\(installedCount) of \(statuses.count) engineering apps installed"
        tokenField.stringValue = tokenStore.token

        for sub in listStack.arrangedSubviews {
            listStack.removeArrangedSubview(sub)
            sub.removeFromSuperview()
        }

        for item in statuses {
            let row = makeToolRow(item)
            listStack.addArrangedSubview(row)
            row.widthAnchor.constraint(equalTo: listStack.widthAnchor).isActive = true
        }
    }

    private func makeToolRow(_ status: ToolStatus) -> NSView {
        let row = NSStackView()
        row.orientation = .horizontal
        row.alignment = .centerY
        row.spacing = 10
        row.translatesAutoresizingMaskIntoConstraints = false

        let iconView = NSImageView(image: registry.icon(for: status))
        iconView.imageScaling = .scaleProportionallyUpOrDown
        iconView.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            iconView.widthAnchor.constraint(equalToConstant: 24),
            iconView.heightAnchor.constraint(equalToConstant: 24),
        ])

        let textCol = NSStackView()
        textCol.orientation = .vertical
        textCol.alignment = .leading
        textCol.spacing = 1

        let nameLabel = NSTextField(labelWithString: status.name)
        nameLabel.font = NSFont.systemFont(ofSize: 13, weight: .medium)

        let subText = status.installed
            ? (status.version ?? status.path ?? "Installed")
            : "Missing · \(status.installHint)"
        let subLabel = NSTextField(labelWithString: subText)
        subLabel.font = NSFont.systemFont(ofSize: 11)
        subLabel.textColor = .secondaryLabelColor
        subLabel.lineBreakMode = .byTruncatingTail
        subLabel.maximumNumberOfLines = 1
        subLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        textCol.addArrangedSubview(nameLabel)
        textCol.addArrangedSubview(subLabel)

        let dot = NSView()
        dot.wantsLayer = true
        dot.layer?.cornerRadius = 5
        dot.layer?.backgroundColor = (status.installed ? NSColor.systemGreen : NSColor.systemRed).cgColor
        dot.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            dot.widthAnchor.constraint(equalToConstant: 10),
            dot.heightAnchor.constraint(equalToConstant: 10),
        ])

        row.addArrangedSubview(iconView)
        row.addArrangedSubview(textCol)
        row.addArrangedSubview(NSView())
        row.addArrangedSubview(dot)
        return row
    }

    @objc private func copyToken() {
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(tokenStore.token, forType: .string)
        copyFeedbackLabel.stringValue = "Copied pairing token to clipboard."
    }

    @objc private func rotateToken() {
        let next = tokenStore.rotate()
        tokenField.stringValue = next
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(next, forType: .string)
        copyFeedbackLabel.stringValue = "Generated new token & copied to clipboard."
    }

    @objc private func handleRescan() {
        onRescan()
    }

    @objc private func handleQuit() {
        onQuit()
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private let port: UInt16 = 9932
    private let registry = ToolRegistry()
    private let tokenStore = PairingTokenStore()
    private var server: HTTPServer?
    private var statusItem: NSStatusItem!
    private let popover = NSPopover()
    private var popoverVC: WorkbenchPopoverViewController!

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        registry.quickScan()

        server = HTTPServer(port: port, registry: registry, getToken: { [weak self] in
            self?.tokenStore.token ?? ""
        })
        do {
            try server?.start()
        } catch {
            NSLog("Palware Workbench HTTP server failed to start on port \(port): \(error)")
        }

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        updateStatusItemAppearance()

        popoverVC = WorkbenchPopoverViewController(
            registry: registry,
            tokenStore: tokenStore,
            port: port,
            onRescan: { [weak self] in self?.rescan() },
            onQuit: { NSApp.terminate(nil) }
        )
        popover.contentViewController = popoverVC
        popover.behavior = .transient

        NotificationCenter.default.addObserver(
            forName: .workbenchToolsUpdated,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.updateStatusItemAppearance()
            self?.popoverVC.reload()
        }

        if let button = statusItem.button {
            button.target = self
            button.action = #selector(togglePopover(_:))
        }

        rescan()
    }

    private func updateStatusItemAppearance() {
        guard let button = statusItem.button else { return }
        let statuses = registry.statuses
        let installed = statuses.filter { $0.installed }.count
        let img = NSImage(systemSymbolName: "wrench.and.screwdriver.fill", accessibilityDescription: "Engineering Workbench")
        img?.isTemplate = true
        button.image = img
        button.imagePosition = .imageLeading
        button.title = statuses.isEmpty ? " …" : " \(installed)/\(statuses.count)"
        button.toolTip = "Palware Engineering Workbench (127.0.0.1:\(port))"
    }

    private func rescan() {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let self else { return }
            _ = self.registry.scan()
            DispatchQueue.main.async {
                self.updateStatusItemAppearance()
                self.popoverVC.reload()
            }
        }
    }

    @objc private func togglePopover(_ sender: AnyObject?) {
        guard let button = statusItem.button else { return }
        if popover.isShown {
            popover.performClose(sender)
        } else {
            popoverVC.reload()
            popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
            NSApp.activate(ignoringOtherApps: true)
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        server?.stop()
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
