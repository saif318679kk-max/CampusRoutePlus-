// MOCKED — in-memory store replacing Cloudflare D1 for Node.js runtime (data lost on container sleep)

export type NodeRecord = {
  id: string;
  name: string;
  x: number;
  y: number;
  kind: string;
};

export type PathRecord = {
  id: string;
  from_id: string;
  to_id: string;
  distance: number;
  accessible: number;
  status: string;
};

export type BusRecord = {
  id: string;
  number: string;
  route: string;
  driver: string;
  phone: string;
  departure: string;
  effective_date: string;
  status: string;
  progress: number;
  updated_at: string;
  latitude: number | null;
  longitude: number | null;
  location_updated_at: string | null;
  direction: string;
  shift: string;
  terminal: string;
  terminal_latitude: number | null;
  terminal_longitude: number | null;
};

export type ReportRecord = {
  id: string;
  path_id: string;
  category: string;
  detail: string;
  reporter: string;
  status: string;
  resolution: string;
  created_at: string;
};

export type NoticeRecord = {
  id: string;
  message: string;
  created_at: string;
  route: string;
};

export type ProfileRecord = {
  user_id: string;
  email: string;
  display_name: string;
  roll_number: string;
  university_email: string;
  updated_at: string;
};

export type UserAccountRecord = {
  user_id: string;
  email: string;
  display_name: string;
  first_seen_at: string | null;
  last_seen_at: string | null;
  suspended: number;
  status_changed_at: string | null;
};

export type CoordinatorGrantRecord = {
  email: string;
  granted_by: string;
  created_at: string;
};

export type AuditEventRecord = {
  id: string;
  actor_id: string;
  action: string;
  target: string;
  created_at: string;
};

export interface MemoryStore {
  nodes: NodeRecord[];
  paths: PathRecord[];
  buses: BusRecord[];
  reports: ReportRecord[];
  notices: NoticeRecord[];
  profiles: ProfileRecord[];
  userAccounts: UserAccountRecord[];
  coordinatorGrants: CoordinatorGrantRecord[];
  auditEvents: AuditEventRecord[];
  throttleLastAt: Record<string, number>;
}

function createInitialStore(): MemoryStore {
  const now = new Date().toISOString();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

  return {
    nodes: [
      { id: "n1", name: "UOG Main Gate", x: 10, y: 50, kind: "campus" },
      { id: "n2", name: "Central Library", x: 35, y: 30, kind: "building" },
      { id: "n3", name: "Academic Block A", x: 60, y: 45, kind: "building" },
      { id: "n4", name: "Student Bus Terminal", x: 85, y: 60, kind: "stop" },
      { id: "n5", name: "Admin Block", x: 50, y: 75, kind: "building" },
    ],
    paths: [
      { id: "p1", from_id: "n1", to_id: "n2", distance: 250, accessible: 1, status: "open" },
      { id: "p2", from_id: "n2", to_id: "n3", distance: 180, accessible: 1, status: "open" },
      { id: "p3", from_id: "n3", to_id: "n4", distance: 310, accessible: 1, status: "open" },
      { id: "p4", from_id: "n1", to_id: "n5", distance: 220, accessible: 1, status: "open" },
    ],
    buses: [
      {
        id: "sample-bus-1",
        number: "UOG-101",
        route: "Gujrat Fawara Chowk → UOG",
        driver: "Sample Driver 1",
        phone: "Not provided",
        departure: "08:45",
        effective_date: today,
        status: "On route",
        progress: 0,
        updated_at: now,
        latitude: null,
        longitude: null,
        location_updated_at: null,
        direction: "up",
        shift: "morning",
        terminal: "Fawara Chowk, Gujrat",
        terminal_latitude: 32.5731,
        terminal_longitude: 74.075,
      },
      {
        id: "sample-bus-2",
        number: "UOG-102",
        route: "Wazirabad → UOG",
        driver: "Sample Driver 2",
        phone: "Not provided",
        departure: "08:45",
        effective_date: today,
        status: "At stop",
        progress: 0,
        updated_at: now,
        latitude: null,
        longitude: null,
        location_updated_at: null,
        direction: "up",
        shift: "morning",
        terminal: "Wazirabad",
        terminal_latitude: 32.4432,
        terminal_longitude: 74.12,
      },
      {
        id: "sample-bus-3",
        number: "UOG-103",
        route: "UOG → Lalamusa",
        driver: "Sample Driver 3",
        phone: "Not provided",
        departure: "13:30",
        effective_date: today,
        status: "Unknown",
        progress: 0,
        updated_at: now,
        latitude: null,
        longitude: null,
        location_updated_at: null,
        direction: "down",
        shift: "evening",
        terminal: "Lalamusa",
        terminal_latitude: 32.7006,
        terminal_longitude: 73.957,
      },
    ],
    reports: [],
    notices: [
      {
        id: "sample-notice-1",
        message: "Sample assignments loaded for preview. Replace with verified UOG schedule data.",
        created_at: now,
        route: "Campus transport",
      },
    ],
    profiles: [],
    userAccounts: [],
    coordinatorGrants: [],
    auditEvents: [],
    throttleLastAt: {},
  };
}

const globalForStore = globalThis as typeof globalThis & {
  __campusRouteMemoryStore?: MemoryStore;
};

export function getMemoryStore(): MemoryStore {
  if (!globalForStore.__campusRouteMemoryStore) {
    globalForStore.__campusRouteMemoryStore = createInitialStore();
  }
  return globalForStore.__campusRouteMemoryStore;
}
