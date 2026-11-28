using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

namespace CampusTrace
{
    public class HttpReq
    {
        public string Method;
        public string Path;
        public Dictionary<string, string> Query;
        public Dictionary<string, string> Headers;
        public string Body;
    }

    public static class Program
    {
        private static readonly object DbLock = new object();
        private static string BaseDir;
        private static string PublicDir;
        private static string DbFilePath;
        private static DatabaseState Db;
        private static readonly Random Rng = new Random();

        private static JavaScriptSerializer CreateSerializer()
        {
            JavaScriptSerializer ser = new JavaScriptSerializer();
            ser.MaxJsonLength = 20 * 1024 * 1024;
            return ser;
        }

        public static void Main(string[] args)
        {
            int port = 3000;
            string customDir = "";
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i] == "--port" && i + 1 < args.Length)
                {
                    int parsed;
                    if (int.TryParse(args[i + 1], out parsed))
                    {
                        port = parsed;
                    }
                }
                else if (args[i] == "--dir" && i + 1 < args.Length)
                {
                    customDir = args[i + 1];
                }
            }

            if (!string.IsNullOrEmpty(customDir) && Directory.Exists(customDir))
            {
                BaseDir = customDir;
            }
            else
            {
                BaseDir = AppDomain.CurrentDomain.BaseDirectory;
                if (!Directory.Exists(Path.Combine(BaseDir, "public")) && Directory.Exists(Path.Combine(Directory.GetCurrentDirectory(), "public")))
                {
                    BaseDir = Directory.GetCurrentDirectory();
                }
            }
            PublicDir = Path.Combine(BaseDir, "public");
            string dataDir = Path.Combine(BaseDir, "data");
            if (!Directory.Exists(dataDir))
            {
                Directory.CreateDirectory(dataDir);
            }
            DbFilePath = Path.Combine(dataDir, "db.json");

            LoadOrSeedDatabase();

            TcpListener ipv4 = new TcpListener(IPAddress.Loopback, port);
            ipv4.Start();

            TcpListener ipv6 = null;
            try
            {
                ipv6 = new TcpListener(IPAddress.IPv6Loopback, port);
                ipv6.Start();
            }
            catch
            {
                ipv6 = null;
            }

            Console.WriteLine("=================================================");
            Console.WriteLine("  CampusTrace Lost & Found Portal Server Running ");
            Console.WriteLine(string.Format("  URL: http://localhost:{0}/", port));
            Console.WriteLine(string.Format("  DB : {0}", DbFilePath));
            Console.WriteLine("  Press Ctrl+C to stop.");
            Console.WriteLine("=================================================");

            if (ipv6 != null)
            {
                Thread t6 = new Thread(delegate() { AcceptLoop(ipv6); });
                t6.IsBackground = true;
                t6.Start();
            }

            AcceptLoop(ipv4);
        }

        private static void AcceptLoop(TcpListener listener)
        {
            while (true)
            {
                try
                {
                    TcpClient client = listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(delegate(object state)
                    {
                        HandleClient((TcpClient)state);
                    }, client);
                }
                catch (SocketException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine("Accept error: " + ex.Message);
                }
            }
        }

        private static void HandleClient(TcpClient client)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 15000;
                    client.SendTimeout = 15000;
                    NetworkStream stream = client.GetStream();
                    HttpReq req = ReadHttpRequest(stream);
                    if (req == null) return;

                    if (req.Method == "OPTIONS")
                    {
                        WriteResponse(stream, 204, "text/plain; charset=utf-8", new byte[0]);
                        return;
                    }

                    if (req.Path.StartsWith("/api/"))
                    {
                        RouteApi(req, stream);
                    }
                    else
                    {
                        ServeStatic(req.Path, stream);
                    }
                }
                catch (Exception ex)
                {
                    try
                    {
                        NetworkStream s = client.GetStream();
                        SendJson(s, 500, Dict("error", "Internal server error: " + ex.Message));
                    }
                    catch { }
                }
            }
        }

        private static HttpReq ReadHttpRequest(NetworkStream stream)
        {
            MemoryStream headerBuf = new MemoryStream();
            byte[] one = new byte[1];
            int matchState = 0;
            while (headerBuf.Length < 65536)
            {
                int read = stream.Read(one, 0, 1);
                if (read <= 0) return null;
                headerBuf.WriteByte(one[0]);
                byte b = one[0];
                if (matchState == 0 && b == '\r') matchState = 1;
                else if (matchState == 1 && b == '\n') matchState = 2;
                else if (matchState == 2 && b == '\r') matchState = 3;
                else if (matchState == 3 && b == '\n') break;
                else matchState = (b == '\r') ? 1 : 0;
            }

            string headerText = Encoding.ASCII.GetString(headerBuf.ToArray());
            string[] lines = headerText.Split(new string[] { "\r\n" }, StringSplitOptions.RemoveEmptyEntries);
            if (lines.Length == 0) return null;

            string[] reqLine = lines[0].Split(' ');
            if (reqLine.Length < 2) return null;

            HttpReq req = new HttpReq();
            req.Method = reqLine[0].Trim().ToUpperInvariant();
            string rawTarget = reqLine[1].Trim();
            req.Query = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            req.Headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

            int qIdx = rawTarget.IndexOf('?');
            if (qIdx >= 0)
            {
                req.Path = rawTarget.Substring(0, qIdx);
                string qStr = rawTarget.Substring(qIdx + 1);
                string[] pairs = qStr.Split('&');
                for (int i = 0; i < pairs.Length; i++)
                {
                    if (string.IsNullOrEmpty(pairs[i])) continue;
                    int eq = pairs[i].IndexOf('=');
                    if (eq >= 0)
                    {
                        string k = Uri.UnescapeDataString(pairs[i].Substring(0, eq).Replace('+', ' '));
                        string v = Uri.UnescapeDataString(pairs[i].Substring(eq + 1).Replace('+', ' '));
                        req.Query[k] = v;
                    }
                    else
                    {
                        req.Query[Uri.UnescapeDataString(pairs[i])] = "";
                    }
                }
            }
            else
            {
                req.Path = rawTarget;
            }

            for (int i = 1; i < lines.Length; i++)
            {
                int colon = lines[i].IndexOf(':');
                if (colon > 0)
                {
                    string hName = lines[i].Substring(0, colon).Trim();
                    string hVal = lines[i].Substring(colon + 1).Trim();
                    req.Headers[hName] = hVal;
                }
            }

            int contentLength = 0;
            if (req.Headers.ContainsKey("Content-Length"))
            {
                int.TryParse(req.Headers["Content-Length"], out contentLength);
            }

            if (contentLength > 0 && contentLength <= 20 * 1024 * 1024)
            {
                byte[] bodyBytes = new byte[contentLength];
                int offset = 0;
                while (offset < contentLength)
                {
                    int n = stream.Read(bodyBytes, offset, contentLength - offset);
                    if (n <= 0) break;
                    offset += n;
                }
                req.Body = Encoding.UTF8.GetString(bodyBytes, 0, offset);
            }
            else
            {
                req.Body = "";
            }

            return req;
        }

        private static void WriteResponse(NetworkStream stream, int statusCode, string contentType, byte[] body)
        {
            string reason = "OK";
            if (statusCode == 201) reason = "Created";
            else if (statusCode == 204) reason = "No Content";
            else if (statusCode == 400) reason = "Bad Request";
            else if (statusCode == 401) reason = "Unauthorized";
            else if (statusCode == 403) reason = "Forbidden";
            else if (statusCode == 404) reason = "Not Found";
            else if (statusCode == 409) reason = "Conflict";
            else if (statusCode == 500) reason = "Internal Server Error";

            StringBuilder sb = new StringBuilder();
            sb.Append(string.Format("HTTP/1.1 {0} {1}\r\n", statusCode, reason));
            sb.Append(string.Format("Content-Type: {0}\r\n", contentType));
            sb.Append(string.Format("Content-Length: {0}\r\n", body.Length));
            sb.Append("Access-Control-Allow-Origin: *\r\n");
            sb.Append("Access-Control-Allow-Headers: Content-Type, X-Auth-Token, Authorization\r\n");
            sb.Append("Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS\r\n");
            sb.Append("Cache-Control: no-store\r\n");
            sb.Append("Connection: close\r\n\r\n");

            byte[] headerBytes = Encoding.ASCII.GetBytes(sb.ToString());
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (body.Length > 0)
            {
                stream.Write(body, 0, body.Length);
            }
            stream.Flush();
        }

        private static void LoadOrSeedDatabase()
        {
            lock (DbLock)
            {
                if (File.Exists(DbFilePath))
                {
                    try
                    {
                        string json = File.ReadAllText(DbFilePath, Encoding.UTF8);
                        DatabaseState loaded = CreateSerializer().Deserialize<DatabaseState>(json);
                        if (loaded != null && loaded.zones != null && loaded.zones.Count > 0)
                        {
                            if (loaded.users == null) loaded.users = new List<UserRecord>();
                            if (loaded.sessions == null) loaded.sessions = new List<SessionRecord>();
                            if (loaded.items == null) loaded.items = new List<ItemRecord>();
                            if (loaded.claims == null) loaded.claims = new List<ClaimRecord>();
                            Db = loaded;
                            return;
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.Error.WriteLine("Failed to load db.json, reseeding: " + ex.Message);
                    }
                }
                Db = SeedData.CreateInitialDatabase();
                SaveDatabaseUnsafe();
            }
        }

        private static void SaveDatabaseUnsafe()
        {
            string json = CreateSerializer().Serialize(Db);
            File.WriteAllText(DbFilePath, json, new UTF8Encoding(false));
        }

        private static void RouteApi(HttpReq req, NetworkStream stream)
        {
            string path = req.Path;
            string method = req.Method;

            if (path == "/api/health" && method == "GET")
            {
                lock (DbLock)
                {
                    SendJson(stream, 200, Dict(
                        "status", "ok",
                        "itemsCount", Db.items.Count,
                        "claimsCount", Db.claims.Count,
                        "zonesCount", Db.zones.Count
                    ));
                }
                return;
            }

            if (path == "/api/zones" && method == "GET")
            {
                lock (DbLock)
                {
                    SendJson(stream, 200, Dict("zones", Db.zones));
                }
                return;
            }

            if (path == "/api/auth/login" && method == "POST")
            {
                Dictionary<string, object> body = ParseJsonBody(req.Body);
                string email = GetString(body, "email", "").Trim().ToLowerInvariant();
                string password = GetString(body, "password", "");
                if (string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password))
                {
                    SendJson(stream, 400, Dict("error", "Email and password are required."));
                    return;
                }

                string hash = SeedData.HashPassword(password);
                lock (DbLock)
                {
                    UserRecord found = null;
                    for (int i = 0; i < Db.users.Count; i++)
                    {
                        if (string.Equals(Db.users[i].email, email, StringComparison.OrdinalIgnoreCase))
                        {
                            found = Db.users[i];
                            break;
                        }
                    }

                    if (found == null || found.passwordHash != hash)
                    {
                        SendJson(stream, 401, Dict("error", "Invalid college email or password."));
                        return;
                    }

                    string token = Guid.NewGuid().ToString("N");
                    Db.sessions.Add(new SessionRecord
                    {
                        token = token,
                        userId = found.id,
                        createdAt = DateTime.UtcNow.ToString("o")
                    });
                    SaveDatabaseUnsafe();
                    SendJson(stream, 200, Dict("token", token, "user", SanitizeUser(found)));
                }
                return;
            }

            if (path == "/api/auth/register" && method == "POST")
            {
                Dictionary<string, object> body = ParseJsonBody(req.Body);
                string name = GetString(body, "name", "").Trim();
                string email = GetString(body, "email", "").Trim().ToLowerInvariant();
                string password = GetString(body, "password", "");
                string studentId = GetString(body, "studentId", "").Trim().ToUpperInvariant();
                string department = GetString(body, "department", "General Studies").Trim();

                if (string.IsNullOrEmpty(name) || string.IsNullOrEmpty(email) || string.IsNullOrEmpty(password))
                {
                    SendJson(stream, 400, Dict("error", "Name, college email, and password are required."));
                    return;
                }
                if (!email.Contains("@") || (!email.EndsWith(".edu") && !email.EndsWith(".ac.in") && !email.Contains("campus")))
                {
                    SendJson(stream, 400, Dict("error", "Please use a valid college email address (e.g. name@campus.edu or .ac.in)."));
                    return;
                }
                if (password.Length < 4)
                {
                    SendJson(stream, 400, Dict("error", "Password must be at least 4 characters."));
                    return;
                }

                lock (DbLock)
                {
                    for (int i = 0; i < Db.users.Count; i++)
                    {
                        if (string.Equals(Db.users[i].email, email, StringComparison.OrdinalIgnoreCase))
                        {
                            SendJson(stream, 409, Dict("error", "An account with this college email already exists."));
                            return;
                        }
                    }

                    UserRecord user = new UserRecord
                    {
                        id = "USR-" + (100 + Db.users.Count + 1),
                        name = name,
                        email = email,
                        passwordHash = SeedData.HashPassword(password),
                        role = "student",
                        studentId = string.IsNullOrEmpty(studentId) ? ("STU-" + Rng.Next(1000, 9999)) : studentId,
                        department = string.IsNullOrEmpty(department) ? "Computer Science" : department,
                        createdAt = DateTime.UtcNow.ToString("o")
                    };
                    Db.users.Add(user);

                    string token = Guid.NewGuid().ToString("N");
                    Db.sessions.Add(new SessionRecord
                    {
                        token = token,
                        userId = user.id,
                        createdAt = DateTime.UtcNow.ToString("o")
                    });
                    SaveDatabaseUnsafe();
                    SendJson(stream, 201, Dict("token", token, "user", SanitizeUser(user)));
                }
                return;
            }

            if (path == "/api/auth/logout" && method == "POST")
            {
                string token = ExtractToken(req);
                if (!string.IsNullOrEmpty(token))
                {
                    lock (DbLock)
                    {
                        Db.sessions.RemoveAll(delegate(SessionRecord s) { return s.token == token; });
                        SaveDatabaseUnsafe();
                    }
                }
                SendJson(stream, 200, Dict("ok", true));
                return;
            }

            if (path == "/api/auth/me" && method == "GET")
            {
                lock (DbLock)
                {
                    UserRecord u = GetAuthenticatedUserUnsafe(req);
                    if (u == null)
                    {
                        SendJson(stream, 401, Dict("error", "Not authenticated."));
                        return;
                    }
                    SendJson(stream, 200, Dict("user", SanitizeUser(u)));
                }
                return;
            }

            if (path == "/api/items" && method == "GET")
            {
                string typeFilter = GetQuery(req, "type", "");
                string catFilter = GetQuery(req, "category", "");
                string zoneFilter = GetQuery(req, "zone", "");
                string statusFilter = GetQuery(req, "status", "");
                string q = GetQuery(req, "q", "").Trim().ToLowerInvariant();
                string sort = GetQuery(req, "sort", "newest");

                lock (DbLock)
                {
                    UserRecord viewer = GetAuthenticatedUserUnsafe(req);
                    List<Dictionary<string, object>> list = new List<Dictionary<string, object>>();

                    for (int i = 0; i < Db.items.Count; i++)
                    {
                        ItemRecord it = Db.items[i];
                        if (!string.IsNullOrEmpty(typeFilter) && typeFilter != "all" && !string.Equals(it.type, typeFilter, StringComparison.OrdinalIgnoreCase)) continue;
                        if (!string.IsNullOrEmpty(catFilter) && catFilter != "all" && !string.Equals(it.category, catFilter, StringComparison.OrdinalIgnoreCase)) continue;
                        if (!string.IsNullOrEmpty(zoneFilter) && zoneFilter != "all" && !string.Equals(it.zoneId, zoneFilter, StringComparison.OrdinalIgnoreCase)) continue;
                        if (!string.IsNullOrEmpty(statusFilter) && statusFilter != "all" && !string.Equals(it.status, statusFilter, StringComparison.OrdinalIgnoreCase)) continue;
                        if (!string.IsNullOrEmpty(q))
                        {
                            string hay = ((it.title ?? "") + " " + (it.description ?? "") + " " + (it.locationDetail ?? "") + " " + (it.category ?? "") + " " + (it.id ?? "")).ToLowerInvariant();
                            if (!hay.Contains(q)) continue;
                        }
                        list.Add(SanitizeItem(it, viewer));
                    }

                    if (sort == "oldest")
                    {
                        list.Sort(delegate(Dictionary<string, object> a, Dictionary<string, object> b)
                        {
                            return string.Compare(Convert.ToString(a["createdAt"]), Convert.ToString(b["createdAt"]), StringComparison.Ordinal);
                        });
                    }
                    else if (sort == "urgent")
                    {
                        list.Sort(delegate(Dictionary<string, object> a, Dictionary<string, object> b)
                        {
                            int ua = UrgencyRank(Convert.ToString(a["urgency"]));
                            int ub = UrgencyRank(Convert.ToString(b["urgency"]));
                            if (ua != ub) return ub.CompareTo(ua);
                            return string.Compare(Convert.ToString(b["createdAt"]), Convert.ToString(a["createdAt"]), StringComparison.Ordinal);
                        });
                    }
                    else
                    {
                        list.Sort(delegate(Dictionary<string, object> a, Dictionary<string, object> b)
                        {
                            return string.Compare(Convert.ToString(b["createdAt"]), Convert.ToString(a["createdAt"]), StringComparison.Ordinal);
                        });
                    }

                    SendJson(stream, 200, Dict("items", list));
                }
                return;
            }

            if (path == "/api/items" && method == "POST")
            {
                Dictionary<string, object> body = ParseJsonBody(req.Body);
                lock (DbLock)
                {
                    UserRecord user = GetAuthenticatedUserUnsafe(req);
                    if (user == null)
                    {
                        SendJson(stream, 401, Dict("error", "Please sign in with your college account to post a report."));
                        return;
                    }

                    string type = GetString(body, "type", "lost").ToLowerInvariant();
                    if (type != "lost" && type != "found") type = "lost";

                    string title = GetString(body, "title", "").Trim();
                    string category = GetString(body, "category", "Electronics").Trim();
                    string description = GetString(body, "description", "").Trim();
                    string zoneId = GetString(body, "zoneId", "library").Trim();
                    string locationDetail = GetString(body, "locationDetail", "").Trim();
                    string dateReported = GetString(body, "dateReported", DateTime.Now.ToString("yyyy-MM-dd")).Trim();
                    string urgency = GetString(body, "urgency", "normal").ToLowerInvariant();
                    string vQuestion = GetString(body, "verificationQuestion", "").Trim();
                    string vAnswer = GetString(body, "verificationAnswer", "").Trim();
                    string imageData = GetString(body, "imageData", "");

                    if (string.IsNullOrEmpty(title) || string.IsNullOrEmpty(description))
                    {
                        SendJson(stream, 400, Dict("error", "Item title and description are required."));
                        return;
                    }

                    ZoneRecord z = FindZoneUnsafe(zoneId);
                    int mapX = GetInt(body, "mapX", z != null ? z.mapX + z.width / 2 : 500);
                    int mapY = GetInt(body, "mapY", z != null ? z.mapY + z.height / 2 : 300);

                    List<string> tags = new List<string>();
                    foreach (string tok in MatchingEngine.ExtractTokens(title + " " + description))
                    {
                        tags.Add(tok);
                        if (tags.Count >= 8) break;
                    }

                    ItemRecord item = new ItemRecord
                    {
                        id = "ITM-" + (1000 + Db.items.Count + 1),
                        type = type,
                        title = title,
                        category = category,
                        description = description,
                        zoneId = zoneId,
                        locationDetail = string.IsNullOrEmpty(locationDetail) && z != null ? z.name : locationDetail,
                        mapX = mapX,
                        mapY = mapY,
                        dateReported = dateReported,
                        urgency = urgency,
                        status = "open",
                        reporterId = user.id,
                        reporterName = user.name,
                        reporterEmail = user.email,
                        verificationQuestion = vQuestion,
                        verificationAnswer = vAnswer,
                        imageData = imageData,
                        tags = tags,
                        createdAt = DateTime.UtcNow.ToString("o")
                    };

                    Db.items.Insert(0, item);
                    SaveDatabaseUnsafe();

                    List<MatchResult> instantMatches = MatchingEngine.ComputeMatches(Db, item.id);
                    SendJson(stream, 201, Dict(
                        "item", SanitizeItem(item, user),
                        "instantMatches", SerializeMatches(instantMatches, user)
                    ));
                }
                return;
            }

            if (path.StartsWith("/api/items/") && (method == "PATCH" || method == "DELETE"))
            {
                string itemId = path.Substring("/api/items/".Length).Trim('/');
                Dictionary<string, object> body = method == "PATCH" ? ParseJsonBody(req.Body) : new Dictionary<string, object>();

                lock (DbLock)
                {
                    UserRecord user = GetAuthenticatedUserUnsafe(req);
                    if (user == null)
                    {
                        SendJson(stream, 401, Dict("error", "Authentication required."));
                        return;
                    }

                    ItemRecord target = FindItemUnsafe(itemId);
                    if (target == null)
                    {
                        SendJson(stream, 404, Dict("error", "Item not found."));
                        return;
                    }

                    if (user.role != "admin" && target.reporterId != user.id)
                    {
                        SendJson(stream, 403, Dict("error", "Only the item reporter or Campus Security can modify this report."));
                        return;
                    }

                    if (method == "DELETE")
                    {
                        Db.items.Remove(target);
                        Db.claims.RemoveAll(delegate(ClaimRecord c) { return c.itemId == target.id; });
                        SaveDatabaseUnsafe();
                        SendJson(stream, 200, Dict("ok", true));
                        return;
                    }

                    string nextStatus = GetString(body, "status", "");
                    if (!string.IsNullOrEmpty(nextStatus))
                    {
                        target.status = nextStatus;
                    }
                    SaveDatabaseUnsafe();
                    SendJson(stream, 200, Dict("item", SanitizeItem(target, user)));
                }
                return;
            }

            if (path == "/api/matches" && method == "GET")
            {
                string itemId = GetQuery(req, "itemId", "");
                lock (DbLock)
                {
                    UserRecord viewer = GetAuthenticatedUserUnsafe(req);
                    List<MatchResult> matches = MatchingEngine.ComputeMatches(Db, itemId);
                    SendJson(stream, 200, Dict("matches", SerializeMatches(matches, viewer)));
                }
                return;
            }

            if (path == "/api/claims" && method == "GET")
            {
                lock (DbLock)
                {
                    UserRecord user = GetAuthenticatedUserUnsafe(req);
                    if (user == null)
                    {
                        SendJson(stream, 401, Dict("error", "Sign in to view claims."));
                        return;
                    }

                    List<Dictionary<string, object>> output = new List<Dictionary<string, object>>();
                    for (int i = 0; i < Db.claims.Count; i++)
                    {
                        ClaimRecord c = Db.claims[i];
                        ItemRecord item = FindItemUnsafe(c.itemId);
                        bool isOwner = item != null && item.reporterId == user.id;
                        bool isClaimant = c.claimantId == user.id;
                        if (user.role != "admin" && !isOwner && !isClaimant)
                        {
                            continue;
                        }

                        output.Add(SerializeClaim(c, item, user.role == "admin" || isOwner));
                    }

                    output.Sort(delegate(Dictionary<string, object> a, Dictionary<string, object> b)
                    {
                        return string.Compare(Convert.ToString(b["createdAt"]), Convert.ToString(a["createdAt"]), StringComparison.Ordinal);
                    });
                    SendJson(stream, 200, Dict("claims", output));
                }
                return;
            }

            if (path == "/api/claims" && method == "POST")
            {
                Dictionary<string, object> body = ParseJsonBody(req.Body);
                lock (DbLock)
                {
                    UserRecord user = GetAuthenticatedUserUnsafe(req);
                    if (user == null)
                    {
                        SendJson(stream, 401, Dict("error", "Please sign in with your college account to submit a claim."));
                        return;
                    }

                    string itemId = GetString(body, "itemId", "").Trim();
                    string studentId = GetString(body, "studentId", user.studentId).Trim();
                    string verificationResponse = GetString(body, "verificationResponse", "").Trim();
                    string proofDetails = GetString(body, "proofDetails", "").Trim();

                    ItemRecord item = FindItemUnsafe(itemId);
                    if (item == null)
                    {
                        SendJson(stream, 404, Dict("error", "Item not found."));
                        return;
                    }
                    if (item.status == "returned")
                    {
                        SendJson(stream, 409, Dict("error", "This item has already been returned."));
                        return;
                    }

                    ClaimEvaluation eval = MatchingEngine.EvaluateClaimAnswer(item.verificationAnswer, verificationResponse);

                    string status = "pending";
                    string pickupCode = "";
                    string notes = "";

                    if (eval.score >= 85 && !string.IsNullOrEmpty(item.verificationAnswer))
                    {
                        status = "approved";
                        pickupCode = "PU-" + Rng.Next(1000, 9999);
                        notes = "Auto-verified via high-confidence security challenge match (" + eval.score + "%).";
                        item.status = "approved";
                    }
                    else
                    {
                        item.status = "claim_pending";
                    }

                    ClaimRecord claim = new ClaimRecord
                    {
                        id = "CLM-" + (800 + Db.claims.Count + 1),
                        itemId = item.id,
                        claimantId = user.id,
                        claimantName = user.name,
                        claimantEmail = user.email,
                        claimantStudentId = string.IsNullOrEmpty(studentId) ? user.studentId : studentId,
                        verificationResponse = verificationResponse,
                        proofDetails = proofDetails,
                        autoMatchScore = eval.score,
                        autoMatchVerdict = eval.verdict,
                        status = status,
                        pickupCode = pickupCode,
                        reviewerNotes = notes,
                        createdAt = DateTime.UtcNow.ToString("o"),
                        updatedAt = DateTime.UtcNow.ToString("o")
                    };

                    Db.claims.Insert(0, claim);
                    SaveDatabaseUnsafe();

                    SendJson(stream, 201, Dict(
                        "claim", SerializeClaim(claim, item, false),
                        "item", SanitizeItem(item, user)
                    ));
                }
                return;
            }

            if (path.StartsWith("/api/claims/") && method == "PATCH")
            {
                string claimId = path.Substring("/api/claims/".Length).Trim('/');
                Dictionary<string, object> body = ParseJsonBody(req.Body);

                lock (DbLock)
                {
                    UserRecord user = GetAuthenticatedUserUnsafe(req);
                    if (user == null)
                    {
                        SendJson(stream, 401, Dict("error", "Authentication required."));
                        return;
                    }

                    ClaimRecord claim = null;
                    for (int i = 0; i < Db.claims.Count; i++)
                    {
                        if (string.Equals(Db.claims[i].id, claimId, StringComparison.OrdinalIgnoreCase))
                        {
                            claim = Db.claims[i];
                            break;
                        }
                    }

                    if (claim == null)
                    {
                        SendJson(stream, 404, Dict("error", "Claim not found."));
                        return;
                    }

                    ItemRecord item = FindItemUnsafe(claim.itemId);
                    bool isOwner = item != null && item.reporterId == user.id;
                    if (user.role != "admin" && !isOwner)
                    {
                        SendJson(stream, 403, Dict("error", "Only Campus Security or the item finder/reporter can review claims."));
                        return;
                    }

                    string action = GetString(body, "action", "").ToLowerInvariant();
                    string notes = GetString(body, "reviewerNotes", "");
                    if (!string.IsNullOrEmpty(notes))
                    {
                        claim.reviewerNotes = notes;
                    }

                    if (action == "approve")
                    {
                        claim.status = "approved";
                        if (string.IsNullOrEmpty(claim.pickupCode))
                        {
                            claim.pickupCode = "PU-" + Rng.Next(1000, 9999);
                        }
                        if (item != null) item.status = "approved";
                    }
                    else if (action == "reject")
                    {
                        claim.status = "rejected";
                        if (item != null && item.status == "claim_pending")
                        {
                            item.status = "open";
                        }
                    }
                    else if (action == "handover")
                    {
                        claim.status = "handed_over";
                        if (string.IsNullOrEmpty(claim.pickupCode))
                        {
                            claim.pickupCode = "PU-" + Rng.Next(1000, 9999);
                        }
                        if (item != null) item.status = "returned";
                    }
                    else
                    {
                        SendJson(stream, 400, Dict("error", "Unsupported claim action. Use approve, reject, or handover."));
                        return;
                    }

                    claim.updatedAt = DateTime.UtcNow.ToString("o");
                    SaveDatabaseUnsafe();
                    SendJson(stream, 200, Dict(
                        "claim", SerializeClaim(claim, item, true),
                        "item", item != null ? SanitizeItem(item, user) : null
                    ));
                }
                return;
            }

            if (path == "/api/stats" && method == "GET")
            {
                lock (DbLock)
                {
                    int openLost = 0;
                    int openFound = 0;
                    int returned = 0;
                    int pendingClaims = 0;
                    Dictionary<string, int> byZone = new Dictionary<string, int>();

                    for (int i = 0; i < Db.zones.Count; i++)
                    {
                        byZone[Db.zones[i].id] = 0;
                    }

                    for (int i = 0; i < Db.items.Count; i++)
                    {
                        ItemRecord it = Db.items[i];
                        if (it.status == "returned") returned++;
                        else if (it.type == "lost") openLost++;
                        else if (it.type == "found") openFound++;

                        if (byZone.ContainsKey(it.zoneId)) byZone[it.zoneId]++;
                    }

                    for (int i = 0; i < Db.claims.Count; i++)
                    {
                        if (Db.claims[i].status == "pending") pendingClaims++;
                    }

                    List<MatchResult> matches = MatchingEngine.ComputeMatches(Db, "");

                    SendJson(stream, 200, Dict(
                        "openLost", openLost,
                        "openFound", openFound,
                        "returned", returned,
                        "pendingClaims", pendingClaims,
                        "smartMatches", matches.Count,
                        "byZone", byZone
                    ));
                }
                return;
            }

            if (path == "/api/reset" && method == "POST")
            {
                lock (DbLock)
                {
                    Db = SeedData.CreateInitialDatabase();
                    SaveDatabaseUnsafe();
                }
                SendJson(stream, 200, Dict("ok", true, "message", "Demo database reset."));
                return;
            }

            SendJson(stream, 404, Dict("error", "API endpoint not found."));
        }

        private static string GetQuery(HttpReq req, string key, string fallback)
        {
            if (req.Query != null && req.Query.ContainsKey(key)) return req.Query[key] ?? fallback;
            return fallback;
        }

        private static int UrgencyRank(string u)
        {
            if (u == "urgent") return 3;
            if (u == "high") return 2;
            return 1;
        }

        private static ZoneRecord FindZoneUnsafe(string zoneId)
        {
            for (int i = 0; i < Db.zones.Count; i++)
            {
                if (string.Equals(Db.zones[i].id, zoneId, StringComparison.OrdinalIgnoreCase))
                {
                    return Db.zones[i];
                }
            }
            return null;
        }

        private static ItemRecord FindItemUnsafe(string itemId)
        {
            for (int i = 0; i < Db.items.Count; i++)
            {
                if (string.Equals(Db.items[i].id, itemId, StringComparison.OrdinalIgnoreCase))
                {
                    return Db.items[i];
                }
            }
            return null;
        }

        private static string ExtractToken(HttpReq req)
        {
            if (req.Headers.ContainsKey("X-Auth-Token") && !string.IsNullOrEmpty(req.Headers["X-Auth-Token"]))
            {
                return req.Headers["X-Auth-Token"].Trim();
            }
            if (req.Headers.ContainsKey("Authorization"))
            {
                string auth = req.Headers["Authorization"];
                if (!string.IsNullOrEmpty(auth) && auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                {
                    return auth.Substring(7).Trim();
                }
            }
            return "";
        }

        private static UserRecord GetAuthenticatedUserUnsafe(HttpReq req)
        {
            string token = ExtractToken(req);
            if (string.IsNullOrEmpty(token)) return null;

            string userId = null;
            for (int i = 0; i < Db.sessions.Count; i++)
            {
                if (Db.sessions[i].token == token)
                {
                    userId = Db.sessions[i].userId;
                    break;
                }
            }
            if (string.IsNullOrEmpty(userId)) return null;

            for (int i = 0; i < Db.users.Count; i++)
            {
                if (Db.users[i].id == userId) return Db.users[i];
            }
            return null;
        }

        private static Dictionary<string, object> SanitizeUser(UserRecord u)
        {
            return Dict(
                "id", u.id,
                "name", u.name,
                "email", u.email,
                "role", u.role,
                "studentId", u.studentId,
                "department", u.department
            );
        }

        private static Dictionary<string, object> SanitizeItem(ItemRecord it, UserRecord viewer)
        {
            bool canSeeSecret = viewer != null && (viewer.role == "admin" || viewer.id == it.reporterId);
            Dictionary<string, object> d = Dict(
                "id", it.id,
                "type", it.type,
                "title", it.title,
                "category", it.category,
                "description", it.description,
                "zoneId", it.zoneId,
                "locationDetail", it.locationDetail,
                "mapX", it.mapX,
                "mapY", it.mapY,
                "dateReported", it.dateReported,
                "urgency", it.urgency,
                "status", it.status,
                "reporterId", it.reporterId,
                "reporterName", it.reporterName,
                "verificationQuestion", it.verificationQuestion ?? "",
                "hasVerification", !string.IsNullOrEmpty(it.verificationAnswer),
                "imageData", it.imageData ?? "",
                "tags", it.tags ?? new List<string>(),
                "createdAt", it.createdAt
            );
            if (canSeeSecret)
            {
                d["verificationAnswer"] = it.verificationAnswer ?? "";
            }
            return d;
        }

        private static List<Dictionary<string, object>> SerializeMatches(List<MatchResult> matches, UserRecord viewer)
        {
            List<Dictionary<string, object>> list = new List<Dictionary<string, object>>();
            for (int i = 0; i < matches.Count; i++)
            {
                MatchResult m = matches[i];
                list.Add(Dict(
                    "matchId", m.matchId,
                    "score", m.score,
                    "confidence", m.confidence,
                    "matchedKeywords", m.matchedKeywords,
                    "reasons", m.reasons,
                    "lostItem", SanitizeItem(m.lostItem, viewer),
                    "foundItem", SanitizeItem(m.foundItem, viewer)
                ));
            }
            return list;
        }

        private static Dictionary<string, object> SerializeClaim(ClaimRecord c, ItemRecord item, bool includeAnswerHint)
        {
            ZoneRecord zone = item != null ? FindZoneUnsafe(item.zoneId) : null;
            Dictionary<string, object> d = Dict(
                "id", c.id,
                "itemId", c.itemId,
                "itemTitle", item != null ? item.title : c.itemId,
                "itemType", item != null ? item.type : "",
                "itemZoneName", zone != null ? zone.name : "",
                "pickupDesk", zone != null ? zone.deskName : "Central Security Vault",
                "pickupHours", zone != null ? zone.deskHours : "24/7",
                "verificationQuestion", item != null ? (item.verificationQuestion ?? "") : "",
                "claimantId", c.claimantId,
                "claimantName", c.claimantName,
                "claimantEmail", c.claimantEmail,
                "claimantStudentId", c.claimantStudentId,
                "verificationResponse", c.verificationResponse,
                "proofDetails", c.proofDetails,
                "autoMatchScore", c.autoMatchScore,
                "autoMatchVerdict", c.autoMatchVerdict,
                "status", c.status,
                "pickupCode", c.pickupCode ?? "",
                "reviewerNotes", c.reviewerNotes ?? "",
                "createdAt", c.createdAt,
                "updatedAt", c.updatedAt
            );
            if (includeAnswerHint && item != null)
            {
                d["expectedAnswer"] = item.verificationAnswer ?? "";
            }
            return d;
        }

        private static void ServeStatic(string path, NetworkStream stream)
        {
            if (path == "/" || string.IsNullOrEmpty(path))
            {
                path = "/index.html";
            }
            string rel = path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            string fullPath = Path.GetFullPath(Path.Combine(PublicDir, rel));

            if (!fullPath.StartsWith(Path.GetFullPath(PublicDir), StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
            {
                WriteResponse(stream, 404, "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Not found"));
                return;
            }

            string ext = Path.GetExtension(fullPath).ToLowerInvariant();
            WriteResponse(stream, 200, GetMimeType(ext), File.ReadAllBytes(fullPath));
        }

        private static string GetMimeType(string ext)
        {
            if (ext == ".html") return "text/html; charset=utf-8";
            if (ext == ".css") return "text/css; charset=utf-8";
            if (ext == ".js") return "application/javascript; charset=utf-8";
            if (ext == ".json") return "application/json; charset=utf-8";
            if (ext == ".svg") return "image/svg+xml";
            if (ext == ".png") return "image/png";
            if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
            return "application/octet-stream";
        }

        private static Dictionary<string, object> ParseJsonBody(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return new Dictionary<string, object>();
            Dictionary<string, object> parsed = CreateSerializer().Deserialize<Dictionary<string, object>>(raw);
            return parsed ?? new Dictionary<string, object>();
        }

        private static string GetString(Dictionary<string, object> d, string key, string fallback)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return fallback;
            return Convert.ToString(d[key]);
        }

        private static int GetInt(Dictionary<string, object> d, string key, int fallback)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return fallback;
            int val;
            if (int.TryParse(Convert.ToString(d[key]), out val)) return val;
            return fallback;
        }

        private static void SendJson(NetworkStream stream, int statusCode, object payload)
        {
            string json = CreateSerializer().Serialize(payload);
            WriteResponse(stream, statusCode, "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
        }

        private static Dictionary<string, object> Dict(params object[] kv)
        {
            Dictionary<string, object> d = new Dictionary<string, object>();
            for (int i = 0; i + 1 < kv.Length; i += 2)
            {
                d[Convert.ToString(kv[i])] = kv[i + 1];
            }
            return d;
        }
    }
}
