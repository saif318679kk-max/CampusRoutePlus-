import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getMemoryStore, type MemoryStore } from '@/lib/memory-db';
import {
  validateReport,
  validateReview,
  validateAssignment,
  validateBusDetails,
  validateGpsPosition,
  validateBusSchedule,
} from '@/lib/rules.mjs';

export const dynamic = 'force-dynamic';

// These identities can manage coordinator grants; matching is done only against Site-authenticated email.
const OWNER_EMAILS = new Set([
  'saif318679kk@gmail.com',
  'saif419158kk@gmail.com',
  '25011598-039@uog.edu.pk',
]);

const norm = (value: unknown) => String(value ?? '').trim().toLowerCase();

function out(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function validEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function audit(
  store: MemoryStore,
  actor: string,
  action: string,
  target: string,
  at: string,
) {
  store.auditEvents.push({
    id: crypto.randomUUID(),
    actor_id: actor,
    action,
    target,
    created_at: at,
  });
}

async function identity(store: MemoryStore) {
  const user = await getChatGPTUser();
  if (!user) return null;
  const email = norm(user.email);
  if (!validEmail(email)) return null;
  const owner = OWNER_EMAILS.has(email);
  const now = new Date().toISOString();

  let account = store.userAccounts.find((a) => a.user_id === user.userId);
  if (!account) {
    const pending = store.userAccounts.find(
      (a) => a.user_id.startsWith('pending:') && norm(a.email) === email,
    );
    if (pending) {
      account = {
        user_id: user.userId,
        email,
        display_name: user.displayName,
        first_seen_at: now,
        last_seen_at: now,
        suspended: pending.suspended,
        status_changed_at: pending.status_changed_at,
      };
      store.userAccounts = store.userAccounts.filter(
        (a) => a.user_id !== pending.user_id,
      );
      store.userAccounts.push(account);

      const pendingProfile = store.profiles.find(
        (p) => p.user_id === pending.user_id,
      );
      const existingProfile = store.profiles.find(
        (p) => p.user_id === user.userId,
      );
      if (pendingProfile && !existingProfile) {
        pendingProfile.user_id = user.userId;
      } else if (pendingProfile && existingProfile) {
        store.profiles = store.profiles.filter(
          (p) => p.user_id !== pending.user_id,
        );
      }
    } else {
      account = {
        user_id: user.userId,
        email,
        display_name: user.displayName,
        first_seen_at: now,
        last_seen_at: now,
        suspended: 0,
        status_changed_at: null,
      };
      store.userAccounts.push(account);
    }
  } else if (
    account.email !== email ||
    account.display_name !== user.displayName ||
    !account.last_seen_at ||
    Date.now() - Date.parse(account.last_seen_at) > 60000
  ) {
    account.email = email;
    account.display_name = user.displayName;
    account.last_seen_at = now;
  }

  const grant = owner
    ? null
    : store.coordinatorGrants.find((g) => g.email === email) ?? null;
  const profile =
    store.profiles.find((p) => p.user_id === user.userId) ?? null;

  return {
    user,
    email,
    owner,
    role: owner || grant ? ('coordinator' as const) : ('student' as const),
    profile: profile
      ? {
          display_name: profile.display_name,
          roll_number: profile.roll_number,
          university_email: profile.university_email,
          updated_at: profile.updated_at,
        }
      : null,
    suspended: !owner && !!account?.suspended,
  };
}

function profileComplete(
  profile: {
    display_name?: string;
    roll_number?: string;
    university_email?: string;
  } | null,
) {
  return !!(
    profile?.display_name &&
    profile?.roll_number &&
    profile?.university_email
  );
}

async function snapshot(
  store: MemoryStore,
  auth: Awaited<ReturnType<typeof identity>>,
) {
  const mapsKey = String(process.env.GOOGLE_MAPS_BROWSER_KEY || '');
  if (!auth) {
    return out({
      nodes: [],
      paths: [],
      buses: [],
      reports: [],
      notices: [],
      role: null,
      owner: false,
      user: null,
      profile: null,
      profileComplete: true,
      universityVerification: 'not_connected',
      coordinators: [],
      mapsKey,
    });
  }

  const canUse = auth.role === 'coordinator' || profileComplete(auth.profile);
  const nodes = canUse
    ? [...store.nodes].sort((a, b) => a.name.localeCompare(b.name))
    : [];
  const paths = canUse
    ? [...store.paths].sort((a, b) => a.id.localeCompare(b.id))
    : [];
  const buses = canUse
    ? [...store.buses].sort((a, b) => a.number.localeCompare(b.number))
    : [];
  const reports = canUse
    ? [...store.reports]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 100)
        .map(({ id, path_id, category, detail, status, resolution, created_at }) => ({
          id,
          path_id,
          category,
          detail,
          status,
          resolution,
          created_at,
        }))
    : [];
  const notices = canUse
    ? [...store.notices]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 30)
    : [];
  const grants =
    canUse && auth.owner
      ? [...store.coordinatorGrants]
          .sort((a, b) => a.email.localeCompare(b.email))
          .map(({ email, created_at }) => ({ email, created_at }))
      : [];

  return out({
    nodes,
    paths,
    buses,
    reports,
    notices,
    role: auth.role,
    owner: auth.owner,
    user: { email: auth.email, displayName: auth.user.displayName },
    profile: auth.profile,
    profileComplete: canUse,
    universityVerification: 'not_connected',
    coordinators: grants,
    mapsKey,
  });
}

export async function GET(req: Request) {
  try {
    const store = getMemoryStore();
    const auth = await identity(store);
    if (auth?.suspended) {
      return out(
        {
          error:
            'Your CampusRoute+ access has been paused. Contact a coordinator.',
          blocked: true,
        },
        403,
      );
    }

    if (new URL(req.url).searchParams.get('view') === 'users') {
      if (!auth) return out({ error: 'Please sign in to continue.' }, 401);
      if (auth.role !== 'coordinator') {
        return out({ error: 'Coordinator permission is required.' }, 403);
      }

      const grantEmails = new Set(
        store.coordinatorGrants.map((g) => norm(g.email)),
      );
      const profileByUserId = new Map(
        store.profiles.map((p) => [p.user_id, p]),
      );
      const accountUserIds = new Set(store.userAccounts.map((a) => a.user_id));

      const combined = [
        ...store.userAccounts.map((a) => {
          const p = profileByUserId.get(a.user_id);
          return {
            user_id: a.user_id,
            email: a.email,
            display_name: p?.display_name ?? a.display_name,
            roll_number: p?.roll_number ?? null,
            university_email: p?.university_email ?? null,
            profile_updated_at: p?.updated_at ?? null,
            first_seen_at: a.first_seen_at,
            last_seen_at: a.last_seen_at,
            suspended: a.suspended,
          };
        }),
        ...store.profiles
          .filter((p) => !accountUserIds.has(p.user_id))
          .map((p) => ({
            user_id: p.user_id,
            email: p.email,
            display_name: p.display_name,
            roll_number: p.roll_number,
            university_email: p.university_email,
            profile_updated_at: p.updated_at,
            first_seen_at: null,
            last_seen_at: null,
            suspended: 0,
          })),
      ].sort((a, b) =>
        (b.last_seen_at ?? '').localeCompare(a.last_seen_at ?? ''),
      );

      const users = combined.map((row) => {
        const isOwner = OWNER_EMAILS.has(norm(row.email));
        const hasGrant = grantEmails.has(norm(row.email));
        const role = isOwner ? 'owner' : hasGrant ? 'coordinator' : 'student';
        return {
          ...row,
          role,
          can_manage:
            !isOwner &&
            row.user_id !== auth.user.userId &&
            (role !== 'coordinator' || auth.owner),
        };
      });

      return out({ users });
    }

    return await snapshot(store, auth);
  } catch {
    return out({ error: 'Unable to load the application database.' }, 500);
  }
}

export async function POST(req: Request) {
  try {
    const origin = req.headers.get('origin');
    const expectedHost =
      req.headers.get('x-forwarded-host') ||
      req.headers.get('host') ||
      new URL(req.url).host;
    if (!origin || new URL(origin).host !== expectedHost) {
      return out({ error: 'Cross-origin request denied.' }, 403);
    }
    if (
      !(req.headers.get('content-type') || '')
        .toLowerCase()
        .startsWith('application/json')
    ) {
      return out({ error: 'JSON request required.' }, 415);
    }

    const store = getMemoryStore();
    const auth = await identity(store);
    if (!auth) return out({ error: 'Please sign in to continue.' }, 401);
    if (auth.suspended) {
      return out(
        {
          error:
            'Your CampusRoute+ access has been paused. Contact a coordinator.',
          blocked: true,
        },
        403,
      );
    }

    const input = (await req.json()) as Record<string, unknown>;
    const action = String(input.action || '');
    const at = new Date().toISOString();

    if (action === 'profile') {
      const displayName = String(input.displayName || '').trim();
      const rollNumber = String(input.rollNumber || '').trim();
      const universityEmail = norm(input.universityEmail);

      if (displayName.length < 2 || displayName.length > 80) {
        return out({ error: 'Enter a name of 2–80 characters.' }, 400);
      }
      if (
        auth.role === 'student' &&
        (!/^[A-Za-z0-9][A-Za-z0-9/-]{1,39}$/.test(rollNumber) ||
          !validEmail(universityEmail) ||
          !universityEmail.endsWith('@uog.edu.pk'))
      ) {
        return out(
          {
            error:
              'Enter your roll number and a valid @uog.edu.pk university email.',
          },
          400,
        );
      }
      if (
        (rollNumber && !/^[A-Za-z0-9][A-Za-z0-9/-]{1,39}$/.test(rollNumber)) ||
        (universityEmail &&
          (!validEmail(universityEmail) ||
            !universityEmail.endsWith('@uog.edu.pk')))
      ) {
        return out(
          { error: 'Check your roll number and university email.' },
          400,
        );
      }

      const existing = store.profiles.find(
        (p) => p.user_id === auth.user.userId,
      );
      if (existing) {
        existing.email = auth.email;
        existing.display_name = displayName;
        existing.roll_number = rollNumber;
        existing.university_email = universityEmail;
        existing.updated_at = at;
      } else {
        store.profiles.push({
          user_id: auth.user.userId,
          email: auth.email,
          display_name: displayName,
          roll_number: rollNumber,
          university_email: universityEmail,
          updated_at: at,
        });
      }

      return out({
        ok: true,
        message: 'Profile saved. University records have not yet been verified.',
      });
    }

    if (auth.role === 'student' && !profileComplete(auth.profile)) {
      return out(
        { error: 'Complete your profile before using this feature.' },
        403,
      );
    }

    if (action === 'report') {
      const pathId = String(input.pathId || '');
      const category = String(input.category || '');
      const detail = String(input.detail || '').trim();
      const path = store.paths.find((p) => p.id === pathId);
      const active = store.reports.find(
        (r) =>
          r.path_id === pathId &&
          r.reporter === auth.user.userId &&
          r.status === 'open',
      );
      const validation = validateReport({
        category,
        detail,
        pathExists: !!path,
        alreadyOpen: !!active,
      });
      if (validation) return out({ error: validation }, active ? 409 : 400);

      store.reports.push({
        id: crypto.randomUUID(),
        path_id: pathId,
        category,
        detail,
        reporter: auth.user.userId,
        status: 'open',
        resolution: '',
        created_at: at,
      });
      return out({
        ok: true,
        message: 'Report submitted for coordinator review.',
      });
    }

    if (auth.role !== 'coordinator') {
      return out({ error: 'Coordinator permission is required.' }, 403);
    }

    if (action === 'add_student') {
      const displayName = String(input.name || '').trim();
      const rollNumber = String(input.rollNumber || '').trim();
      const email = norm(input.accountEmail);
      const universityEmail = norm(input.universityEmail);

      if (displayName.length < 2 || displayName.length > 80) {
        return out({ error: 'Enter a name of 2–80 characters.' }, 400);
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9/-]{1,39}$/.test(rollNumber)) {
        return out({ error: 'Enter a valid roll number.' }, 400);
      }
      if (
        !validEmail(email) ||
        !validEmail(universityEmail) ||
        !universityEmail.endsWith('@uog.edu.pk')
      ) {
        return out(
          {
            error:
              'Enter a valid sign-in email and @uog.edu.pk university email.',
          },
          400,
        );
      }

      const grant = store.coordinatorGrants.find((g) => g.email === email);
      if (OWNER_EMAILS.has(email) || grant) {
        return out(
          { error: 'This email belongs to a coordinator account.' },
          400,
        );
      }

      const exists =
        store.userAccounts.some((a) => norm(a.email) === email) ||
        store.profiles.some((p) => norm(p.email) === email);
      if (exists) {
        return out(
          { error: 'A user with this sign-in email is already recorded.' },
          409,
        );
      }

      const pendingId = 'pending:' + crypto.randomUUID();
      store.userAccounts.push({
        user_id: pendingId,
        email,
        display_name: displayName,
        first_seen_at: null,
        last_seen_at: null,
        suspended: 0,
        status_changed_at: null,
      });
      store.profiles.push({
        user_id: pendingId,
        email,
        display_name: displayName,
        roll_number: rollNumber,
        university_email: universityEmail,
        updated_at: at,
      });
      audit(store, auth.user.userId, 'add_pending_student', pendingId, at);

      return out({
        ok: true,
        message:
          'Student record added. The student must sign in with the same email.',
      });
    }

    if (action === 'remove_pending_student') {
      const userId = String(input.userId || '');
      if (!userId.startsWith('pending:')) {
        return out(
          { error: 'Only a pending student record can be deleted.' },
          400,
        );
      }
      const target = store.userAccounts.find(
        (a) => a.user_id === userId && a.user_id.startsWith('pending:'),
      );
      if (!target) {
        return out({ error: 'Pending student record not found.' }, 404);
      }
      store.profiles = store.profiles.filter((p) => p.user_id !== userId);
      store.userAccounts = store.userAccounts.filter(
        (a) => a.user_id !== userId,
      );
      audit(store, auth.user.userId, 'delete_pending_student', userId, at);
      return out({ ok: true, message: 'Pending student record deleted.' });
    }

    if (action === 'set_user_status') {
      const userId = String(input.userId || '');
      if (!userId || typeof input.suspended !== 'boolean') {
        return out({ error: 'Choose a valid account and status.' }, 400);
      }
      let targetAccount = store.userAccounts.find((a) => a.user_id === userId);
      const targetProfile = store.profiles.find((p) => p.user_id === userId);
      const target = targetAccount ?? targetProfile;
      if (!target) return out({ error: 'Account not found.' }, 404);

      if (
        userId === auth.user.userId ||
        OWNER_EMAILS.has(norm(target.email))
      ) {
        return out(
          { error: 'Owner accounts and your own account cannot be paused.' },
          403,
        );
      }

      const grant = store.coordinatorGrants.find(
        (g) => g.email === norm(target.email),
      );
      if (grant && !auth.owner) {
        return out(
          { error: 'Only an owner can manage another coordinator.' },
          403,
        );
      }

      if (!targetAccount) {
        targetAccount = {
          user_id: userId,
          email: target.email,
          display_name: target.display_name,
          first_seen_at: null,
          last_seen_at: null,
          suspended: 0,
          status_changed_at: null,
        };
        store.userAccounts.push(targetAccount);
      }
      targetAccount.suspended = input.suspended ? 1 : 0;
      targetAccount.status_changed_at = at;
      audit(
        store,
        auth.user.userId,
        input.suspended ? 'pause_user' : 'restore_user',
        userId,
        at,
      );
      return out({
        ok: true,
        message: input.suspended
          ? 'Account access paused.'
          : 'Account access restored.',
      });
    }

    if (action === 'grant_coordinator' || action === 'revoke_coordinator') {
      if (!auth.owner) {
        return out(
          { error: 'Only an owner can manage coordinator access.' },
          403,
        );
      }
      const email = norm(input.email);
      if (!validEmail(email)) {
        return out({ error: 'Enter a valid email address.' }, 400);
      }
      if (OWNER_EMAILS.has(email)) {
        return out({ error: 'The owner accounts cannot be changed here.' }, 400);
      }
      if (action === 'grant_coordinator') {
        if (!store.coordinatorGrants.some((g) => g.email === email)) {
          store.coordinatorGrants.push({
            email,
            granted_by: auth.user.userId,
            created_at: at,
          });
        }
        audit(store, auth.user.userId, 'grant_coordinator', email, at);
      } else {
        store.coordinatorGrants = store.coordinatorGrants.filter(
          (g) => g.email !== email,
        );
        audit(store, auth.user.userId, 'revoke_coordinator', email, at);
      }
      return out({
        ok: true,
        message:
          action === 'grant_coordinator'
            ? 'Coordinator access added. The account still needs Site access.'
            : 'Coordinator access removed.',
      });
    }

    if (action === 'review') {
      const id = String(input.id || '');
      const resolution = String(input.resolution || '').trim();
      const pathStatus = String(input.pathStatus || '');
      const validation = validateReview({ resolution, pathStatus });
      if (validation) return out({ error: validation }, 400);

      const item = store.reports.find(
        (r) => r.id === id && r.status === 'open',
      );
      if (!item) {
        return out(
          { error: 'Report was not found or was already reviewed.' },
          409,
        );
      }
      item.status = 'reviewed';
      item.resolution = resolution;
      const path = store.paths.find((p) => p.id === item.path_id);
      if (path) path.status = pathStatus;
      store.notices.push({
        id: crypto.randomUUID(),
        message: `A campus path was marked ${pathStatus} after coordinator review.`,
        created_at: at,
        route: 'Campus paths',
      });
      audit(store, auth.user.userId, 'review_report', id, at);
      return out({ ok: true, message: 'Report reviewed; path status updated.' });
    }

    if (action === 'location') {
      const id = String(input.id || '');
      if (
        !validateGpsPosition(
          input.latitude as number,
          input.longitude as number,
        )
      ) {
        return out({ error: 'A valid GPS position is required.' }, 400);
      }
      const bus = store.buses.find((b) => b.id === id);
      if (!bus) return out({ error: 'Bus not found.' }, 404);
      bus.latitude = input.latitude as number;
      bus.longitude = input.longitude as number;
      bus.location_updated_at = at;
      return out({ ok: true, message: 'Position shared.' });
    }

    if (action === 'delete_bus') {
      const id = String(input.id || '');
      const old = store.buses.find((b) => b.id === id);
      if (!old) return out({ error: 'Bus not found.' }, 404);
      store.buses = store.buses.filter((b) => b.id !== id);
      store.notices.push({
        id: crypto.randomUUID(),
        message: `${old.number} was removed from the ${old.route} assignment.`,
        created_at: at,
        route: old.route,
      });
      audit(store, auth.user.userId, 'delete_bus', id, at);
      return out({
        ok: true,
        message: 'Bus removed and an in-app notice created.',
      });
    }

    if (action === 'bus') {
      const id = String(input.id || '');
      const number = String(input.number || '').trim();
      const driver = String(input.driver || '').trim();
      const phone = String(input.phone || '').trim() || 'Not provided';
      const departure = String(input.departure || '');
      const effectiveDate = String(input.effectiveDate || '');
      const validation = validateAssignment({
        number,
        driver,
        phone,
        departure,
        effectiveDate,
      });
      if (validation) return out({ error: validation }, 400);

      const old = id === 'new' ? null : store.buses.find((b) => b.id === id);
      if (id !== 'new' && !old) return out({ error: 'Bus not found.' }, 404);

      const route = String(input.route ?? old?.route ?? '').trim();
      const status = String(input.status ?? old?.status ?? 'Unknown');
      const detailsError = validateBusDetails(route, status);
      if (detailsError) return out({ error: detailsError }, 400);

      const direction = String(
        input.direction ?? old?.direction ?? 'unspecified',
      );
      const shift = String(input.shift ?? old?.shift ?? 'unspecified');
      const terminal = String(input.terminal ?? old?.terminal ?? '').trim();
      const terminalLatitude = (
        input.terminalLatitude === undefined
          ? old?.terminal_latitude ?? null
          : input.terminalLatitude
      ) as number | null;
      const terminalLongitude = (
        input.terminalLongitude === undefined
          ? old?.terminal_longitude ?? null
          : input.terminalLongitude
      ) as number | null;

      const scheduleError = validateBusSchedule({
        direction,
        shift,
        terminal,
        terminalLatitude,
        terminalLongitude,
      });
      if (scheduleError) return out({ error: scheduleError }, 400);

      const busId = id === 'new' ? crypto.randomUUID() : id;
      const sameAssignment =
        old &&
        old.number === number &&
        old.route === route &&
        old.direction === direction &&
        old.departure === departure &&
        old.effective_date === effectiveDate &&
        old.terminal_latitude === terminalLatitude &&
        old.terminal_longitude === terminalLongitude;

      if (id === 'new') {
        store.buses.push({
          id: busId,
          number,
          route,
          driver,
          phone,
          departure,
          effective_date: effectiveDate,
          status,
          progress: 0,
          updated_at: at,
          latitude: null,
          longitude: null,
          location_updated_at: null,
          direction,
          shift,
          terminal,
          terminal_latitude: terminalLatitude,
          terminal_longitude: terminalLongitude,
        });
      } else if (old) {
        old.number = number;
        old.route = route;
        old.driver = driver;
        old.phone = phone;
        old.departure = departure;
        old.effective_date = effectiveDate;
        old.status = status;
        old.updated_at = at;
        old.direction = direction;
        old.shift = shift;
        old.terminal = terminal;
        old.terminal_latitude = terminalLatitude;
        old.terminal_longitude = terminalLongitude;
        old.latitude = sameAssignment ? old.latitude : null;
        old.longitude = sameAssignment ? old.longitude : null;
        old.location_updated_at = sameAssignment
          ? old.location_updated_at
          : null;
      }

      store.notices.push({
        id: crypto.randomUUID(),
        message: `${
          direction === 'unspecified' ? 'Bus' : direction.toUpperCase()
        } ${route} assignment updated: ${number} at ${departure}, effective ${effectiveDate}.`,
        created_at: at,
        route,
      });
      audit(store, auth.user.userId, 'save_bus', busId, at);

      return out({
        ok: true,
        busId,
        message:
          id === 'new'
            ? 'Bus added and an in-app notice created.'
            : 'Bus assignment saved and an in-app notice created.',
      });
    }

    return out({ error: 'Unknown action.' }, 400);
  } catch {
    return out({ error: 'Request could not be completed.' }, 500);
  }
}
