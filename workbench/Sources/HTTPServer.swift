import Foundation
import Network

final class HTTPServer {
    let port: UInt16
    private let registry: ToolRegistry
    private let getToken: () -> String
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "palware.workbench.http", qos: .userInitiated)

    init(port: UInt16 = 9932, registry: ToolRegistry, getToken: @escaping () -> String) {
        self.port = port
        self.registry = registry
        self.getToken = getToken
    }

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        params.requiredLocalEndpoint = NWEndpoint.hostPort(host: .ipv4(.loopback), port: NWEndpoint.Port(rawValue: port)!)
        let listener = try NWListener(using: params)
        listener.newConnectionHandler = { [weak self] conn in
            self?.handleConnection(conn)
        }
        listener.start(queue: queue)
        self.listener = listener
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func handleConnection(_ conn: NWConnection) {
        conn.start(queue: queue)
        receiveHTTP(conn: conn, buffer: Data())
    }

    private func receiveHTTP(conn: NWConnection, buffer: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 262_144) { [weak self] data, _, isComplete, error in
            guard let self else { conn.cancel(); return }
            if error != nil { conn.cancel(); return }
            var acc = buffer
            if let data { acc.append(data) }
            if let parsed = self.tryParseRequest(acc) {
                self.dispatch(parsed, conn: conn)
                return
            }
            if isComplete || acc.count > 2_000_000 {
                self.sendResponse(conn: conn, status: "400 Bad Request", origin: nil, body: Data("{\"error\":\"Invalid request\"}".utf8))
                return
            }
            self.receiveHTTP(conn: conn, buffer: acc)
        }
    }

    private struct ParsedHTTP {
        let method: String
        let path: String
        let headers: [String: String]
        let body: Data
    }

    private func tryParseRequest(_ data: Data) -> ParsedHTTP? {
        let sep = Data("\r\n\r\n".utf8)
        guard let range = data.range(of: sep) else { return nil }
        guard let headStr = String(data: data[..<range.lowerBound], encoding: .utf8) else { return nil }
        let lines = headStr.components(separatedBy: "\r\n")
        guard let requestLine = lines.first else { return nil }
        let parts = requestLine.split(separator: " ", maxSplits: 2)
        guard parts.count >= 2 else { return nil }
        let method = String(parts[0]).uppercased()
        let path = String(parts[1]).split(separator: "?").first.map(String.init) ?? "/"

        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            if let idx = line.firstIndex(of: ":") {
                let k = line[..<idx].trimmingCharacters(in: .whitespaces).lowercased()
                let v = line[line.index(after: idx)...].trimmingCharacters(in: .whitespaces)
                headers[k] = v
            }
        }

        let bodyStart = range.upperBound
        let contentLength = Int(headers["content-length"] ?? "0") ?? 0
        guard data.count >= bodyStart + contentLength else { return nil }
        let body = data[bodyStart ..< (bodyStart + contentLength)]
        return ParsedHTTP(method: method, path: path, headers: headers, body: Data(body))
    }

    private func isAllowedOrigin(_ origin: String?) -> Bool {
        guard let origin, !origin.isEmpty else { return true }
        guard let url = URL(string: origin), let host = url.host?.lowercased() else { return false }
        if host == "localhost" || host == "127.0.0.1" || host == "::1" { return true }
        if url.scheme == "https" { return true }
        return false
    }

    private func isAuthorized(_ req: ParsedHTTP) -> Bool {
        let expected = getToken()
        guard let auth = req.headers["authorization"] else { return false }
        let prefix = "Bearer "
        guard auth.hasPrefix(prefix) else { return false }
        let provided = String(auth.dropFirst(prefix.count)).trimmingCharacters(in: .whitespaces)
        return provided.caseInsensitiveCompare(expected) == .orderedSame
    }

    private func dispatch(_ req: ParsedHTTP, conn: NWConnection) {
        let origin = req.headers["origin"]
        guard isAllowedOrigin(origin) else {
            sendJSON(conn: conn, status: "403 Forbidden", origin: nil, payload: ["error": "Origin not allowed"])
            return
        }

        if req.method == "OPTIONS" {
            sendResponse(conn: conn, status: "204 No Content", origin: origin, body: Data())
            return
        }

        if req.method == "GET" && req.path == "/health" {
            let tools = registry.statuses
            let installedCount = tools.filter { $0.installed }.count
            let payload: [String: Any] = [
                "ok": true,
                "name": "Palware Engineering Workbench",
                "version": "0.1.0",
                "port": Int(port),
                "installedCount": installedCount,
                "totalCount": tools.count,
            ]
            sendAnyJSON(conn: conn, status: "200 OK", origin: origin, payload: payload)
            return
        }

        guard isAuthorized(req) else {
            sendJSON(conn: conn, status: "401 Unauthorized", origin: origin, payload: ["error": "Invalid or missing pairing token"])
            return
        }

        if req.method == "GET" && req.path == "/tools" {
            sendEncodable(conn: conn, status: "200 OK", origin: origin, value: ["tools": registry.statuses])
            return
        }

        if req.method == "POST" && req.path == "/tools/rescan" {
            let updated = registry.scan()
            NotificationCenter.default.post(name: .workbenchToolsUpdated, object: nil)
            sendEncodable(conn: conn, status: "200 OK", origin: origin, value: ["tools": updated])
            return
        }

        if req.method == "POST" && req.path == "/run" {
            do {
                let runReq = try JSONDecoder().decode(RunRequest.self, from: req.body)
                let result = registry.run(request: runReq)
                sendEncodable(conn: conn, status: "200 OK", origin: origin, value: result)
            } catch {
                sendJSON(conn: conn, status: "400 Bad Request", origin: origin, payload: ["error": "Invalid run payload: \(error.localizedDescription)"])
            }
            return
        }

        sendJSON(conn: conn, status: "404 Not Found", origin: origin, payload: ["error": "Not found"])
    }

    private func sendEncodable<T: Encodable>(conn: NWConnection, status: String, origin: String?, value: T) {
        let data = (try? JSONEncoder().encode(value)) ?? Data("{}".utf8)
        sendResponse(conn: conn, status: status, origin: origin, body: data)
    }

    private func sendJSON(conn: NWConnection, status: String, origin: String?, payload: [String: String]) {
        let data = (try? JSONEncoder().encode(payload)) ?? Data("{}".utf8)
        sendResponse(conn: conn, status: status, origin: origin, body: data)
    }

    private func sendAnyJSON(conn: NWConnection, status: String, origin: String?, payload: [String: Any]) {
        let data = (try? JSONSerialization.data(withJSONObject: payload)) ?? Data("{}".utf8)
        sendResponse(conn: conn, status: status, origin: origin, body: data)
    }

    private func sendResponse(conn: NWConnection, status: String, origin: String?, body: Data) {
        var headers = [
            "HTTP/1.1 \(status)",
            "Content-Type: application/json; charset=utf-8",
            "Content-Length: \(body.count)",
            "Cache-Control: no-store",
            "Connection: close",
            "Access-Control-Allow-Methods: GET, POST, OPTIONS",
            "Access-Control-Allow-Headers: Authorization, Content-Type",
            "Access-Control-Allow-Private-Network: true",
        ]
        if let origin, !origin.isEmpty {
            headers.append("Access-Control-Allow-Origin: \(origin)")
            headers.append("Vary: Origin")
        } else {
            headers.append("Access-Control-Allow-Origin: *")
        }
        var packet = Data((headers.joined(separator: "\r\n") + "\r\n\r\n").utf8)
        packet.append(body)
        conn.send(content: packet, completion: .contentProcessed { _ in
            conn.cancel()
        })
    }
}

extension Notification.Name {
    static let workbenchToolsUpdated = Notification.Name("palware.workbench.toolsUpdated")
}
