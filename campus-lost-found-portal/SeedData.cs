using System;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;

namespace CampusTrace
{
    public static class SeedData
    {
        public static string HashPassword(string password)
        {
            using (SHA256 sha = SHA256.Create())
            {
                byte[] bytes = sha.ComputeHash(Encoding.UTF8.GetBytes("campustrace-salt:" + (password ?? "")));
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < bytes.Length; i++)
                {
                    sb.Append(bytes[i].ToString("x2"));
                }
                return sb.ToString();
            }
        }

        public static DatabaseState CreateInitialDatabase()
        {
            DatabaseState db = new DatabaseState();

            // Pre-seeded Student & Campus Security Admin accounts
            db.users.Add(new UserRecord
            {
                id = "USR-101",
                name = "Aarav Sharma",
                email = "aarav.sharma@campus.edu",
                passwordHash = HashPassword("student123"),
                role = "student",
                studentId = "CS24B1042",
                department = "Computer Science",
                createdAt = "2026-11-20T09:00:00Z"
            });

            db.users.Add(new UserRecord
            {
                id = "USR-102",
                name = "Priya Patel",
                email = "priya.patel@campus.edu",
                passwordHash = HashPassword("student123"),
                role = "student",
                studentId = "EC24B0819",
                department = "Electronics & Comm.",
                createdAt = "2026-11-20T09:15:00Z"
            });

            db.users.Add(new UserRecord
            {
                id = "USR-103",
                name = "Rohan Verma",
                email = "rohan.verma@campus.edu",
                passwordHash = HashPassword("student123"),
                role = "student",
                studentId = "ME23B0311",
                department = "Mechanical Eng.",
                createdAt = "2026-11-21T10:30:00Z"
            });

            db.users.Add(new UserRecord
            {
                id = "USR-ADMIN",
                name = "Officer Meera Nair",
                email = "security@campus.edu",
                passwordHash = HashPassword("admin123"),
                role = "admin",
                studentId = "SEC-001",
                department = "Campus Security & Lost Property",
                createdAt = "2026-11-01T08:00:00Z"
            });

            // 8 Campus Zones on a 1000x620 vector campus map
            db.zones.Add(new ZoneRecord
            {
                id = "library",
                name = "Central Library",
                shortName = "Library",
                deskName = "Library Front Circulation Desk",
                deskHours = "8:00 AM - 10:00 PM",
                mapX = 210,
                mapY = 170,
                width = 180,
                height = 108,
                color = "#3b82f6",
                adjacentIds = new List<string> { "union", "engineering", "admin" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "union",
                name = "Student Union",
                shortName = "Union",
                deskName = "Student Center Info Kiosk",
                deskHours = "8:00 AM - 9:00 PM",
                mapX = 460,
                mapY = 190,
                width = 180,
                height = 112,
                color = "#8b5cf6",
                adjacentIds = new List<string> { "library", "cafeteria", "science", "admin" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "engineering",
                name = "Engineering Block",
                shortName = "Eng. Block",
                deskName = "Block-E Security Booth",
                deskHours = "7:30 AM - 8:30 PM",
                mapX = 165,
                mapY = 365,
                width = 190,
                height = 110,
                color = "#06b6d4",
                adjacentIds = new List<string> { "library", "cafeteria", "sports" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "cafeteria",
                name = "Main Cafeteria",
                shortName = "Cafeteria",
                deskName = "Food Court Cashier Counter",
                deskHours = "7:30 AM - 9:30 PM",
                mapX = 435,
                mapY = 380,
                width = 175,
                height = 104,
                color = "#f59e0b",
                adjacentIds = new List<string> { "union", "engineering", "sports", "dorms" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "science",
                name = "Science Complex",
                shortName = "Science",
                deskName = "Lab Wing Guard Desk",
                deskHours = "8:00 AM - 7:30 PM",
                mapX = 720,
                mapY = 160,
                width = 185,
                height = 108,
                color = "#10b981",
                adjacentIds = new List<string> { "union", "dorms", "admin" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "dorms",
                name = "North Hostel & Dorms",
                shortName = "Dorms",
                deskName = "Hostel Warden Office",
                deskHours = "24/7 Security Desk",
                mapX = 740,
                mapY = 360,
                width = 185,
                height = 112,
                color = "#ec4899",
                adjacentIds = new List<string> { "science", "cafeteria" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "sports",
                name = "Sports Arena & Gym",
                shortName = "Sports",
                deskName = "Arena Equipment Counter",
                deskHours = "6:00 AM - 9:30 PM",
                mapX = 290,
                mapY = 515,
                width = 210,
                height = 82,
                color = "#ef4444",
                adjacentIds = new List<string> { "engineering", "cafeteria" }
            });
            db.zones.Add(new ZoneRecord
            {
                id = "admin",
                name = "Admin & Security Gate",
                shortName = "Main Gate",
                deskName = "Central Lost & Found Vault",
                deskHours = "24/7 Campus Security",
                mapX = 450,
                mapY = 48,
                width = 200,
                height = 82,
                color = "#6366f1",
                adjacentIds = new List<string> { "library", "union", "science" }
            });

            // 10 Pre-seeded realistic Lost & Found items (with strong smart-match pairs)
            db.items.Add(new ItemRecord
            {
                id = "ITM-1001",
                type = "lost",
                title = "Sony WH-1000XM5 Matte Black Headphones",
                category = "Electronics",
                description = "Left in a charcoal hard-shell carrying case near the 2nd floor silent study pods. Has a small coding club sticker inside the lid.",
                zoneId = "library",
                locationDetail = "2nd Floor Silent Study Pods",
                mapX = 250,
                mapY = 215,
                dateReported = "2026-11-26",
                urgency = "urgent",
                status = "open",
                reporterId = "USR-101",
                reporterName = "Aarav Sharma",
                reporterEmail = "aarav.sharma@campus.edu",
                verificationQuestion = "What sticker is inside the headphone case?",
                verificationAnswer = "blue coding club sticker",
                tags = new List<string> { "sony", "headphones", "black", "case", "coding" },
                createdAt = "2026-11-26T14:20:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1002",
                type = "found",
                title = "Black Over-Ear Sony Headphones in Hard Case",
                category = "Electronics",
                description = "Found on a study desk near the window at Central Library 2nd floor. Handed to library front circulation desk for safekeeping.",
                zoneId = "library",
                locationDetail = "Library 2nd Floor Window Desk",
                mapX = 275,
                mapY = 225,
                dateReported = "2026-11-26",
                urgency = "normal",
                status = "open",
                reporterId = "USR-102",
                reporterName = "Priya Patel",
                reporterEmail = "priya.patel@campus.edu",
                verificationQuestion = "Describe the sticker or badge tucked inside the zip case.",
                verificationAnswer = "blue coding club sticker",
                tags = new List<string> { "sony", "headphones", "black", "hard case", "library" },
                createdAt = "2026-11-26T16:10:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1003",
                type = "lost",
                title = "Student ID Card + Blue Lanyard",
                category = "ID & Cards",
                description = "Lost my college smart ID card attached to a navy lanyard with a brass hostel room key near the Union coffee counter.",
                zoneId = "union",
                locationDetail = "Ground Floor Coffee Counter",
                mapX = 530,
                mapY = 242,
                dateReported = "2026-11-25",
                urgency = "urgent",
                status = "open",
                reporterId = "USR-103",
                reporterName = "Rohan Verma",
                reporterEmail = "rohan.verma@campus.edu",
                verificationQuestion = "What is the roll number printed on the ID?",
                verificationAnswer = "ME23B0311",
                tags = new List<string> { "id", "card", "lanyard", "blue", "key" },
                createdAt = "2026-11-25T11:45:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1004",
                type = "found",
                title = "College ID Badge on Navy Lanyard with Key",
                category = "ID & Cards",
                description = "Picked up from the walkway between Student Union and Main Cafeteria. Turned in at Student Center Info Kiosk.",
                zoneId = "cafeteria",
                locationDetail = "Pathway outside Union & Cafeteria",
                mapX = 505,
                mapY = 395,
                dateReported = "2026-11-25",
                urgency = "high",
                status = "open",
                reporterId = "USR-ADMIN",
                reporterName = "Officer Meera Nair",
                reporterEmail = "security@campus.edu",
                verificationQuestion = "What is the student roll number or name on the card?",
                verificationAnswer = "ME23B0311 Rohan Verma",
                tags = new List<string> { "id", "badge", "lanyard", "navy", "key" },
                createdAt = "2026-11-25T13:30:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1005",
                type = "found",
                title = "MacBook USB-C 96W Charger & Braided Cable",
                category = "Electronics",
                description = "Left plugged into wall outlet in Engineering Lecture Hall 304 after the afternoon Algorithms seminar.",
                zoneId = "engineering",
                locationDetail = "Room E-304 Back Row",
                mapX = 235,
                mapY = 415,
                dateReported = "2026-11-26",
                urgency = "normal",
                status = "claim_pending",
                reporterId = "USR-102",
                reporterName = "Priya Patel",
                reporterEmail = "priya.patel@campus.edu",
                verificationQuestion = "What color electrical tape or tag is wrapped near the USB-C tip?",
                verificationAnswer = "neon green tape",
                tags = new List<string> { "macbook", "charger", "usb-c", "cable", "apple" },
                createdAt = "2026-11-26T17:40:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1006",
                type = "lost",
                title = "Apple 96W MacBook Pro Charger Brick",
                category = "Electronics",
                description = "Forgot my white Apple power brick and 2m braided cable in Engineering Block E-304. Has neon green tape on the plug.",
                zoneId = "engineering",
                locationDetail = "Engineering Hall E-304",
                mapX = 260,
                mapY = 425,
                dateReported = "2026-11-26",
                urgency = "high",
                status = "open",
                reporterId = "USR-101",
                reporterName = "Aarav Sharma",
                reporterEmail = "aarav.sharma@campus.edu",
                verificationQuestion = "Any identifying mark on the cable?",
                verificationAnswer = "neon green tape",
                tags = new List<string> { "apple", "macbook", "charger", "cable", "green" },
                createdAt = "2026-11-26T18:15:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1007",
                type = "found",
                title = "Hydro Flask Insulated Steel Bottle (Teal)",
                category = "Personal Items",
                description = "Found on the bleachers near Basketball Court B after evening intramural practice. Kept at Arena Equipment Counter.",
                zoneId = "sports",
                locationDetail = "Basketball Court B Bleachers",
                mapX = 375,
                mapY = 555,
                dateReported = "2026-11-24",
                urgency = "normal",
                status = "open",
                reporterId = "USR-103",
                reporterName = "Rohan Verma",
                reporterEmail = "rohan.verma@campus.edu",
                verificationQuestion = "What university club decal is on the side of the bottle?",
                verificationAnswer = "robotics club",
                tags = new List<string> { "bottle", "hydro flask", "teal", "steel", "sports" },
                createdAt = "2026-11-24T19:00:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1008",
                type = "lost",
                title = "Organic Chemistry Lab Coat & Safety Goggles",
                category = "Books & Lab Gear",
                description = "Left folded on the hallway bench outside Chem Lab 2B. Name initials P.P. stitched on the left pocket.",
                zoneId = "science",
                locationDetail = "Chem Lab 2B Corridor",
                mapX = 805,
                mapY = 205,
                dateReported = "2026-11-25",
                urgency = "normal",
                status = "open",
                reporterId = "USR-102",
                reporterName = "Priya Patel",
                reporterEmail = "priya.patel@campus.edu",
                verificationQuestion = "What initials are stitched on the pocket?",
                verificationAnswer = "P.P.",
                tags = new List<string> { "lab coat", "goggles", "chemistry", "science" },
                createdAt = "2026-11-25T15:20:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1009",
                type = "found",
                title = "Casio fx-991EX Scientific Calculator",
                category = "Books & Lab Gear",
                description = "Found in North Dorms common study lounge. Handed to Hostel Warden desk.",
                zoneId = "dorms",
                locationDetail = "North Dorms Study Lounge",
                mapX = 820,
                mapY = 415,
                dateReported = "2026-11-23",
                urgency = "normal",
                status = "returned",
                reporterId = "USR-ADMIN",
                reporterName = "Officer Meera Nair",
                reporterEmail = "security@campus.edu",
                verificationQuestion = "What name is scratched on the back cover?",
                verificationAnswer = "Ananya K",
                tags = new List<string> { "casio", "calculator", "scientific", "exam" },
                createdAt = "2026-11-23T21:10:00Z"
            });

            db.items.Add(new ItemRecord
            {
                id = "ITM-1010",
                type = "found",
                title = "Black Leather Wallet near Main Gate Shuttle Stop",
                category = "Wallet & Keys",
                description = "Turned in by shuttle driver at the Central Lost & Found Vault. Contains metro card and receipts.",
                zoneId = "admin",
                locationDetail = "Main Gate Shuttle Bay",
                mapX = 545,
                mapY = 85,
                dateReported = "2026-11-27",
                urgency = "urgent",
                status = "open",
                reporterId = "USR-ADMIN",
                reporterName = "Officer Meera Nair",
                reporterEmail = "security@campus.edu",
                verificationQuestion = "Which bank debit card or metro pass color is inside?",
                verificationAnswer = "silver metro pass",
                tags = new List<string> { "wallet", "black", "leather", "shuttle", "metro" },
                createdAt = "2026-11-27T08:40:00Z"
            });

            // Pre-seeded Claims
            db.claims.Add(new ClaimRecord
            {
                id = "CLM-801",
                itemId = "ITM-1005",
                claimantId = "USR-101",
                claimantName = "Aarav Sharma",
                claimantEmail = "aarav.sharma@campus.edu",
                claimantStudentId = "CS24B1042",
                verificationResponse = "It has neon green electrical tape wrapped near the USB-C connector.",
                proofDetails = "Matches my MacBook Pro serial bag setup; I attended the 3 PM Algorithms seminar in E-304.",
                autoMatchScore = 92,
                autoMatchVerdict = "Verified Match",
                status = "pending",
                pickupCode = "",
                reviewerNotes = "",
                createdAt = "2026-11-26T18:30:00Z",
                updatedAt = "2026-11-26T18:30:00Z"
            });

            db.claims.Add(new ClaimRecord
            {
                id = "CLM-800",
                itemId = "ITM-1009",
                claimantId = "USR-102",
                claimantName = "Priya Patel",
                claimantEmail = "priya.patel@campus.edu",
                claimantStudentId = "EC24B0819",
                verificationResponse = "Ananya K is written on the back slide cover (borrowed from my roommate).",
                proofDetails = "Verified with hostel warden desk and student ID.",
                autoMatchScore = 88,
                autoMatchVerdict = "Verified Match",
                status = "handed_over",
                pickupCode = "PU-4920",
                reviewerNotes = "Verified ID at Warden Desk and handed over.",
                createdAt = "2026-11-24T09:15:00Z",
                updatedAt = "2026-11-24T11:00:00Z"
            });

            return db;
        }
    }
}
