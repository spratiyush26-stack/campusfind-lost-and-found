using System;
using System.Collections.Generic;

namespace CampusTrace
{
    public class UserRecord
    {
        public string id;
        public string name;
        public string email;
        public string passwordHash;
        public string role; // "student" or "admin"
        public string studentId;
        public string department;
        public string createdAt;
    }

    public class SessionRecord
    {
        public string token;
        public string userId;
        public string createdAt;
    }

    public class ZoneRecord
    {
        public string id;
        public string name;
        public string shortName;
        public string deskName;
        public string deskHours;
        public int mapX;
        public int mapY;
        public int width;
        public int height;
        public string color;
        public List<string> adjacentIds;
    }

    public class ItemRecord
    {
        public string id;
        public string type; // "lost" or "found"
        public string title;
        public string category;
        public string description;
        public string zoneId;
        public string locationDetail;
        public int mapX;
        public int mapY;
        public string dateReported;
        public string urgency; // "normal", "high", "urgent"
        public string status; // "open", "claim_pending", "approved", "returned"
        public string reporterId;
        public string reporterName;
        public string reporterEmail;
        public string verificationQuestion;
        public string verificationAnswer; // Never sent in public API responses
        public string imageData; // Optional base64 data URL
        public List<string> tags;
        public string createdAt;
    }

    public class ClaimRecord
    {
        public string id;
        public string itemId;
        public string claimantId;
        public string claimantName;
        public string claimantEmail;
        public string claimantStudentId;
        public string verificationResponse;
        public string proofDetails;
        public int autoMatchScore;
        public string autoMatchVerdict;
        public string status; // "pending", "approved", "rejected", "handed_over"
        public string pickupCode;
        public string reviewerNotes;
        public string createdAt;
        public string updatedAt;
    }

    public class DatabaseState
    {
        public List<UserRecord> users;
        public List<SessionRecord> sessions;
        public List<ZoneRecord> zones;
        public List<ItemRecord> items;
        public List<ClaimRecord> claims;

        public DatabaseState()
        {
            users = new List<UserRecord>();
            sessions = new List<SessionRecord>();
            zones = new List<ZoneRecord>();
            items = new List<ItemRecord>();
            claims = new List<ClaimRecord>();
        }
    }
}
