/**
 * CampusFind - Core Data Model, Campus Zones, and Realistic Hackathon Demo Seed
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'campusfind_portal_state_v1';

  const CAMPUS_ZONES = [
    {
      id: 'library',
      name: 'Central Library',
      shortName: 'Library',
      desk: 'Library Front Security Desk',
      x: 215,
      y: 130,
      w: 150,
      h: 95,
      adjacent: ['lecture', 'union', 'science']
    },
    {
      id: 'engineering',
      name: 'Engineering Block A',
      shortName: 'Eng. Block A',
      desk: 'Eng. Block Ground Floor Desk',
      x: 440,
      y: 95,
      w: 165,
      h: 95,
      adjacent: ['science', 'lecture', 'gate']
    },
    {
      id: 'science',
      name: 'Science Lab Complex',
      shortName: 'Science Labs',
      desk: 'Lab Wing Reception',
      x: 670,
      y: 145,
      w: 155,
      h: 95,
      adjacent: ['engineering', 'library', 'sports']
    },
    {
      id: 'lecture',
      name: 'Main Lecture Hall 101',
      shortName: 'Lecture Hall',
      desk: 'Academic Block Helpdesk',
      x: 345,
      y: 235,
      w: 160,
      h: 90,
      adjacent: ['library', 'engineering', 'union']
    },
    {
      id: 'union',
      name: 'Student Union & Cafeteria',
      shortName: 'Cafeteria',
      desk: 'Student Union Info Desk',
      x: 115,
      y: 280,
      w: 170,
      h: 98,
      adjacent: ['library', 'lecture', 'dorms']
    },
    {
      id: 'sports',
      name: 'Campus Sports Arena',
      shortName: 'Sports Arena',
      desk: 'Gymnasium Locker Desk',
      x: 650,
      y: 300,
      w: 165,
      h: 95,
      adjacent: ['science', 'gate', 'dorms']
    },
    {
      id: 'dorms',
      name: 'North Residence Halls',
      shortName: 'North Dorms',
      desk: 'Hostel Warden Office',
      x: 210,
      y: 425,
      w: 170,
      h: 88,
      adjacent: ['union', 'sports', 'gate']
    },
    {
      id: 'gate',
      name: 'Main Bus Bay & Gate 2',
      shortName: 'Gate 2 / Bus Bay',
      desk: 'Main Gate Security Cabin',
      x: 480,
      y: 415,
      w: 165,
      h: 88,
      adjacent: ['engineering', 'sports', 'dorms']
    }
  ];

  const CATEGORIES = [
    { id: 'electronics', label: 'Electronics', icon: '💻', color: '#4f46e5' },
    { id: 'ids', label: 'ID & Cards', icon: '🪪', color: '#0ea5e9' },
    { id: 'keys', label: 'Keys & Wallets', icon: '🔑', color: '#f59e0b' },
    { id: 'books', label: 'Books & Notes', icon: '📘', color: '#10b981' },
    { id: 'bags', label: 'Bags & Apparel', icon: '🎒', color: '#ec4899' },
    { id: 'other', label: 'Accessories & Other', icon: '🎧', color: '#8b5cf6' }
  ];

  function createItemIllustration(emoji, bg1, bg2, label) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="300" fill="url(#g)" rx="16"/>
      <circle cx="410" cy="55" r="70" fill="rgba(255,255,255,0.12)"/>
      <circle cx="70" cy="255" r="85" fill="rgba(255,255,255,0.09)"/>
      <text x="240" y="150" font-size="82" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
      <text x="240" y="242" font-family="Segoe UI, Inter, sans-serif" font-size="18" font-weight="600" fill="rgba(255,255,255,0.92)" text-anchor="middle">${label}</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function daysAgoISO(days) {
    const d = new Date(Date.now() - days * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function getInitialState() {
    const items = [
      {
        id: 'CF-101',
        type: 'lost',
        title: 'Sony WH-1000XM5 Silver Headphones',
        category: 'electronics',
        zoneId: 'library',
        locationDetail: '3rd Floor Quiet Study Pod #12',
        date: daysAgoISO(1),
        description: 'Silver over-ear Sony noise-cancelling headphones inside a dark grey fabric case. Has a small blue coding club sticker on the inside zipper flap.',
        tags: ['sony', 'silver', 'headphones', 'xm5', 'grey case', 'sticker'],
        reporterName: 'Aarav Mehta',
        reporterId: 'CS-2024-089',
        reporterContact: 'aarav.m@campus.edu',
        urgent: true,
        reward: 'Coffee + Gratitude',
        status: 'open',
        verificationQuestion: 'What color sticker is inside the zipper flap?',
        verificationAnswer: 'blue coding club sticker',
        image: createItemIllustration('🎧', '#312e81', '#4f46e5', 'Sony WH-1000XM5 • Silver'),
        createdAt: Date.now() - 20 * 3600000
      },
      {
        id: 'CF-102',
        type: 'found',
        title: 'Silver Sony Over-Ear Headphones in Grey Case',
        category: 'electronics',
        zoneId: 'library',
        locationDetail: 'Turned in near 3rd Floor Printer Desk',
        date: daysAgoISO(0),
        description: 'Found a pair of silver Sony wireless headphones in a soft grey zip case left beside the study pods on the 3rd floor.',
        tags: ['sony', 'silver', 'headphones', 'grey case', 'wireless'],
        reporterName: 'Library Staff (Maya)',
        reporterId: 'STAFF-LIB-04',
        reporterContact: 'libdesk@campus.edu',
        urgent: false,
        reward: '',
        status: 'open',
        verificationQuestion: 'What sticker or mark is inside the headphone case?',
        verificationAnswer: 'blue coding club',
        image: createItemIllustration('🎧', '#0f766e', '#14b8a6', 'Found @ Central Library'),
        createdAt: Date.now() - 8 * 3600000
      },
      {
        id: 'CF-103',
        type: 'lost',
        title: 'Student ID Card & Metro Pass (Riya Sharma)',
        category: 'ids',
        zoneId: 'union',
        locationDetail: 'Cafeteria Coffee Counter / Outdoor Tables',
        date: daysAgoISO(1),
        description: 'University Smart ID card inside a transparent lanyard holder along with a green metro transit card and a lab access fob.',
        tags: ['student id', 'lanyard', 'metro pass', 'riya', 'fob'],
        reporterName: 'Riya Sharma',
        reporterId: 'EE-2025-042',
        reporterContact: 'riya.s@campus.edu',
        urgent: true,
        reward: 'Urgent — Exam Tomorrow',
        status: 'open',
        verificationQuestion: 'What is the last 3 digits of the student ID number?',
        verificationAnswer: '042',
        image: createItemIllustration('🪪', '#0369a1', '#0ea5e9', 'Student ID & Lanyard'),
        createdAt: Date.now() - 26 * 3600000
      },
      {
        id: 'CF-104',
        type: 'found',
        title: 'Transparent Lanyard with Campus ID & Transit Card',
        category: 'ids',
        zoneId: 'union',
        locationDetail: 'Cafeteria Billing Queue #2',
        date: daysAgoISO(1),
        description: 'Picked up a clear plastic badge holder containing a student ID card, a green metro card, and a black RFID keyfob.',
        tags: ['lanyard', 'student id', 'green metro', 'rfid', 'card'],
        reporterName: 'Kabir Nair',
        reporterId: 'ME-2023-114',
        reporterContact: 'kabir.n@campus.edu',
        urgent: false,
        reward: '',
        status: 'open',
        verificationQuestion: 'Confirm the first name or last 3 digits on the ID card.',
        verificationAnswer: 'riya 042',
        image: createItemIllustration('🪪', '#0284c7', '#38bdf8', 'Found @ Student Union'),
        createdAt: Date.now() - 18 * 3600000
      },
      {
        id: 'CF-105',
        type: 'found',
        title: 'Black Leather Bifold Wallet + Hostel Key',
        category: 'keys',
        zoneId: 'sports',
        locationDetail: 'Basketball Court Bleachers Row 3',
        date: daysAgoISO(2),
        description: 'Found a black leather wallet with a brass key attached to a red carabiner. Kept safely at the Sports Arena Locker Desk.',
        tags: ['black wallet', 'leather', 'brass key', 'red carabiner', 'hostel'],
        reporterName: 'Coach Vikram',
        reporterId: 'STAFF-SPT-02',
        reporterContact: 'sportsdesk@campus.edu',
        urgent: false,
        reward: '',
        status: 'open',
        verificationQuestion: 'What color is the carabiner attached to the key?',
        verificationAnswer: 'red',
        image: createItemIllustration('🔑', '#b45309', '#f59e0b', 'Wallet & Key • Sports Arena'),
        createdAt: Date.now() - 42 * 3600000
      },
      {
        id: 'CF-106',
        type: 'lost',
        title: 'Ti-84 Plus CE Graphing Calculator (Navy)',
        category: 'electronics',
        zoneId: 'engineering',
        locationDetail: 'Lab 204 - Embedded Systems Bench',
        date: daysAgoISO(2),
        description: 'Navy blue Texas Instruments Ti-84 Plus CE calculator. Has my initials "D.K." scratched lightly on the sliding cover.',
        tags: ['ti-84', 'calculator', 'navy', 'engineering', 'dk'],
        reporterName: 'Devansh Kulkarni',
        reporterId: 'EC-2024-019',
        reporterContact: 'devansh.k@campus.edu',
        urgent: true,
        reward: '₹300 / Snack Treat',
        status: 'open',
        verificationQuestion: 'Which two initials are on the sliding cover?',
        verificationAnswer: 'dk',
        image: createItemIllustration('🧮', '#4338ca', '#6366f1', 'TI-84 Plus CE • Navy'),
        createdAt: Date.now() - 48 * 3600000
      },
      {
        id: 'CF-107',
        type: 'found',
        title: 'Navy Graphing Calculator Left at Lab Bench',
        category: 'electronics',
        zoneId: 'engineering',
        locationDetail: 'Engineering Block A, Room 204',
        date: daysAgoISO(1),
        description: 'Found a navy blue Texas Instruments graphing calculator under bench 6 after the afternoon lab session.',
        tags: ['ti-84', 'calculator', 'navy', 'texas instruments', 'lab'],
        reporterName: 'Prof. Sen',
        reporterId: 'FAC-ENG-17',
        reporterContact: 'sen.lab@campus.edu',
        urgent: false,
        reward: '',
        status: 'claim_pending',
        verificationQuestion: 'What initials are marked on the back cover?',
        verificationAnswer: 'd.k.',
        image: createItemIllustration('🧮', '#0f766e', '#0d9488', 'Found @ Eng. Block A'),
        createdAt: Date.now() - 30 * 3600000
      },
      {
        id: 'CF-108',
        type: 'lost',
        title: 'Spiral Data Structures Notebook & Blue Hoodie',
        category: 'books',
        zoneId: 'lecture',
        locationDetail: 'Lecture Hall 101, Middle Row',
        date: daysAgoISO(3),
        description: 'Black spiral notebook labeled "CS201 Algorithms" along with a navy zip-up campus hoodie left after the 4 PM lecture.',
        tags: ['notebook', 'algorithms', 'cs201', 'hoodie', 'spiral'],
        reporterName: 'Sneha Verma',
        reporterId: 'CS-2025-103',
        reporterContact: 'sneha.v@campus.edu',
        urgent: false,
        reward: '',
        status: 'open',
        verificationQuestion: 'What course code is written on the front page?',
        verificationAnswer: 'cs201',
        image: createItemIllustration('📘', '#047857', '#10b981', 'CS201 Notebook & Hoodie'),
        createdAt: Date.now() - 68 * 3600000
      },
      {
        id: 'CF-109',
        type: 'found',
        title: 'Hydro Flask Insulated Bottle (Matte Teal)',
        category: 'other',
        zoneId: 'gate',
        locationDetail: 'Shuttle Stop Bench #1',
        date: daysAgoISO(4),
        description: '32oz matte teal water bottle with a mountain range sticker and a dented base. Handed to Gate 2 Security.',
        tags: ['water bottle', 'hydro flask', 'teal', 'mountain sticker'],
        reporterName: 'Gate Security',
        reporterId: 'SEC-GATE-01',
        reporterContact: 'security@campus.edu',
        urgent: false,
        reward: '',
        status: 'returned',
        verificationQuestion: 'What sticker is on the bottle?',
        verificationAnswer: 'mountain range',
        image: createItemIllustration('🧴', '#0f766e', '#06b6d4', 'Returned • Gate 2'),
        createdAt: Date.now() - 96 * 3600000
      },
      {
        id: 'CF-110',
        type: 'lost',
        title: 'MacBook Pro USB-C Charger & Adapter',
        category: 'electronics',
        zoneId: 'science',
        locationDetail: 'BioTech Seminar Room B',
        date: daysAgoISO(0),
        description: 'White Apple 96W USB-C power brick with a braided 2m cable wrapped with a yellow velcro tie.',
        tags: ['macbook', 'charger', 'usb-c', 'apple', 'yellow tie'],
        reporterName: 'Ananya Rao',
        reporterId: 'BT-2024-067',
        reporterContact: 'ananya.r@campus.edu',
        urgent: true,
        reward: 'Coffee Treat',
        status: 'open',
        verificationQuestion: 'What color velcro tie is wrapped around the cable?',
        verificationAnswer: 'yellow',
        image: createItemIllustration('🔌', '#3730a3', '#6366f1', '96W USB-C Charger'),
        createdAt: Date.now() - 4 * 3600000
      }
    ];

    const claims = [
      {
        id: 'CLM-801',
        itemId: 'CF-107',
        claimantName: 'Devansh Kulkarni',
        claimantId: 'EC-2024-019',
        claimantContact: 'devansh.k@campus.edu',
        providedAnswer: 'My initials D.K. are scratched lightly on the sliding cover.',
        autoScore: 95,
        status: 'pending',
        qrCode: null,
        deskLocation: 'Eng. Block Ground Floor Desk',
        submittedAt: Date.now() - 5 * 3600000
      },
      {
        id: 'CLM-798',
        itemId: 'CF-109',
        claimantName: 'Zoya Khan',
        claimantId: 'AR-2024-031',
        claimantContact: 'zoya.k@campus.edu',
        providedAnswer: 'It has a white mountain range sticker and a small dent near the bottom.',
        autoScore: 98,
        status: 'handed_over',
        qrCode: 'CF-PASS-798-GAT',
        deskLocation: 'Main Gate Security Cabin',
        submittedAt: Date.now() - 72 * 3600000,
        resolvedAt: Date.now() - 60 * 3600000
      }
    ];

    const notifications = [
      {
        id: 'NTF-1',
        title: '94% Smart Match Found!',
        body: 'Your lost Sony WH-1000XM5 Headphones matched a newly found item at Central Library.',
        time: '15m ago',
        unread: true,
        targetItemId: 'CF-102'
      },
      {
        id: 'NTF-2',
        title: '91% Smart Match Found!',
        body: 'Student ID Card & Metro Pass matched a lanyard found at Student Union Cafeteria.',
        time: '2h ago',
        unread: true,
        targetItemId: 'CF-104'
      },
      {
        id: 'NTF-3',
        title: 'Claim Waiting Security Review',
        body: 'Claim CLM-801 for Navy Graphing Calculator scored 95% on the hidden verification check.',
        time: '5h ago',
        unread: false,
        targetItemId: 'CF-107'
      }
    ];

    return {
      items,
      claims,
      notifications,
      role: 'student', // 'student' | 'admin'
      theme: 'light',
      nextItemSeq: 111,
      nextClaimSeq: 802
    };
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return getInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return getInitialState();
      return parsed;
    } catch (e) {
      return getInitialState();
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function resetState() {
    const fresh = getInitialState();
    saveState(fresh);
    return fresh;
  }

  function getZone(zoneId) {
    return CAMPUS_ZONES.find(function (z) { return z.id === zoneId; }) || CAMPUS_ZONES[0];
  }

  function getCategory(catId) {
    return CATEGORIES.find(function (c) { return c.id === catId; }) || CATEGORIES[CATEGORIES.length - 1];
  }

  global.CampusFindData = {
    STORAGE_KEY: STORAGE_KEY,
    CAMPUS_ZONES: CAMPUS_ZONES,
    CATEGORIES: CATEGORIES,
    createItemIllustration: createItemIllustration,
    getInitialState: getInitialState,
    loadState: loadState,
    saveState: saveState,
    resetState: resetState,
    getZone: getZone,
    getCategory: getCategory
  };
})(window);
