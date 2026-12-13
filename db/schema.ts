import { sqliteTable, text, integer, real, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const nodes = sqliteTable("nodes", { id:text("id").primaryKey(), name:text("name").notNull(), x:real("x").notNull(), y:real("y").notNull(), kind:text("kind").notNull() });
export const paths = sqliteTable("paths", { id:text("id").primaryKey(), fromId:text("from_id").notNull(), toId:text("to_id").notNull(), distance:real("distance").notNull(), accessible:integer("accessible").notNull(), status:text("status").notNull() });
export const buses = sqliteTable("buses", { id:text("id").primaryKey(), number:text("number").notNull(), route:text("route").notNull(), driver:text("driver").notNull(), phone:text("phone").notNull(), departure:text("departure").notNull(), effectiveDate:text("effective_date").notNull(), status:text("status").notNull(), progress:real("progress").notNull(), updatedAt:text("updated_at").notNull(), latitude:real("latitude"), longitude:real("longitude"), locationUpdatedAt:text("location_updated_at"), direction:text("direction").notNull().default("unspecified"), shift:text("shift").notNull().default("unspecified"), terminal:text("terminal").notNull().default(""), terminalLatitude:real("terminal_latitude"), terminalLongitude:real("terminal_longitude") });
export const reports = sqliteTable("reports", { id:text("id").primaryKey(), pathId:text("path_id").notNull(), category:text("category").notNull(), detail:text("detail").notNull(), reporter:text("reporter").notNull(), status:text("status").notNull(), resolution:text("resolution").notNull(), createdAt:text("created_at").notNull() }, (table) => [uniqueIndex("one_open_report_per_path_reporter").on(table.pathId, table.reporter).where(sql`${table.status} = 'open'`)]);
export const notices = sqliteTable("notices", { id:text("id").primaryKey(), message:text("message").notNull(), createdAt:text("created_at").notNull(), route:text("route").notNull() });

// Account records are keyed by the authenticated Site user, not by a client-supplied role.
export const profiles = sqliteTable("profiles", {
  userId:text("user_id").primaryKey(), email:text("email").notNull(), displayName:text("display_name").notNull(),
  rollNumber:text("roll_number").notNull(), universityEmail:text("university_email").notNull(), updatedAt:text("updated_at").notNull()
});
// A visitor is recorded only after the Site's identity provider has signed them in.
export const userAccounts = sqliteTable("user_accounts", {
  userId:text("user_id").primaryKey(), email:text("email").notNull(), displayName:text("display_name").notNull(),
  firstSeenAt:text("first_seen_at"), lastSeenAt:text("last_seen_at"),
  suspended:integer("suspended").notNull().default(0), statusChangedAt:text("status_changed_at")
});
export const coordinatorGrants = sqliteTable("coordinator_grants", {
  email:text("email").primaryKey(), grantedBy:text("granted_by").notNull(), createdAt:text("created_at").notNull()
});
export const auditEvents = sqliteTable("audit_events", {
  id:text("id").primaryKey(), actorId:text("actor_id").notNull(), action:text("action").notNull(),
  target:text("target").notNull(), createdAt:text("created_at").notNull()
});
